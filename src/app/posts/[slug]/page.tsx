import { getPostBySlug, getPosts } from '@/lib/data';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArticleJsonLd, BreadcrumbJsonLd } from '@/components/json-ld';
import { getCategorySlug, findCategoryBySlug } from '@/lib/categories';
import { SinglePostContent } from '@/components/single-post-content';
import { SITE_URL, metaDescription, preferredCanonical, withBrandTitle } from '@/lib/site';

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Post Not Found | Telly Filmy' };

  const url = preferredCanonical(post.canonicalUrl, `${SITE_URL}/posts/${post.slug}`);
  const images = (post.images?.length ? post.images : [post.imageUrl]).filter(
    (img): img is string => typeof img === 'string' && img.length > 0
  );
  const shareImages = images.length > 0 ? images : ['/logo.png'];
  const title = withBrandTitle(post.metaTitle || post.title);
  const socialTitle = (post.metaTitle || post.title).replace(/\s*\|\s*Telly\s*Filmy\s*$/i, '').trim() || post.title;
  const description = metaDescription(post.metaDescription || post.excerpt, post.title);
  const keywords = [post.focusKeyword, post.category, ...(post.tags || [])].filter(Boolean) as string[];

  return {
    title: { absolute: title },
    description,
    keywords: keywords.length > 0 ? keywords : ['entertainment', 'bollywood', 'tv serials', 'news'],
    alternates: { canonical: url },
    openGraph: {
      title: socialTitle,
      description,
      url,
      siteName: 'Telly Filmy',
      type: 'article',
      publishedTime: post.date,
      modifiedTime: post.date,
      authors: [post.author?.name || 'Telly Filmy'],
      section: post.category || 'Entertainment',
      tags: post.tags || [],
      images: shareImages.map((img: string) => ({
        url: img.startsWith('http') ? img : `${SITE_URL}${img}`,
        width: 1200,
        height: 630,
        alt: post.title,
      })),
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: shareImages.map((img: string) => (img.startsWith('http') ? img : `${SITE_URL}${img}`)),
      creator: '@telly_filmy',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const allPosts = await getPosts();
  const trendingStories = allPosts
    .filter((p) => p.isTrending || p.isTopStory)
    .slice(0, 5);

  const categorySlug = getCategorySlug(post.category);
  const categoryInfo = findCategoryBySlug(categorySlug);

  const breadcrumbs = [
    { name: 'Home', item: SITE_URL },
    { name: categoryInfo.name, item: `${SITE_URL}/category/${categorySlug}` },
    { name: post.title, item: `${SITE_URL}/posts/${post.slug}` },
  ];

  return (
    <>
      <ArticleJsonLd post={post} url={`${SITE_URL}/posts/${post.slug}`} />
      <BreadcrumbJsonLd items={breadcrumbs} />
      <SinglePostContent initialPost={post} initialPosts={allPosts} trendingStories={trendingStories} />
    </>
  );
}
