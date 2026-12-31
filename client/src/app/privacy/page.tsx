import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy & Safety — aglaStation',
  description: 'How aglaStation handles rider privacy, anonymous sessions, Spotify login, and group chat.',
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#050D10] text-[#F2F7F8] max-w-2xl mx-auto p-6">
      <header className="mb-8 border-b border-[#1E353B] pb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Privacy &amp; Safety</h1>
        <Link
          href="/"
          className="tap-target px-4 py-2 border border-[#1E353B] bg-[#0E1C21] text-sm rounded-full flex items-center hover:bg-[#13262B]"
        >
          Back to ride
        </Link>
      </header>

      <section className="space-y-4 text-sm text-[#8FA6AB] leading-relaxed">
        <div className="agla-card p-4">
          <h2 className="text-base font-semibold text-[#F2F7F8] mb-1">1. Anonymous by default</h2>
          <p>
            aglaStation does not require accounts, phone numbers, or emails. You are assigned a random opaque ID per
            connection, and your boarding station is never shared with other riders.
          </p>
        </div>

        <div className="agla-card p-4">
          <h2 className="text-base font-semibold text-[#F2F7F8] mb-1">2. Ride Chat, 1:1 &amp; Group Chat</h2>
          <p>
            One-on-one chats only open when both riders accept. Ride-wide and group chats (including user-created groups
            with up to 20 riders) are moderated in-memory for English, Hindi, and Hinglish profanity and are never stored
            in a database. User-created groups are deleted automatically when empty.
          </p>
        </div>

        <div className="agla-card p-4">
          <h2 className="text-base font-semibold text-[#F2F7F8] mb-1">3. Spotify Login</h2>
          <p>
            Connecting Spotify uses OAuth Authorization Code with PKCE directly in your browser. Tokens are stored only
            in your browser&apos;s local storage and can be deleted at any time via &ldquo;Disconnect Spotify&rdquo; in
            Profile.
          </p>
        </div>

        <div className="agla-card p-4">
          <h2 className="text-base font-semibold text-[#F2F7F8] mb-1">4. Session ID &amp; Aggregate Analytics</h2>
          <p>
            Your browser stores a random anonymous session ID so moderation mutes (triggered after 3 distinct commuter
            reports) persist across reconnects. We record only aggregate counts (listeners per line/hour, average ride
            duration, chat request counts, and sponsor impressions/taps).
          </p>
        </div>
        <div className="agla-card p-4">
          <h2 className="text-base font-semibold text-[#F2F7F8] mb-1">5. Optional On-Device Location</h2>
          <p>
            If you tap &ldquo;Use my location&rdquo;, aglaStation reads your device GPS solely in your browser to
            improve station estimates. Your coordinates are never sent to our server or stored anywhere.
          </p>
        </div>
      </section>
    </main>
  );
}
