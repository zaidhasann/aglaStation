'use client';

import React, { useState } from 'react';
import { ChevronRight, MessageSquare, PenLine, Train, UserPlus, Users } from 'lucide-react';

interface ChatTabProps {
  roomRidersCount: number;
  onOpenChat: () => void;
}

export function ChatTab({ roomRidersCount, onOpenChat }: ChatTabProps) {
  const [segment, setSegment] = useState<'ride' | 'group'>('ride');

  return (
    <section className="relative flex flex-col gap-3 pb-16">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#F2F7F8]">Chat</h2>
          <p className="text-xs text-[#8FA6AB]">Connect with fellow commuters</p>
        </div>
        <button
          type="button"
          onClick={onOpenChat}
          aria-label="Create or join group"
          className="tap-target w-10 h-10 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#14D3BC]"
        >
          <UserPlus className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented Control */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E1C21] border border-[#1E353B] rounded-full text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSegment('ride')}
          className="min-h-[38px] rounded-full transition-colors"
          style={{
            backgroundColor: segment === 'ride' ? '#13262B' : 'transparent',
            color: segment === 'ride' ? '#F2F7F8' : '#8FA6AB',
            border: segment === 'ride' ? '1px solid #14D3BC' : '1px solid transparent',
          }}
        >
          Ride Chat
        </button>
        <button
          type="button"
          onClick={() => setSegment('group')}
          className="min-h-[38px] rounded-full transition-colors"
          style={{
            backgroundColor: segment === 'group' ? '#13262B' : 'transparent',
            color: segment === 'group' ? '#F2F7F8' : '#8FA6AB',
            border: segment === 'group' ? '1px solid #14D3BC' : '1px solid transparent',
          }}
        >
          Group
        </button>
      </div>

      {/* Chat Anonymously Card */}
      <button
        type="button"
        onClick={onOpenChat}
        className="w-full agla-card p-3.5 flex items-center justify-between gap-3 text-left tap-target"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#13262B] border border-[#14D3BC]/30 flex items-center justify-center text-[#14D3BC] shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#F2F7F8]">Chat anonymously</p>
            <p className="text-xs text-[#8FA6AB]">Share your thoughts, ask for help or just say hello!</p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#8FA6AB] shrink-0" />
      </button>

      {/* Conversation List */}
      <div className="flex flex-col divide-y divide-[#1E353B]">
        {segment === 'ride' ? (
          <button
            type="button"
            onClick={onOpenChat}
            className="py-3 flex items-center justify-between gap-3 text-left tap-target"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#13262B] border border-[#1E353B] flex items-center justify-center text-[#14D3BC] shrink-0">
                <Train className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F2F7F8] truncate">
                  Metro Riders <span className="text-xs font-normal text-[#8FA6AB]">(On this ride)</span>
                </p>
                <p className="text-xs text-[#8FA6AB] truncate">
                  {roomRidersCount} {roomRidersCount === 1 ? 'rider' : 'riders'} active
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#14D3BC] text-[#050D10] text-[11px] font-bold tabular-nums">
              {roomRidersCount}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenChat}
            className="py-3 flex items-center justify-between gap-3 text-left tap-target"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#13262B] border border-[#1E353B] flex items-center justify-center text-[#14D3BC] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F2F7F8] truncate">Delhi Metro Community</p>
                <p className="text-xs text-[#8FA6AB] truncate">Public commuter room • Tap to open</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#8FA6AB]" />
          </button>
        )}
      </div>

      {/* Floating Compose Button */}
      <button
        type="button"
        onClick={onOpenChat}
        aria-label="New chat"
        className="fixed bottom-20 right-5 z-30 w-12 h-12 rounded-full bg-[#14D3BC] text-[#050D10] shadow-lg flex items-center justify-center"
      >
        <PenLine className="w-5 h-5" />
      </button>
    </section>
  );
}
