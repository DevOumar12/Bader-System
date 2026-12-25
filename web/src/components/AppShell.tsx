'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ScanLine,
  Users,
  Package,
  BellRing,
  Languages,
  LogOut,
  LogIn,
  ShieldCheck,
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
    { href: '/', label: t.nav.dashboard, icon: LayoutDashboard },
    { href: '/scan', label: t.nav.scan, icon: ScanLine },
    { href: '/pilgrims', label: t.nav.pilgrims, icon: Users },
    { href: '/packages', label: t.nav.packages, icon: Package },
    { href: '/logs', label: t.nav.logs, icon: BellRing },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f4f6fa]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-[#0B1F3A] text-white shrink-0 border-e border-[#C9A227]/30">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7A1C2E] border border-[#C9A227] flex items-center justify-center font-extrabold text-[#E5C158] tracking-wider shadow">
              ABK
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{t.appName}</div>
              <div className="text-[11px] text-[#E5C158] truncate">{t.agencyName}</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-[#7A1C2E] text-white border border-[#C9A227]/60 shadow-sm'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#E5C158]' : 'text-slate-300'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {user ? (
            <div className="flex items-center justify-between gap-2 text-xs bg-white/5 rounded-xl p-2.5">
              <div className="min-w-0">
                <div className="font-semibold truncate">{user.fullName}</div>
                <div className="text-[#E5C158] flex items-center gap-1 capitalize">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {user.role}
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                title={t.nav.logout}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 w-full py-2 rounded-xl bg-[#C9A227] text-[#0B1F3A] font-bold text-xs"
            >
              <LogIn className="w-4 h-4" />
              {t.nav.login}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-[#0B1F3A] border border-[#C9A227] flex items-center justify-center font-bold text-xs text-[#E5C158]">
              ABK
            </div>
            <span className="font-bold text-sm text-[#0B1F3A]">{t.appShort}</span>
          </div>
          <div className="hidden md:block text-sm font-semibold text-[#0B1F3A]">
            {t.agencyName}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0B1F3A] transition"
            >
              <Languages className="w-4 h-4 text-[#7A1C2E]" />
              <span>{lang === 'ar' ? 'Français' : 'العربية'}</span>
            </button>
          </div>
        </header>

        {isDemoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 text-center font-medium">
            {t.demoModeBanner}
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile PWA Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1F3A] text-white border-t border-[#C9A227]/40 grid grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 px-1 text-[10px] font-medium ${
                active ? 'text-[#E5C158] bg-[#7A1C2E]/60' : 'text-slate-300'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
