'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-2xl font-medium">Something went wrong</h1>
      <p className="mt-2 text-sm opacity-75">{error.message || 'An unexpected error occurred.'}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-[50px] bg-black text-white px-5 py-2.5 text-sm font-medium cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}
