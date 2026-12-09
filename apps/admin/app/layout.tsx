import type { Metadata } from 'next';
import { Karla } from 'next/font/google';
import { themeCss } from '@/lib/themeVars';
import { SessionProvider } from '@/lib/session';
import './globals.css';

const karla = Karla({
  variable: '--font-karla',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Garage Admin',
  description: 'Operations panel for Garage roadside assistance',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${karla.variable} h-full antialiased`}>
      <head>
        {/* Semantic colour variables generated from @garage/ui-tokens. */}
        <style>{themeCss}</style>
      </head>
      <body className="flex min-h-full flex-col font-sans text-body">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
