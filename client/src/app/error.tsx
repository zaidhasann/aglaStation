'use client';

import React from 'react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-[#0A0A0A] text-[#E8E8E8] flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-xl font-bold mb-2">Something went wrong</h1>
      <p className="text-sm text-[#A0A0A0] max-w-md mb-6">
        {error?.message || 'An unexpected error occurred while loading NextStation.'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="min-h-[44px] px-5 py-2.5 bg-[#E8E8E8] text-[#0A0A0A] font-semibold text-sm rounded"
        >
          Try again
        </button>
        <Link
          href="/"
          className="min-h-[44px] px-5 py-2.5 border border-[#2A2A2A] text-[#E8E8E8] font-semibold text-sm rounded flex items-center"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
