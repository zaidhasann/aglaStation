import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { SocketProvider } from '@/context/SocketContext';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'aglaStation — Delhi Metro Shared Listening',
  description: 'Your ride. Your soundtrack. Delhi Metro live station tracker and commuter community.',
  appleWebApp: {
    capable: true,
    title: 'aglaStation',
    statusBarStyle: 'black-translucent',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: '/favicon.svg',
    apple: '/icons/apple-touch-icon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#050D10',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${notoDevanagari.variable}`}>
      <body className="bg-[#050D10] text-[#F2F7F8] antialiased min-h-screen font-sans">
        <SocketProvider>
          <ServiceWorkerRegistrar />
          {children}
        </SocketProvider>
      </body>
    </html>
  );
}
