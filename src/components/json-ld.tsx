import type { Post } from '@/lib/types';
import { SITE_URL } from '@/lib/site';

interface ArticleJsonLdProps {
  post: Post;
  url: string;
}

export function ArticleJsonLd({ post, url }: ArticleJsonLdProps) {
  const postImage = post.imageUrl
    ? post.imageUrl.startsWith('http')
      ? post.imageUrl
      : `${SITE_URL}${post.imageUrl}`
    : `${SITE_URL}/logo.png`;

  const allImages = post.images && post.images.length > 0
    ? post.images.map((img) => (img.startsWith('http') ? img : `${SITE_URL}${img}`))
    : [postImage];

  const authorName = post.author?.name?.trim() || 'Telly Filmy';
  const isBrandAuthor = /telly\s*filmy/i.test(authorName);
  const hasDevanagari = /[\u0900-\u097F]/.test(`${post.title || ''} ${post.excerpt || ''}`);

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    headline: post.title,
    description: post.excerpt || post.metaDescription || post.title,
    image: allImages,
    author: isBrandAuthor
      ? {
          '@type': 'Organization',
          name: 'Telly Filmy',
          url: SITE_URL,
        }
      : {
          '@type': 'Person',
          name: authorName,
          url: `${SITE_URL}/about`,
        },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'Telly Filmy',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo.png`,
        width: 800,
        height: 600,
      },
    },
    articleSection: post.category || 'Entertainment',
    keywords: post.tags ? post.tags.join(', ') : 'Entertainment, TV Serials, Bollywood, News',
    inLanguage: hasDevanagari ? 'hi-IN' : 'en-IN',
  };

  if (post.date) {
    schema.datePublished = post.date;
    schema.dateModified = post.date;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function BreadcrumbJsonLd({ items }: { items: { name: string; item: string }[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: it.item,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function OrganizationJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: 'Telly Filmy',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.png`,
      width: 800,
      height: 600,
    },
    sameAs: [
      'https://www.facebook.com/profile.php?id=61551867691591',
      'https://x.com/telly_filmy',
      'https://www.instagram.com/tellyfilmy',
      'https://www.youtube.com/@telly.filmy.',
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function CollectionPageJsonLd({
  name,
  description,
  url,
}: {
  name: string;
  description: string;
  url: string;
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Telly Filmy',
      url: SITE_URL,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function WebSiteJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Telly Filmy',
    url: SITE_URL,
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'Telly Filmy',
      url: SITE_URL,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
