import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy & Safety — NextStation',
  description: 'How NextStation handles rider privacy, anonymous sessions, and chat safety.',
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0A0A0A] text-[#E8E8E8] max-w-2xl mx-auto p-6">
      <header className="mb-8 border-b border-[#2A2A2A] pb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Privacy &amp; Safety</h1>
        <Link
          href="/"
          className="min-h-[44px] px-4 py-2 border border-[#2A2A2A] text-sm rounded flex items-center hover:bg-[#141414]"
        >
          Back to ride
        </Link>
      </header>

      <section className="space-y-4 text-sm text-[#CCCCCC] leading-relaxed">
        <div>
          <h2 className="text-base font-semibold text-white mb-1">1. Anonymous by default</h2>
          <p>
            NextStation does not require accounts, phone numbers, or emails. You are assigned a random opaque ID per
            connection, and your boarding station is never shared with other riders.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-white mb-1">2. Chat &amp; moderation</h2>
          <p>
            One-on-one chat only opens when both riders accept. Messages are filtered for abusive terms in English,
            Hindi, and Hinglish, and are not stored in a database. You can block or report any rider at any time.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-white mb-1">3. Session ID &amp; mutes</h2>
          <p>
            Your browser stores a random anonymous session ID in local storage so that moderation mutes (triggered after
            3 distinct commuter reports) persist across reconnects. Clearing browser storage resets this ID.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-white mb-1">4. Aggregate analytics only</h2>
          <p>
            We record only aggregate counts (listeners per line/hour, average ride duration, chat request counts, and
            sponsor impressions/taps). No personal identifiers are logged.
          </p>
        </div>
      </section>
    </main>
  );
}
