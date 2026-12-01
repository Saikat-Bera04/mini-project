import localFont from 'next/font/local';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app/AppShell';
import { getSession } from '@/lib/session';
import '@/styles/globals.css';

// Self-hosted variable fonts (SIL OFL) so builds never depend on reaching Google Fonts.
const inter = localFont({
  src: '../../fonts/inter-latin-wght-normal.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = localFont({
  src: '../../fonts/jetbrains-mono-latin-wght-normal.woff2',
  weight: '100 800',
  style: 'normal',
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getSession();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className={`${inter.variable} ${jetbrainsMono.variable} font-sans`}>
      <AppShell user={user}>{children}</AppShell>
    </div>
  );
}
