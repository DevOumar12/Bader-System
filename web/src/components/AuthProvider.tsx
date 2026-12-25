'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { StaffRole } from '@/lib/types';

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  isDemo: boolean;
}

interface AuthContextValue {
  user: StaffUser | null;
  loading: boolean;
  isDemoMode: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signInDemo: (role?: StaffRole) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      // Auto-hydrate demo user so the app works out-of-the-box locally
      const savedDemo = window.localStorage.getItem('abk_demo_user');
      if (savedDemo) {
        try {
          setUser(JSON.parse(savedDemo) as StaffUser);
        } catch {
          setUser({
            id: 'demo-admin',
            email: 'admin@badr-alkoubra.com',
            fullName: 'ABK Operations Admin',
            role: 'admin',
            isDemo: true,
          });
        }
      } else {
        setUser({
          id: 'demo-admin',
          email: 'admin@badr-alkoubra.com',
          fullName: 'ABK Operations Admin',
          role: 'admin',
          isDemo: true,
        });
      }
      setLoading(false);
      return;
    }

    let active = true;

    async function loadSession() {
      const {
        data: { user: supaUser },
      } = await supabase!.auth.getUser();
      if (!active) return;

      if (supaUser) {
        const appRole = (supaUser.app_metadata?.role as StaffRole) || 'officer';
        setUser({
          id: supaUser.id,
          email: supaUser.email || '',
          fullName: (supaUser.user_metadata?.full_name as string) || supaUser.email || 'Staff',
          role: appRole,
          isDemo: false,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    }

    loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const appRole = (session.user.app_metadata?.role as StaffRole) || 'officer';
        setUser({
          id: session.user.id,
          email: session.user.email || '',
          fullName: (session.user.user_metadata?.full_name as string) || session.user.email || 'Staff',
          role: appRole,
          isDemo: false,
        });
      } else {
        setUser(null);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return { error: 'Supabase is not configured. Use Demo Mode.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signInDemo = (role: StaffRole = 'admin') => {
    const demoUser: StaffUser = {
      id: `demo-${role}`,
      email: `${role}@badr-alkoubra.com`,
      fullName: role === 'admin' ? 'ABK Admin (Demo)' : 'ABK Operations Officer (Demo)',
      role,
      isDemo: true,
    };
    window.localStorage.setItem('abk_demo_user', JSON.stringify(demoUser));
    setUser(demoUser);
  };

  const signOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    window.localStorage.removeItem('abk_demo_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode: !configured,
        signIn,
        signInDemo,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
