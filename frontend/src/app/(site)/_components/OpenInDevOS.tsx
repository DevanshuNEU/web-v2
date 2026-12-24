'use client';

/**
 * The way back from a plain page to the OS, landing on the same window and
 * item: /writing/x opens Writing on that post, /projects/saar opens Projects
 * on Saar. Paths with no window fall back to the plain desktop at /.
 *
 * A plain <a>, not next/link: the OS reads its deep link from location.search
 * on mount and locks the body, so a full load starts it clean, the same way a
 * shared link does.
 */

import { usePathname } from 'next/navigation';
import { buildDeepLink, deepLinkForPath } from '@/lib/deepLink';

/** The deep link for a plain page's path, or "/" when it has none. */
export function osHrefForPath(pathname: string | null): string {
  const link = pathname ? deepLinkForPath(pathname) : null;
  return link ? buildDeepLink(link) : '/';
}

export default function OpenInDevOS({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const href = osHrefForPath(usePathname());
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
