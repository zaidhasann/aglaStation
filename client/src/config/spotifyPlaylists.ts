export interface SpotifyPlaylistConfig {
  id: string;
  title: string;
  subtitle: string;
  /** Replace with your Spotify playlist URI, e.g. spotify:playlist:37i9dQZF1DXcBWIGoYBM5M */
  uri: string;
  /** Replace with your Spotify playlist ID for the official embed & external link */
  playlistId: string;
}

// TODO: Replace placeholder playlist URIs and IDs with your curated Spotify playlists.
export const SPOTIFY_PLAYLISTS: SpotifyPlaylistConfig[] = [
  {
    id: 'metro-vibes',
    title: 'Metro Vibes',
    subtitle: 'Upbeat commute grooves',
    uri: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M',
    playlistId: '37i9dQZF1DXcBWIGoYBM5M',
  },
  {
    id: 'chill-commute',
    title: 'Chill Commute',
    subtitle: 'Calm acoustic & lofi',
    uri: 'spotify:playlist:37i9dQZF1DX4WYpdgoIcn6',
    playlistId: '37i9dQZF1DX4WYpdgoIcn6',
  },
  {
    id: 'desi-beats',
    title: 'Desi Beats',
    subtitle: 'Indie & Hindi favourites',
    uri: 'spotify:playlist:37i9dQZF1DX0XUfTFmNBRM',
    playlistId: '37i9dQZF1DX0XUfTFmNBRM',
  },
];
