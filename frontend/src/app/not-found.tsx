import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <p className="text-xs uppercase tracking-widest mb-2">404</p>
      <h1 className="text-3xl font-medium">Page not found</h1>
      <p className="mt-2 text-sm opacity-75">The page you are looking for does not exist.</p>
      <Link
        href="/"
        className="mt-6 rounded-[50px] bg-black text-white px-5 py-2.5 text-sm font-medium"
      >
        Return home
      </Link>
    </div>
  );
}
