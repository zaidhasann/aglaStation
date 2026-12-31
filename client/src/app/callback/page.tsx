'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { exchangeCodeForToken } from '@/lib/spotifyAuth';

export default function SpotifyCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const err = params.get('error');

    if (err) {
      setError(`Spotify authorization declined: ${err}`);
      return;
    }

    if (!code) {
      setError('No authorization code returned from Spotify.');
      return;
    }

    exchangeCodeForToken(code)
      .then(() => {
        router.replace('/');
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Failed to connect Spotify.');
      });
  }, [router]);

  return (
    <main className="min-h-screen bg-[#050D10] text-[#F2F7F8] flex flex-col items-center justify-center p-6 text-center">
      {error ? (
        <div className="agla-card p-5 max-w-sm">
          <p className="text-sm font-bold text-[#FF3B3B] mb-2">Spotify connection failed</p>
          <p className="text-xs text-[#8FA6AB] mb-4">{error}</p>
          <button
            onClick={() => router.replace('/')}
            className="tap-target px-4 py-2 rounded-full bg-[#14D3BC] text-[#050D10] text-xs font-bold"
          >
            Back to aglaStation
          </button>
        </div>
      ) : (
        <p className="text-sm text-[#8FA6AB]">Connecting your Spotify account…</p>
      )}
    </main>
  );
}
