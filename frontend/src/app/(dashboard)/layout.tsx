import { Inter, JetBrains_Mono } from 'next/font/google';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app/AppShell';
import { getSession } from '@/lib/session';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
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
