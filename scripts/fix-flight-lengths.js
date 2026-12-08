/**
 * Next's static flight payload prefixes large text chunks with a UTF-8 byte
 * length. If that length does not match the text that follows, the browser
 * crashes with "Cannot read properties of null (reading 'enqueueModel')".
 *
 * This walks built HTML and rewrites only those length prefixes so they match
 * the text already in the file. Article copy is not changed.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const WRITE = process.argv.includes('--write') || process.argv.includes('--fix-flight');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function hexByte(b) {
  if (b >= 48 && b <= 57) return b - 48;
  if (b >= 97 && b <= 102) return b - 87;
  if (b >= 65 && b <= 70) return b - 55;
  return -1;
}

function isRowStart(buf, pos) {
  if (pos < 0 || pos >= buf.length) return false;
  let n = 0;
  let j = pos;
  while (j < buf.length && n < 8) {
    if (hexByte(buf[j]) < 0) break;
    j++;
    n++;
  }
  return n > 0 && n <= 6 && buf[j] === 58;
}

function extractPushes(html) {
  const parts = [];
  const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  const self = {
    __next_f: {
      push(v) {
        if (Array.isArray(v) && typeof v[1] === 'string') parts.push(v[1]);
      },
    },
  };
  while ((m = re.exec(html))) {
    if (!m[2].includes('__next_f')) continue;
    new Function('self', m[2])(self);
  }
  return parts;
}

/**
 * Parse a flight byte stream.
 * Returns { ok, consumed, fixes } where fixes are length corrections that
 * let parsing continue. `fixes` is empty when the stream is already valid.
 */
function analyze(buf) {
  const fixes = [];
  let i = 0;

  function fail(at) {
    return { ok: false, consumed: at, fixes };
  }

  while (i < buf.length) {
    if (buf[i] === 10) {
      i++;
      continue;
    }
    const start = i;
    let id = 0;
    while (i < buf.length && buf[i] !== 58) {
      const h = hexByte(buf[i]);
      if (h < 0) return fail(start);
      id = (id << 4) | h;
      i++;
      if (i - start > 8) return fail(start);
    }
    if (i >= buf.length || buf[i] !== 58) return fail(start);
    i++;
    const tag = buf[i];
    const isBinary = tag === 84; // T
    if (isBinary) {
      i++;
      const lenStart = i;
      let len = 0;
      while (i < buf.length && buf[i] !== 44) {
        const h = hexByte(buf[i]);
        if (h < 0) return fail(start);
        len = (len << 4) | h;
        i++;
      }
      if (buf[i] !== 44) return fail(start);
      i++;
      const textStart = i;
      const declaredEnd = textStart + len;
      if (declaredEnd <= buf.length && (declaredEnd === buf.length || isRowStart(buf, declaredEnd) || buf[declaredEnd] === 10)) {
        i = declaredEnd;
        continue;
      }
      // The declared length runs into the next chunk header. Take the earliest
      // header in that overlap so an id like "61" is not read as "1".
      const lookFrom = Math.max(textStart, declaredEnd - 32);
      const lookTo = Math.min(buf.length, declaredEnd + 12);
      const window = buf.slice(lookFrom, lookTo).toString('utf8');
      const headerRe = /[0-9a-f]+:(?:T[0-9a-f]+,|)/g;
      let hm;
      let best = -1;
      while ((hm = headerRe.exec(window))) {
        if (!hm[0].includes(':')) continue;
        const abs = lookFrom + hm.index;
        if (abs < declaredEnd && (best < 0 || abs < best)) best = abs;
      }
      if (best < 0 && declaredEnd <= buf.length && (declaredEnd === buf.length || buf[declaredEnd] === 10)) {
        best = declaredEnd;
      }
      if (best < 0) return fail(textStart);
      const actual = best - textStart;
      const oldHex = buf.slice(lenStart, i - 1).toString('utf8');
      fixes.push({
        id: id.toString(16),
        oldLen: len,
        newLen: actual,
        oldHex,
        newHex: actual.toString(16),
      });
      i = best;
      continue;
    }
    const nl = buf.indexOf(10, i);
    if (nl < 0) return fail(start);
    i = nl + 1;
  }
  return { ok: true, consumed: i, fixes };
}

function streamBuffer(html) {
  const parts = extractPushes(html);
  if (parts.length === 0) return null;
  return Buffer.from(new TextEncoder().encode(parts.join('')));
}

function fixHtml(html) {
  const buf = streamBuffer(html);
  if (!buf) return { html, fixes: [], skipped: true };
  const result = analyze(buf);
  if (!result.ok) {
    return { html, fixes: result.fixes, error: true, consumed: result.consumed, size: buf.length };
  }
  if (result.fixes.length === 0) return { html, fixes: [], skipped: false };

  let next = html;
  for (const fix of result.fixes) {
    const from = `${fix.id}:T${fix.oldHex},`;
    const to = `${fix.id}:T${fix.newHex},`;
    const count = next.split(from).length - 1;
    if (count !== 1) {
      return { html, fixes: result.fixes, error: true, reason: `expected 1 "${from}", found ${count}` };
    }
    next = next.replace(from, to);
  }

  const check = analyze(streamBuffer(next));
  if (!check.ok || check.fixes.length > 0) {
    return { html, fixes: result.fixes, error: true, reason: 'stream still invalid after rewrite' };
  }
  return { html: next, fixes: result.fixes, skipped: false };
}

function main() {
  const dirs = ['public_html', 'public', 'out'].map((d) => path.join(ROOT, d));
  const files = [];
  for (const dir of dirs) walk(dir, files);
  let changed = 0;
  let bad = 0;
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('__next_f')) continue;
    const result = fixHtml(html);
    if (result.error) {
      bad++;
      console.log('FAILED', path.relative(ROOT, file), result.reason || `consumed ${result.consumed}/${result.size}`);
      continue;
    }
    if (!result.fixes.length) continue;
    changed++;
    const rel = path.relative(ROOT, file);
    for (const fix of result.fixes) {
      console.log(`${WRITE ? 'fixed' : 'would fix'} ${rel} chunk ${fix.id}: ${fix.oldLen} -> ${fix.newLen}`);
    }
    if (WRITE) fs.writeFileSync(file, result.html);
  }
  console.log(`${WRITE ? 'updated' : 'needs update'}: ${changed} file(s), failed: ${bad}`);
  if (bad > 0) process.exitCode = 1;
}

main();
