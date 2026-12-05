import type { Metadata } from 'next';
import { HomeFeed } from '@/components/home-feed';
import { getPosts } from '@/lib/data';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Telly Filmy: Bollywood News, TV Serial Updates & OTT News' },
  description:
    'Get the latest Bollywood news, TV serial updates, reality show highlights, celebrity stories and OTT entertainment updates on Telly Filmy.',
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: 'Telly Filmy: Bollywood News, TV Serial Updates & OTT News',
    description:
      'Get the latest Bollywood news, TV serial updates, reality show highlights, celebrity stories and OTT entertainment updates on Telly Filmy.',
    url: SITE_URL,
    siteName: 'Telly Filmy',
    type: 'website',
  },
};

export default async function Home() {
  const allPosts = await getPosts();

  return <HomeFeed initialPosts={allPosts} />;
}
