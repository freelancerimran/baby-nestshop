import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-6xl font-semibold text-brand-600">404</p>
      <h1 className="mt-3 text-xl font-semibold">We couldn’t find that page</h1>
      <Link href="/" className="btn btn-primary mt-6">Back to home</Link>
    </div>
  );
}
