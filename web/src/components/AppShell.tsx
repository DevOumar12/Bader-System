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
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useAuth } from './AuthProvider';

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
    { href: '/', label: t.nav.dashboard, shortAr: 'الرئيسية', shortFr: 'Accueil', icon: Home },
    { href: '/pilgrims', label: t.nav.pilgrims, shortAr: 'المعتمرين', shortFr: 'Pèlerins', icon: Users },
    { href: '/scan', label: t.nav.scan, shortAr: 'مسح', shortFr: 'Scan', icon: ScanLine, isCenter: true },
    { href: '/packages', label: t.nav.packages, shortAr: 'الباقات', shortFr: 'Packs', icon: Plane },
    { href: '/logs', label: t.nav.logs, shortAr: 'السجل', shortFr: 'Journal', icon: ReceiptText },
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row ${isHome ? 'bg-white' : 'bg-[#F6F9FC]'} text-[#0B497D]`}>
      {/* Refined Desktop Sidebar */}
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

        <nav className="flex-1 px-3.5 py-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative flex items-center gap-3 px-4 py-3 rounded-2xl text-sm transition-all ${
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

            <nav className="flex-1 p-3.5 space-y-1.5">
              {navItems.map((item) => {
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
        {/* Glassmorphic Top Bar on inner pages */}
        {!isHome && (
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

      {/* Premium Floating Mobile Bottom Navbar with Elevated Center Scan Action */}
      <div className="md:hidden fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto w-full max-w-md bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-[28px] shadow-[0_14px_38px_rgba(11,73,125,0.14)] px-2.5 py-2 grid grid-cols-5 items-end">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            const shortLabel = lang === 'ar' ? item.shortAr : item.shortFr;

            if (item.isCenter) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  className="flex flex-col items-center justify-center -mt-7 group"
                >
                  <span
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center ring-4 ring-white shadow-[0_10px_24px_rgba(11,73,125,0.34)] transition-all duration-200 group-active:scale-95 ${
                      active
                        ? 'bg-gradient-to-br from-[#C82A5B] to-[#0B497D] text-white scale-105'
                        : 'bg-gradient-to-br from-[#0B497D] via-[#0E548E] to-[#135C9B] text-[#E6A23C] group-hover:scale-105'
                    }`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={2.2} />
                  </span>
                  <span
                    className={`mt-1 text-[10px] font-extrabold leading-none ${
                      active ? 'text-[#C82A5B]' : 'text-[#0B497D]'
                    }`}
                  >
                    {shortLabel}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className="flex flex-col items-center justify-center py-1 rounded-2xl transition-all active:scale-95"
              >
                <span
                  className={`w-10 h-8 rounded-xl flex items-center justify-center transition-all ${
                    active
                      ? 'bg-[#FCECD7] text-[#D98B1F] shadow-2xs'
                      : 'text-[#0B497D]/70 hover:text-[#0B497D]'
                  }`}
                >
                  <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.3 : 1.9} />
                </span>
                <span
                  className={`mt-1 text-[10px] leading-none truncate max-w-full ${
                    active ? 'font-extrabold text-[#0B497D]' : 'font-semibold text-slate-400'
                  }`}
                >
                  {shortLabel}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
