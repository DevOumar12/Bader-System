'use client';

import React, { useEffect, useState } from 'react';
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
  X,
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useAuth } from './AuthProvider';

function CurrencyExchangeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="14" cy="14" r="6.5" />
      <path d="M14 10.6v6.8" />
      <path d="M16 12.2c0-1-1-1.5-2-1.5s-2 .5-2 1.5c0 1.8 4 1.2 4 3.1 0 1-1 1.6-2 1.6s-2-.6-2-1.6" />
      <path d="M5.2 10.5A9.5 9.5 0 0 1 19 5.9" />
      <path d="M4.6 8.2l.6 2.5 2.5-.6" />
      <path d="M22.8 17.5A9.5 9.5 0 0 1 9 22.1" />
      <path d="M23.4 19.8l-.6-2.5-2.5.6" />
    </svg>
  );
}

function TravelGlobeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="15" cy="15.5" r="7.5" />
      <ellipse cx="15" cy="15.5" rx="3.4" ry="7.5" />
      <path d="M7.8 15.5h14.4" />
      <path d="M9.5 11.5h11" />
      <path d="M9.5 19.5h11" />
      {/* Airplane crossing top-left */}
      <path
        d="M5.2 6.8l3.6 1.7 3.4-2.1 1 .8-2.3 3.2 2.8 1.4-.6 1.1-3.3-.9-1.9 2.3-.9-.5.9-2.7-3.4-1.3.7-1 2.6.3 1-1.9-3.6-1.4z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, t, toggleLang } = useLanguage();
  const { user, isDemoMode, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Allow the home page hamburger button to open this navigation drawer
  useEffect(() => {
    const handleOpenDrawer = () => setDrawerOpen(true);
    window.addEventListener('abk-open-drawer', handleOpenDrawer);
    return () => window.removeEventListener('abk-open-drawer', handleOpenDrawer);
  }, []);

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  const isHome = pathname === '/';

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: Home },
    { href: '/scan', label: t.nav.scan, icon: ScanLine },
    { href: '/pilgrims', label: t.nav.pilgrims, icon: Users },
    { href: '/packages', label: t.nav.packages, icon: Briefcase },
    { href: '/logs', label: t.nav.logs, icon: Bell },
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row ${isHome ? 'bg-white' : 'bg-[#F8FAFC]'} text-[#0B497D]`}>
      {/* Clean Light Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-e border-slate-100 shrink-0 z-20">
        <div className="p-5 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/abk-logo.png"
            alt="Agence Badr Al Koubra"
            className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shadow-sm border border-slate-100 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-bold text-sm text-[#0B497D] truncate">{t.appName}</div>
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
                    ? 'bg-[#EEF4FB] text-[#0B497D] font-bold'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-[#0B497D] font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] ${active ? 'text-[#0B497D]' : 'text-slate-400'}`}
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
                <div className="font-semibold text-xs text-[#0B497D] truncate">{user.fullName}</div>
                <div className="text-[11px] text-[#E6A23C] font-medium capitalize">{user.role}</div>
              </div>
              <button
                type="button"
                onClick={signOut}
                title={t.nav.logout}
                className="p-2 rounded-xl hover:bg-white text-slate-400 hover:text-[#C82A5B] transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-[#0B497D] hover:bg-[#134486] text-white font-semibold text-xs transition"
            >
              <LogIn className="w-4 h-4" />
              {t.nav.login}
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer (opened by the top-right 3-line hamburger menu) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-[#0B2540]/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 w-72 max-w-[82vw] bg-white shadow-2xl flex flex-col">
            <div className="p-5 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/abk-logo.png"
                  alt="ABK"
                  className="w-10 h-10 rounded-full object-contain bg-white border border-slate-100 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#0B497D] truncate">{t.appName}</div>
                  <div className="text-[11px] text-[#C82A5B] font-medium truncate">
                    للسفريات والحج والعمرة
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm transition ${
                      active
                        ? 'bg-[#EEF4FB] text-[#0B497D] font-bold'
                        : 'text-slate-600 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'text-[#E6A23C]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-100 space-y-2.5">
              <button
                type="button"
                onClick={toggleLang}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-slate-200 text-xs font-bold text-[#0B497D] hover:bg-slate-50"
              >
                <Languages className="w-4 h-4 text-[#E6A23C]" />
                <span>{lang === 'ar' ? 'Français (FR)' : 'العربية (AR)'}</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-rose-50 text-[#C82A5B] text-xs font-bold"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.nav.logout}</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-[#0B497D] text-white text-xs font-bold"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t.nav.login}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-28 md:pb-8">
        {/* Top Bar: hidden on Home so the Makkah Hero bleeds edge-to-edge on mobile & desktop */}
        {!isHome && (
          <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/abk-logo.png"
                alt="ABK"
                className="w-9 h-9 rounded-full object-contain bg-white border border-slate-100 shadow-xs md:hidden"
              />
              <div>
                <div className="font-bold text-sm text-[#0B497D] leading-tight">
                  {t.agencyName}
                </div>
                <div className="text-[11px] text-slate-400 md:hidden">{t.appShort}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B497D] shadow-2xs transition"
              >
                <Languages className="w-3.5 h-3.5 text-[#0B497D]" />
                <span>{lang === 'ar' ? 'FR' : 'العربية'}</span>
              </button>
              {!user && (
                <Link
                  href="/login"
                  className="md:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0B497D] text-white text-xs font-semibold"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.nav.login}</span>
                </Link>
              )}
            </div>
          </header>
        )}

        {isDemoMode && !isHome && (
          <div className="bg-amber-50/90 border-b border-amber-100 px-4 py-1.5 text-[11px] text-amber-800 text-center font-medium">
            {t.demoModeBanner}
          </div>
        )}

        <main
          className={
            isHome
              ? 'flex-1 w-full'
              : 'flex-1 px-4 py-5 md:px-8 md:py-7 max-w-6xl w-full mx-auto'
          }
        >
          {children}
        </main>
      </div>

      {/* Floating Minimalist Pill Bottom Navigation (3 Icons — exact match to agency design) */}
      <div className="md:hidden fixed bottom-5 inset-x-6 z-40 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto w-full max-w-md bg-[#F3F6FA]/95 backdrop-blur-md border border-white/80 rounded-full shadow-[0_10px_32px_rgba(11,73,125,0.09)] px-7 py-2.5 flex items-center justify-between">
          {/* 1. Right (RTL start): Home */}
          <Link
            href="/"
            aria-label={t.nav.dashboard}
            className={`w-12 h-10 rounded-xl flex items-center justify-center transition ${
              pathname === '/'
                ? 'bg-[#FCECD7] text-[#E6A23C]'
                : 'text-[#0B497D] hover:bg-white/70'
            }`}
          >
            <Home className="w-6 h-6" strokeWidth={2} />
          </Link>

          {/* 2. Center: Finance / Packages & Invoices */}
          <Link
            href="/packages"
            aria-label={t.nav.packages}
            className={`w-12 h-10 rounded-xl flex items-center justify-center transition ${
              pathname === '/packages' || pathname === '/logs'
                ? 'bg-[#FCECD7] text-[#E6A23C]'
                : 'text-[#0B497D] hover:bg-white/70'
            }`}
          >
            <CurrencyExchangeIcon className="w-7 h-7" />
          </Link>

          {/* 3. Left (RTL end): Travel / Pilgrims & Flights */}
          <Link
            href="/pilgrims"
            aria-label={t.nav.pilgrims}
            className={`w-12 h-10 rounded-xl flex items-center justify-center transition ${
              pathname === '/pilgrims' || pathname === '/scan'
                ? 'bg-[#FCECD7] text-[#E6A23C]'
                : 'text-[#0B497D] hover:bg-white/70'
            }`}
          >
            <TravelGlobeIcon className="w-7 h-7" />
          </Link>
        </nav>
      </div>
    </div>
  );
}
