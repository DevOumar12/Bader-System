import type { Metadata, Viewport } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/LanguageProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { AppShell } from '@/components/AppShell';
import { PwaRegister } from '@/components/PwaRegister';

export const metadata: Metadata = {
  title: 'ABK-Umrah | وكالة بدر الكبرى للحج والعمرة',
  description:
    'PWA Passport MRZ Scanner, Nusuk Chrome Extension Bridge & Automated Visa Notification System',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/abk-logo.png',
    apple: '/icons/abk-logo.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ABK-Umrah',
  },
};

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body>
        <LanguageProvider>
          <AuthProvider>
            <PwaRegister />
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
