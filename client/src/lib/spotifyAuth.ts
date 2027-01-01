'use client';

const TOKEN_KEY = 'agla_spotify_token_v2';
const LEGACY_TOKEN_KEY = 'agla_spotify_token';
const VERIFIER_KEY = 'agla_spotify_verifier';

export interface SpotifyTokenData {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
}

const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-library-read',
  'user-library-modify',
].join(' ');

function getClientId(): string {
  return process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID?.trim() || '';
}

function getRedirectUri(): string {
  return (
    process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI?.trim() ||
    (typeof window !== 'undefined' ? `${window.location.origin}/callback` : 'http://127.0.0.1:3001/callback')
  );
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = new Uint8Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

export function isSpotifyConfigured(): boolean {
  return Boolean(getClientId());
}

export function getStoredSpotifyToken(): SpotifyTokenData | null {
  if (typeof window === 'undefined') return null;
  try {
    // Clear legacy token without library scopes so existing users reconnect
    if (localStorage.getItem(LEGACY_TOKEN_KEY)) {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SpotifyTokenData;
  } catch {
    return null;
  }
}

export async function getValidSpotifyToken(): Promise<string | null> {
  const stored = getStoredSpotifyToken();
  if (!stored) return null;

  if (stored.expires_at > Date.now() + 60_000) {
    return stored.access_token;
  }

  if (!stored.refresh_token) {
    disconnectSpotify();
    return null;
  }

  const clientId = getClientId();
  if (!clientId) {
    disconnectSpotify();
    return null;
  }

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: stored.refresh_token,
    });
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      disconnectSpotify();
      return null;
    }
    const json = await res.json();
    const updated: SpotifyTokenData = {
      access_token: json.access_token,
      refresh_token: json.refresh_token || stored.refresh_token,
      expires_at: Date.now() + (json.expires_in || 3600) * 1000,
      scope: json.scope || stored.scope,
    };
    localStorage.setItem(TOKEN_KEY, JSON.stringify(updated));
    return updated.access_token;
  } catch {
    disconnectSpotify();
    return null;
  }
}

export async function startSpotifyLogin(): Promise<void> {
  const clientId = getClientId();
  if (!clientId) {
    throw new Error('NEXT_PUBLIC_SPOTIFY_CLIENT_ID is not configured.');
  }

  const verifier = generateRandomString(64);
  localStorage.setItem(VERIFIER_KEY, verifier);

  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const challenge = base64UrlEncode(digest);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string): Promise<SpotifyTokenData> {
  const clientId = getClientId();
  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (!clientId || !verifier) {
    throw new Error('Missing Spotify PKCE verifier or client ID.');
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error('Spotify token exchange failed.');
  }

  const json = await res.json();
  const tokenData: SpotifyTokenData = {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: Date.now() + (json.expires_in || 3600) * 1000,
    scope: json.scope,
  };

  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokenData));
  localStorage.removeItem(VERIFIER_KEY);
  return tokenData;
}

export function disconnectSpotify(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(VERIFIER_KEY);
}
