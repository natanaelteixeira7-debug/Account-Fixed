import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  getPreviewSession,
  clearPreviewSession,
  isPinEnabled,
} from './lib/storage';
import { applyTheme, getInitialTheme, type Theme } from './lib/theme';
import type { AuthUser } from './types/finance';
import { AuthScreen } from './components/AuthScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { Dashboard } from './components/Dashboard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ErrorBoundary } from './components/ErrorBoundary';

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
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const authUser: AuthUser = {
          id: firebaseUser.uid,
          username:
            firebaseUser.displayName?.trim() ||
            firebaseUser.email?.split('@')[0] ||
            'Usuário',
          email: firebaseUser.email ?? '',
          isPreview: false,
        };
        setUser(authUser);
        setPinLocked(isPinEnabled(authUser.id));
        setInitializing(false);
        return;
      }

      const localUser = getPreviewSession();
      if (localUser) {
        setUser(localUser);
        setPinLocked(isPinEnabled(localUser.id));
      } else {
        setUser(null);
        setPinLocked(false);
      }
      setInitializing(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAuthenticated = useCallback((authenticatedUser: AuthUser) => {
    setUser(authenticatedUser);
    setPinLocked(false);
  }, []);

  const handleSignOut = useCallback(async () => {
    if (user && !user.isPreview) {
      await signOut(auth);
    } else {
      clearPreviewSession();
    }
    setUser(null);
    setPinLocked(false);
  }, [user]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 transition-colors">
        {initializing ? (
          <div className="min-h-screen flex items-center justify-center">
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
    </ErrorBoundary>
  );
}
