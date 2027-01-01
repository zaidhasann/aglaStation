'use client';

import React, { useState } from 'react';
import { PresenceRider } from 'agla-station-shared';
import { ChatConversation, ChatMessage } from '@/hooks/useChat';
import {
  ArrowLeft,
  Ban,
  ChevronRight,
  MessageSquare,
  PenLine,
  Send,
  ShieldAlert,
  Train,
  UserPlus,
  Users,
} from 'lucide-react';

interface ChatTabProps {
  roomRiders: PresenceRider[];
  conversations: ChatConversation[];
  activeChatId: string | null;
  chatPartnerId: string | null;
  chatPartnerName: string | null;
  messages: ChatMessage[];
  outgoingRequestTarget: string | null;
  onSelectConversation: (chatId: string | null) => void;
  onSendRequest: (toUserId: string, targetName: string) => void;
  onSendMessage: (text: string) => void;
  onEndChat: (chatId?: string) => void;
  onBlockUser: () => void;
  onReportUser: (reason: string) => void;
}

export function ChatTab({
  roomRiders,
  conversations,
  activeChatId,
  chatPartnerName,
  messages,
  outgoingRequestTarget,
  onSelectConversation,
  onSendRequest,
  onSendMessage,
  onEndChat,
  onBlockUser,
  onReportUser,
}: ChatTabProps) {
  const [segment, setSegment] = useState<'ride' | 'group'>('ride');
  const [showRidersPicker, setShowRidersPicker] = useState(false);
  const [draft, setDraft] = useState('');

  // Inline 1:1 thread view (WhatsApp / Instagram style, full-screen in tab)
  if (activeChatId && chatPartnerName) {
    return (
      <section className="flex flex-col h-[calc(100vh-150px)]">
        <div className="flex items-center justify-between pb-3 border-b border-[#1E353B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectConversation(null)}
              aria-label="Back to chats"
              className="tap-target w-9 h-9 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#F2F7F8]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 rounded-full bg-[#13262B] border border-[#14D3BC]/40 flex items-center justify-center text-xs font-bold text-[#14D3BC] shrink-0">
              {chatPartnerName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F2F7F8] truncate">{chatPartnerName}</p>
              <p className="text-[11px] text-[#8FA6AB]">Anonymous 1-on-1 chat</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onReportUser('Inappropriate behavior')}
              aria-label="Report"
              className="w-9 h-9 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#8FA6AB] hover:text-[#FF3B3B]"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBlockUser}
              aria-label="Block"
              className="w-9 h-9 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#8FA6AB] hover:text-[#FF3B3B]"
            >
              <Ban className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onEndChat(activeChatId)}
              className="px-2.5 py-1.5 rounded-full bg-[#FF3B3B]/15 text-[#FF3B3B] text-[11px] font-semibold"
            >
              Leave
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 flex flex-col gap-2">
          {messages.length === 0 ? (
            <p className="text-xs text-[#8FA6AB] text-center my-auto">
              Connected to {chatPartnerName}. Say hello!
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col max-w-[80%] ${m.isSelf ? 'ml-auto items-end' : 'mr-auto items-start'}`}
              >
                <div
                  className={`px-3.5 py-2 text-xs leading-relaxed rounded-2xl ${
                    m.isSelf
                      ? 'bg-[#14D3BC] text-[#050D10] rounded-br-sm'
                      : 'bg-[#13262B] text-[#F2F7F8] border border-[#1E353B] rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>
                <span className="text-[10px] text-[#8FA6AB] mt-0.5 px-1">
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onSendMessage(draft);
            setDraft('');
          }}
          className="flex items-center gap-2 pt-2 border-t border-[#1E353B]"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message..."
            className="flex-1 bg-[#0E1C21] border border-[#1E353B] rounded-full px-4 py-2.5 text-xs text-[#F2F7F8] placeholder-[#8FA6AB]"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="w-10 h-10 rounded-full bg-[#14D3BC] text-[#050D10] flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>
    );
  }

  // Main Chat List View (matches mockup)
  return (
    <section className="relative flex flex-col gap-3 pb-16">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#F2F7F8]">Chat</h2>
          <p className="text-xs text-[#8FA6AB]">Connect with fellow commuters</p>
        </div>
        <button
          type="button"
          onClick={() => setShowRidersPicker((v) => !v)}
          aria-label="Find co-riders"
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
        onClick={() => setShowRidersPicker((v) => !v)}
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

      {/* Co-riders picker when tapping Chat anonymously / + */}
      {showRidersPicker && (
        <div className="agla-card p-3 flex flex-col gap-2">
          <p className="text-xs font-semibold text-[#8FA6AB]">
            Co-riders on this line ({roomRiders.length})
          </p>
          {roomRiders.length === 0 ? (
            <p className="text-xs text-[#8FA6AB]">No other riders on this line yet.</p>
          ) : (
            roomRiders.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-1">
                <span className="text-xs font-semibold text-[#F2F7F8]">{r.name}</span>
                <button
                  type="button"
                  disabled={outgoingRequestTarget === r.id}
                  onClick={() => onSendRequest(r.id, r.name)}
                  className="px-3 py-1 rounded-full bg-[#14D3BC] text-[#050D10] text-[11px] font-bold disabled:opacity-50"
                >
                  {outgoingRequestTarget === r.id ? 'Requested' : 'Request'}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Conversation List */}
      <div className="flex flex-col divide-y divide-[#1E353B]">
        {segment === 'ride' ? (
          <>
            <div className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#13262B] border border-[#1E353B] flex items-center justify-center text-[#14D3BC] shrink-0">
                  <Train className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F2F7F8] truncate">
                    Metro Riders <span className="text-xs font-normal text-[#8FA6AB]">(On this ride)</span>
                  </p>
                  <p className="text-xs text-[#8FA6AB] truncate">
                    {roomRiders.length} {roomRiders.length === 1 ? 'rider' : 'riders'} active
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#14D3BC] text-[#050D10] text-[11px] font-bold tabular-nums">
                {roomRiders.length}
              </span>
            </div>

            {conversations.map((c) => (
              <button
                key={c.chatId}
                type="button"
                onClick={() => onSelectConversation(c.chatId)}
                className="py-3 flex items-center justify-between gap-3 text-left tap-target"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#13262B] border border-[#1E353B] flex items-center justify-center text-sm font-bold text-[#14D3BC] shrink-0">
                    {c.partnerName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#F2F7F8] truncate">{c.partnerName}</p>
                    <p className="text-xs text-[#8FA6AB] truncate">
                      {c.messages[c.messages.length - 1]?.text || 'Tap to chat'}
                    </p>
                  </div>
                </div>
                {c.unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#14D3BC] text-[#050D10] text-[11px] font-bold tabular-nums">
                    {c.unreadCount}
                  </span>
                )}
              </button>
            ))}
          </>
        ) : (
          <div className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#13262B] border border-[#1E353B] flex items-center justify-center text-[#14D3BC] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F2F7F8] truncate">Delhi Metro Community</p>
                <p className="text-xs text-[#8FA6AB] truncate">Public commuter room</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#8FA6AB]" />
          </div>
        )}
      </div>

      {/* Floating Compose Button */}
      <button
        type="button"
        onClick={() => setShowRidersPicker((v) => !v)}
        aria-label="New chat"
        className="fixed bottom-20 right-5 z-30 w-12 h-12 rounded-full bg-[#14D3BC] text-[#050D10] shadow-lg flex items-center justify-center"
      >
        <PenLine className="w-5 h-5" />
      </button>
    </section>
  );
}
