import type { Metadata } from 'next';
import DesktopHome from '@/components/os/DesktopHome';
import HomeSummary from '@/components/seo/HomeSummary';
import JsonLd from '@/components/seo/JsonLd';
import { graph, websiteNode, profilePageNode } from '@/lib/structuredData';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Home() {
  return (
    <>
      {/* Server-rendered marker: globals.css locks body scrolling only when it
          is present, so the OS fills the screen and plain routes scroll. */}
      <div data-os-root hidden>
        {/* Keep this script inside an element, never a direct child of <body>.
            PostHog inserts its own script before the first `body > script`, and
            it does that before React has hydrated this page. With the JSON-LD as
            that first script, the server HTML no longer matched and every
            production load threw React error #418. */}
        <JsonLd data={graph(websiteNode(), profilePageNode('/'))} />
      </div>
      <DesktopHome />
      <HomeSummary />
    </>
  );
}
