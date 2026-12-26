'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, LogIn } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { useAuth } from '@/components/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { signIn, signInDemo, isDemoMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.push('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md bg-white rounded-[28px] shadow-[0_12px_40px_rgba(15,41,66,0.08)] border border-slate-100 p-7 md:p-8">
        <div className="text-center mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/abk-logo.png"
            alt="Agence Badr Al Koubra"
            className="w-24 h-24 mx-auto object-contain mb-3"
          />
          <h1 className="text-xl font-bold text-[#0F2942]">{t.login.title}</h1>
          <p className="text-xs text-slate-400 mt-1">{t.login.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {t.login.email}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:border-[#134486] transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {t.login.password}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:border-[#134486] transition"
            />
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-[#0F2942] hover:bg-[#134486] text-white font-semibold text-sm shadow-sm transition disabled:opacity-50"
          >
            <Lock className="w-4 h-4 text-[#E8B25D]" />
            <span>{t.login.signInBtn}</span>
          </button>

          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                signInDemo('admin');
                router.push('/');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#EEF4FB] hover:bg-[#E1ECF8] text-[#134486] font-semibold text-sm transition"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.login.demoBtn}</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
