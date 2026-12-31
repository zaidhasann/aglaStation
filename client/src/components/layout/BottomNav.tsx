'use client';

import React from 'react';
import { Home, Compass, MessageSquare, User } from 'lucide-react';

export type NavTab = 'home' | 'explore' | 'chat' | 'profile';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  unreadChatCount: number;
}

export function BottomNav({ activeTab, onSelect, unreadChatCount }: BottomNavProps) {
  const items: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#0E1C21]/95 backdrop-blur-md border-t border-[#1E353B] rounded-t-2xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-[390px] mx-auto grid grid-cols-4 px-2">
        {items.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={active ? 'page' : undefined}
              className="relative min-h-[56px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors"
              style={{ color: active ? '#14D3BC' : '#8FA6AB' }}
            >
              <span className="relative">
                <Icon className="w-5 h-5" fill={active ? '#14D3BC' : 'none'} />
                {id === 'chat' && unreadChatCount > 0 && (
                  <span
                    aria-label={`${unreadChatCount} unread messages`}
                    className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#FF3B3B]"
                  />
                )}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
