import type { Metadata } from 'next';
import { Inter, Noto_Sans_Tamil } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSansTamil = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-tamil',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TNPSC Smart Prep | தமிழ்நாடு அரசுப் பணியாளர் தேர்வு தளம்',
  description: 'Private Bilingual Examination Preparation System for TNPSC Group 4, Group 2 & Group 2A',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TNPSC Prep',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport = {
  themeColor: '#0f1230',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ta" data-theme="dark" suppressHydrationWarning className={`${inter.variable} ${notoSansTamil.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans portal-theme">
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var p=localStorage.getItem('tnpsc-theme');var t=p==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p==='light'?'light':'dark';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch(e){}})()" }} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
