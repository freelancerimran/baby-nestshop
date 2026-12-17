import Link from 'next/link';

export const DEFAULT_LOGO = '/logo.png';
export const DEFAULT_WORDMARK = '/logo-wordmark.png';

/** Header / admin / compact use: dedicated wide logo → main uploaded logo → built-in wordmark. */
export function compactLogoSrc(s: { logoCompactUrl?: string; logoUrl?: string }) {
  return s.logoCompactUrl || s.logoUrl || DEFAULT_WORDMARK;
}
/** Footer / login / large use: main uploaded logo → built-in full logo. */
export function mainLogoSrc(s: { logoUrl?: string }) {
  return s.logoUrl || DEFAULT_LOGO;
}

export function Logo({ src, name, className = 'h-9', href = '/' }: { src: string; name: string; className?: string; href?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={src} alt={name} className={`${className} w-auto max-w-[220px] object-contain`} />;
  if (href === null) return img;
  return <Link href={href} aria-label={`${name} home`} className="inline-flex items-center">{img}</Link>;
}
