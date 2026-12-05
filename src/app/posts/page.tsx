import { getPosts } from '@/lib/data';
import { AllPostsFeed } from '@/components/all-posts-feed';
import { BreadcrumbJsonLd, CollectionPageJsonLd } from '@/components/json-ld';
import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';

const archiveDescription =
  'Browse every Telly Filmy article: Bollywood news, TV serial updates, reality TV, Bhojpuri stories and OTT releases.';

export const metadata: Metadata = {
  title: { absolute: 'All Entertainment Articles | Telly Filmy' },
  description: archiveDescription,
  alternates: {
    canonical: `${SITE_URL}/posts`,
  },
  openGraph: {
    title: 'All Entertainment Articles | Telly Filmy',
    description: archiveDescription,
    url: `${SITE_URL}/posts`,
    siteName: 'Telly Filmy',
    type: 'website',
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

export default async function AllPostsPage() {
  const allPosts = await getPosts();

  const breadcrumbs = [
    { name: 'Home', item: SITE_URL },
    { name: 'All Articles', item: `${SITE_URL}/posts` },
  ];

  return (
    <>
      <CollectionPageJsonLd
        name="All Entertainment Articles"
        description={archiveDescription}
        url={`${SITE_URL}/posts`}
      />
      <BreadcrumbJsonLd items={breadcrumbs} />
      <AllPostsFeed initialPosts={allPosts} />
    </>
  );
}
