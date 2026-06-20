import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'CropFlow — Bulk Video Cropping Tool',
  description: 'Upload up to 100 videos, visually set crop regions with aspect ratio locking, and batch export with FFmpeg precision.',
  keywords: 'video crop, bulk video editing, aspect ratio, video export, TikTok, Reels, YouTube',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
