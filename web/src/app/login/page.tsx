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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0B1F3A] via-[#16355F] to-[#7A1C2E] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border-t-4 border-[#C9A227]">
        <div className="p-6 text-center bg-[#0B1F3A] text-white">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#7A1C2E] border-2 border-[#C9A227] flex items-center justify-center font-extrabold text-xl text-[#E5C158] mb-3">
            ABK
          </div>
          <h1 className="text-xl font-extrabold">{t.login.title}</h1>
          <p className="text-xs text-slate-300 mt-1">{t.login.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.login.email}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.login.password}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#16355F] text-white font-bold text-sm transition"
          >
            <Lock className="w-4 h-4 text-[#E5C158]" />
            <span>{t.login.signInBtn}</span>
          </button>

          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                signInDemo('admin');
                router.push('/');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#E5C158] text-[#0B1F3A] font-bold text-sm transition"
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
