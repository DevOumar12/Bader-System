'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  ScanLine,
  Users,
  Briefcase,
  Bell,
  Languages,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useAuth } from './AuthProvider';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, t, toggleLang } = useLanguage();
  const { user, isDemoMode, signOut } = useAuth();

  if (pathname === '/login') {
    return <>{children}</>;
  }

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: Home },
    { href: '/scan', label: t.nav.scan, icon: ScanLine },
    { href: '/pilgrims', label: t.nav.pilgrims, icon: Users },
    { href: '/packages', label: t.nav.packages, icon: Briefcase },
    { href: '/logs', label: t.nav.logs, icon: Bell },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F8FAFC] text-[#0F2942]">
      {/* Clean Light Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-e border-slate-100 shrink-0">
        <div className="p-5 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/abk-logo.png"
            alt="Agence Badr Al Koubra"
            className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shadow-sm border border-slate-100 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-bold text-sm text-[#0F2942] truncate">{t.appName}</div>
            <div className="text-[11px] text-slate-400 truncate">ABK • Omra &amp; Hajj</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm transition ${
                  active
                    ? 'bg-[#EEF4FB] text-[#134486] font-semibold'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-[#0F2942] font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] ${active ? 'text-[#134486]' : 'text-slate-400'}`}
                  strokeWidth={active ? 2.2 : 1.8}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          {user ? (
            <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-2xl p-3">
              <div className="min-w-0">
                <div className="font-semibold text-xs text-[#0F2942] truncate">{user.fullName}</div>
                <div className="text-[11px] text-[#C88A2E] font-medium capitalize">{user.role}</div>
              </div>
              <button
                type="button"
                onClick={signOut}
                title={t.nav.logout}
                className="p-2 rounded-xl hover:bg-white text-slate-400 hover:text-[#B82952] transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-[#0F2942] hover:bg-[#134486] text-white font-semibold text-xs transition"
            >
              <LogIn className="w-4 h-4" />
              {t.nav.login}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-8">
        {/* Minimal Airy Top Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/abk-logo.png"
              alt="ABK"
              className="w-9 h-9 rounded-full object-contain bg-white border border-slate-100 shadow-xs md:hidden"
            />
            <div>
              <div className="font-bold text-sm text-[#0F2942] leading-tight">
                {t.agencyName}
              </div>
              <div className="text-[11px] text-slate-400 md:hidden">{t.appShort}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2942] shadow-2xs transition"
            >
              <Languages className="w-3.5 h-3.5 text-[#134486]" />
              <span>{lang === 'ar' ? 'FR' : 'العربية'}</span>
            </button>
            {!user && (
              <Link
                href="/login"
                className="md:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F2942] text-white text-xs font-semibold"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t.nav.login}</span>
              </Link>
            )}
          </div>
        </header>

        {isDemoMode && (
          <div className="bg-amber-50/90 border-b border-amber-100 px-4 py-1.5 text-[11px] text-amber-800 text-center font-medium">
            {t.demoModeBanner}
          </div>
        )}

        <main className="flex-1 px-4 py-5 md:px-8 md:py-7 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating Minimalist White Pill Bottom Navigation (Mobile PWA) */}
      <div className="md:hidden fixed bottom-3 inset-x-3 z-40">
        <nav className="bg-white/95 backdrop-blur-md border border-slate-100 rounded-[28px] shadow-[0_8px_30px_rgba(15,41,66,0.10)] px-2 py-1.5 grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-[20px] text-[10px] transition ${
                  active
                    ? 'bg-[#EEF4FB] text-[#0F2942] font-bold'
                    : 'text-slate-400 hover:text-slate-600 font-medium'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" strokeWidth={active ? 2.1 : 1.7} />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
