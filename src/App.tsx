import { useState, useEffect, useCallback } from 'react';
import {
  isSupabaseConfigured,
  supabase,
  extractUsernameFromEmail,
} from './lib/supabase';
import {
  getPreviewSession,
  clearPreviewSession,
  isPinEnabled,
} from './lib/storage';
import { applyTheme, getInitialTheme, type Theme } from './lib/theme';
import type { AuthUser } from './types/finance';
import { ConfigBanner } from './components/ConfigBanner';
import { AuthScreen } from './components/AuthScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { Dashboard } from './components/Dashboard';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [pinLocked, setPinLocked] = useState(false);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        if (!isSupabaseConfigured || !supabase) {
          const localUser = getPreviewSession();
          if (active && localUser) {
            setUser(localUser);
            setPinLocked(isPinEnabled(localUser.id));
          }
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (active && session?.user) {
          const metaSalary = Number(session.user.user_metadata?.monthly_salary);
          const authUser: AuthUser = {
            id: session.user.id,
            username:
              (session.user.user_metadata?.username as string | undefined) ||
              extractUsernameFromEmail(session.user.email),
            email: session.user.email ?? '',
            isPreview: false,
            monthly_salary: Number.isFinite(metaSalary) && metaSalary > 0 ? metaSalary : undefined,
          };
          setUser(authUser);
          setPinLocked(isPinEnabled(authUser.id));
        }
      } finally {
        if (active) setInitializing(false);
      }
    }

    void loadSession();

    if (isSupabaseConfigured && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === 'SIGNED_OUT' || !session?.user) {
          setUser(null);
          setPinLocked(false);
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const metaSalary = Number(session.user.user_metadata?.monthly_salary);
          const authUser: AuthUser = {
            id: session.user.id,
            username:
              (session.user.user_metadata?.username as string | undefined) ||
              extractUsernameFromEmail(session.user.email),
            email: session.user.email ?? '',
            isPreview: false,
            monthly_salary: Number.isFinite(metaSalary) && metaSalary > 0 ? metaSalary : undefined,
          };
          setUser(authUser);
        }
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = useCallback((authenticatedUser: AuthUser) => {
    setUser(authenticatedUser);
    setPinLocked(false);
  }, []);

  const handleSignOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase && !user?.isPreview) {
      await supabase.auth.signOut();
    } else {
      clearPreviewSession();
    }
    setUser(null);
    setPinLocked(false);
  }, [user]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 transition-colors">
      {!isSupabaseConfigured && <ConfigBanner />}

      {initializing ? (
        <div className="min-h-[calc(100vh-44px)] flex items-center justify-center">
          <div className="text-sm text-slate-400 dark:text-slate-500">Carregando...</div>
        </div>
      ) : !user ? (
        <AuthScreen
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthenticated={handleAuthenticated}
        />
      ) : pinLocked ? (
        <PinLockScreen
          user={user}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onUnlock={() => setPinLocked(false)}
          onSignOut={() => void handleSignOut()}
        />
      ) : (
        <Dashboard
          user={user}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onLockWithPin={() => setPinLocked(true)}
          onSignOut={() => void handleSignOut()}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
