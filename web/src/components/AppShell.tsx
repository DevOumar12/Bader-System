'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  ScanLine,
  Users,
  Plane,
  ReceiptText,
  Languages,
  LogOut,
  LogIn,
  X,
  Menu,
  ArrowLeftRight,
  Radio,
  Settings,
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useAuth } from './AuthProvider';

function CurrencyExchangeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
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

function FlightRadarIcon({ className }: { className?: string }) {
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
      <circle cx="15" cy="15.5" r="7.5" />
      <ellipse cx="15" cy="15.5" rx="3.4" ry="7.5" />
      <path d="M7.8 15.5h14.4" />
      <path d="M9.5 11.5h11" />
      <path d="M9.5 19.5h11" />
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

  useEffect(() => {
    const handleOpenDrawer = () => setDrawerOpen(true);
    window.addEventListener('abk-open-drawer', handleOpenDrawer);
    return () => window.removeEventListener('abk-open-drawer', handleOpenDrawer);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  const isHome = pathname === '/';
  const isCleanHeaderPage =
    isHome ||
    ['/scan', '/settings', '/pilgrims', '/visas', '/pending', '/invoices', '/tickets', '/debts'].includes(pathname);

  const menuNavItems = [
    { href: '/', label: t.nav.dashboard, icon: Home },
    { href: '/scan', label: t.nav.scan, icon: ScanLine },
    { href: '/pilgrims', label: t.nav.pilgrims, icon: Users },
    { href: '/packages', label: t.nav.packages, icon: Plane },
    { href: '/exchange', label: lang === 'ar' ? 'تحويل العملات' : 'Taux de Change', icon: ArrowLeftRight },
    { href: '/flights', label: lang === 'ar' ? 'الرحلات الجوية' : 'Vols', icon: Radio },
    { href: '/logs', label: t.nav.logs, icon: ReceiptText },
    { href: '/settings', label: lang === 'ar' ? 'الإعدادات' : 'Paramètres', icon: Settings },
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row ${isCleanHeaderPage ? 'bg-white' : 'bg-[#F6F9FC]'} text-[#0B497D]`}>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-68 md:flex-col bg-white border-e border-slate-200/70 shadow-[4px_0_24px_rgba(11,73,125,0.03)] shrink-0 z-20">
        <div className="p-5 flex items-center gap-3 border-b border-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/abk-logo.png"
            alt="Agence Badr Al Koubra"
            className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shadow-sm ring-2 ring-[#E6A23C]/25 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-[#0B497D] truncate">{t.appName}</div>
            <div className="text-[11px] font-semibold text-[#C82A5B] truncate">
              {lang === 'ar' ? 'للسفريات والحج والعمرة' : 'Voyages, Hajj & Omra'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto">
          {menuNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 px-4 py-3 rounded-2xl text-sm transition-all ${
                  active
                    ? 'bg-gradient-to-l from-[#0B497D] to-[#135591] text-white font-bold shadow-[0_8px_20px_rgba(11,73,125,0.18)]'
                    : 'text-slate-600 hover:bg-[#F1F6FB] hover:text-[#0B497D] font-semibold'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] transition-transform group-hover:scale-105 ${
                    active ? 'text-[#E6A23C]' : 'text-slate-400 group-hover:text-[#0B497D]'
                  }`}
                  strokeWidth={active ? 2.2 : 1.9}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={toggleLang}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] hover:bg-[#EEF4FB] text-xs font-bold text-[#0B497D] transition"
          >
            <Languages className="w-4 h-4 text-[#E6A23C]" />
            <span>{lang === 'ar' ? 'Français (FR)' : 'العربية (AR)'}</span>
          </button>

          {user ? (
            <div className="flex items-center justify-between gap-2 bg-[#F8FAFC] border border-slate-100 rounded-2xl p-3">
              <div className="min-w-0">
                <div className="font-bold text-xs text-[#0B497D] truncate">{user.fullName}</div>
                <div className="text-[11px] text-[#E6A23C] font-semibold capitalize">{user.role}</div>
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
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-[#0B497D] hover:bg-[#134486] text-white font-bold text-xs shadow-sm transition"
            >
              <LogIn className="w-4 h-4 text-[#E6A23C]" />
              {t.nav.login}
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-[#0B2540]/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 w-72 max-w-[84vw] bg-white shadow-2xl flex flex-col rounded-e-3xl overflow-hidden">
            <div className="p-5 bg-gradient-to-l from-[#0B497D] to-[#135591] text-white flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/abk-logo.png"
                  alt="ABK"
                  className="w-11 h-11 rounded-full object-contain bg-white p-0.5 ring-2 ring-[#E6A23C]/60 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-sm truncate">{t.appName}</div>
                  <div className="text-[11px] text-[#FCECD7] font-medium truncate">
                    {lang === 'ar' ? 'للسفريات والحج والعمرة' : 'Voyages, Hajj & Omra'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-xl text-white/80 hover:bg-white/15 transition"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
              {menuNavItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm transition ${
                      active
                        ? 'bg-[#EEF4FB] text-[#0B497D] font-extrabold ring-1 ring-[#0B497D]/10'
                        : 'text-slate-600 hover:bg-slate-50 font-semibold'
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
                  <LogIn className="w-4 h-4 text-[#E6A23C]" />
                  <span>{t.nav.login}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-28 md:pb-8">
        {/* Glassmorphic Top Bar on inner pages that don't have their own minimalist header */}
        {!isCleanHeaderPage && (
          <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/70 shadow-[0_4px_20px_rgba(11,73,125,0.04)] px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Menu"
                className="md:hidden p-2 -ms-1 rounded-xl bg-[#F3F7FB] text-[#0B497D] hover:bg-[#E7F0FA] transition"
              >
                <Menu className="w-5 h-5" />
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/abk-logo.png"
                alt="ABK"
                className="w-9 h-9 rounded-full object-contain bg-white ring-2 ring-[#E6A23C]/25 shadow-xs md:hidden shrink-0"
              />
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-[#0B497D] leading-tight truncate">
                  {t.agencyName}
                </div>
                <div className="text-[11px] font-semibold text-[#C82A5B] md:hidden truncate">
                  {lang === 'ar' ? 'للسفريات والحج والعمرة' : 'Voyages, Hajj & Omra'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200/90 bg-white hover:bg-[#F3F7FB] text-xs font-bold text-[#0B497D] shadow-2xs transition"
              >
                <Languages className="w-3.5 h-3.5 text-[#E6A23C]" />
                <span>{lang === 'ar' ? 'FR' : 'العربية'}</span>
              </button>
              {!user && (
                <Link
                  href="/login"
                  className="md:hidden inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-l from-[#0B497D] to-[#135591] text-white text-xs font-bold shadow-xs"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#E6A23C]" />
                  <span>{t.nav.login}</span>
                </Link>
              )}
            </div>
          </header>
        )}

        {isDemoMode && !isCleanHeaderPage && (
          <div className="bg-amber-50/90 border-b border-amber-100 px-4 py-1.5 text-[11px] text-amber-800 text-center font-medium">
            {t.demoModeBanner}
          </div>
        )}

        <main
          className={
            isCleanHeaderPage
              ? 'flex-1 w-full'
              : 'flex-1 px-4 py-5 md:px-8 md:py-7 max-w-6xl w-full mx-auto'
          }
        >
          {children}
        </main>
      </div>

      {/* Floating 3-Icon Mobile Bottom Navbar: Home | Exchange Rate | Flight Radar */}
      <div className="md:hidden fixed bottom-4 inset-x-5 z-40 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto w-full max-w-sm bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-full shadow-[0_14px_38px_rgba(11,73,125,0.14)] px-5 py-2 grid grid-cols-3 items-center gap-2">
          {/* 1. Home */}
          <Link
            href="/"
            aria-label={t.nav.dashboard}
            className="flex flex-col items-center justify-center py-0.5 active:scale-95 transition"
          >
            <span
              className={`w-12 h-9 rounded-2xl flex items-center justify-center transition-all ${
                pathname === '/'
                  ? 'bg-[#FCECD7] text-[#D98B1F] shadow-2xs ring-1 ring-[#E6A23C]/25'
                  : 'text-[#0B497D]/75 hover:text-[#0B497D]'
              }`}
            >
              <Home className="w-5 h-5" strokeWidth={pathname === '/' ? 2.3 : 1.9} />
            </span>
            <span
              className={`mt-1 text-[10px] leading-none ${
                pathname === '/' ? 'font-extrabold text-[#0B497D]' : 'font-semibold text-slate-400'
              }`}
            >
              {lang === 'ar' ? 'الرئيسية' : 'Accueil'}
            </span>
          </Link>

          {/* 2. Currency Exchange (ExchangeRate API) */}
          <Link
            href="/exchange"
            aria-label={lang === 'ar' ? 'تحويل العملات' : 'Taux de Change'}
            className="flex flex-col items-center justify-center py-0.5 active:scale-95 transition"
          >
            <span
              className={`w-12 h-9 rounded-2xl flex items-center justify-center transition-all ${
                pathname === '/exchange'
                  ? 'bg-[#FCECD7] text-[#D98B1F] shadow-2xs ring-1 ring-[#E6A23C]/25'
                  : 'text-[#0B497D]/75 hover:text-[#0B497D]'
              }`}
            >
              <CurrencyExchangeIcon className="w-6 h-6" />
            </span>
            <span
              className={`mt-1 text-[10px] leading-none ${
                pathname === '/exchange' ? 'font-extrabold text-[#0B497D]' : 'font-semibold text-slate-400'
              }`}
            >
              {lang === 'ar' ? 'العملات' : 'Devises'}
            </span>
          </Link>

          {/* 3. Flights */}
          <Link
            href="/flights"
            aria-label={lang === 'ar' ? 'الرحلات الجوية' : 'Vols'}
            className="flex flex-col items-center justify-center py-0.5 active:scale-95 transition"
          >
            <span
              className={`w-12 h-9 rounded-2xl flex items-center justify-center transition-all ${
                pathname === '/flights'
                  ? 'bg-[#FCECD7] text-[#D98B1F] shadow-2xs ring-1 ring-[#E6A23C]/25'
                  : 'text-[#0B497D]/75 hover:text-[#0B497D]'
              }`}
            >
              <FlightRadarIcon className="w-6 h-6" />
            </span>
            <span
              className={`mt-1 text-[10px] leading-none ${
                pathname === '/flights' ? 'font-extrabold text-[#0B497D]' : 'font-semibold text-slate-400'
              }`}
            >
              {lang === 'ar' ? 'الرحلات' : 'Vols'}
            </span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
