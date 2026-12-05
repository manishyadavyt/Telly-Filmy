import { MetadataRoute } from 'next';
import { getPosts } from '@/lib/data';
import { CATEGORY_LIST, getCategorySlug } from '@/lib/categories';
import { SITE_URL, parsePostDate } from '@/lib/site';

export const dynamic = 'force-static';

function latestOf(dates: Array<Date | undefined>): Date | undefined {
  let latest: Date | undefined;
  for (const date of dates) {
    if (!date) continue;
    if (!latest || date.getTime() > latest.getTime()) latest = date;
  }
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = (await getPosts()).filter((post) => post.slug && post.title);
  const postDates = posts.map((post) => parsePostDate(post.date));
  const newest = latestOf(postDates);

  const postUrls: MetadataRoute.Sitemap = posts.map((post) => {
    const lastModified = parsePostDate(post.date);
    return {
      url: `${SITE_URL}/posts/${post.slug}`,
      changeFrequency: 'weekly',
      priority: 0.9,
      ...(lastModified ? { lastModified } : {}),
    };
  });

  const categoryUrls: MetadataRoute.Sitemap = CATEGORY_LIST.map((category) => {
    const lastModified = latestOf(
      posts
        .filter((post) => getCategorySlug(post.category) === category.slug)
        .map((post) => parsePostDate(post.date))
    );
    return {
      url: `${SITE_URL}/category/${category.slug}`,
      changeFrequency: 'daily',
      priority: 0.8,
      ...(lastModified ? { lastModified } : {}),
    };
  });

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      changeFrequency: 'daily',
      priority: 1,
      ...(newest ? { lastModified: newest } : {}),
    },
    {
      url: `${SITE_URL}/posts`,
      changeFrequency: 'daily',
      priority: 0.85,
      ...(newest ? { lastModified: newest } : {}),
    },
    {
      url: `${SITE_URL}/about`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contact`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy-policy`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  return [...staticPages, ...categoryUrls, ...postUrls];
}
