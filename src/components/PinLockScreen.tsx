import { useState, useEffect, useCallback } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Delete, Lock, ArrowLeft } from 'lucide-react';
import { verifyUserPin } from '../lib/storage';
import { auth, googleProvider } from '../lib/firebase';
import type { AuthUser } from '../types/finance';
import type { Theme } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';

interface PinLockScreenProps {
  user: AuthUser;
  theme: Theme;
  onToggleTheme: () => void;
  onUnlock: () => void;
  onSignOut: () => void;
}

export function PinLockScreen({
  user,
  theme,
  onToggleTheme,
  onUnlock,
  onSignOut,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [fallbackMode, setFallbackMode] = useState(false);
  const [fallbackError, setFallbackError] = useState<string | null>(null);
  const [fallbackLoading, setFallbackLoading] = useState(false);

  const submitPin = useCallback(
    async (digits: string) => {
      setVerifying(true);
      setError(null);
      try {
        const ok = await verifyUserPin(user.id, digits);
        if (ok) {
          onUnlock();
        } else {
          setError('PIN incorreto. Tente novamente.');
          setPin('');
        }
      } finally {
        setVerifying(false);
      }
    },
    [user.id, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (verifying || fallbackMode) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [verifying, fallbackMode, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (verifying || fallbackMode) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [verifying, fallbackMode]);

  useEffect(() => {
    if (fallbackMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fallbackMode, handleDigit, handleBackspace]);

  const handleGoogleReauth = async () => {
    setFallbackError(null);
    setFallbackLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.uid === user.id || !user.isPreview) {
        onUnlock();
      } else {
        setFallbackError('A conta escolhida não corresponde à sessão bloqueada.');
      }
    } catch {
      setFallbackError('Não foi possível confirmar com sua conta Google. Tente novamente.');
    } finally {
      setFallbackLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-white dark:bg-[#0B1120] relative transition-colors">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <div className="w-full max-w-[340px]">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-slate-100 mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
            Desbloquear acesso
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Conta:{' '}
            <span className="font-medium text-[#0F172A] dark:text-slate-100">
              {user.username}
            </span>
          </p>
        </div>

        {!fallbackMode ? (
          <div>
            {/* 4-digit indicator */}
            <div
              className="flex items-center justify-center gap-4 mb-6"
              aria-label={`PIN digitado: ${pin.length} de 4 dígitos`}
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pin.length;
                return (
                  <div
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                      filled
                        ? 'bg-[#15803D] dark:bg-emerald-400 border-[#15803D] dark:border-emerald-400 scale-110'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                    }`}
                  />
                );
              })}
            </div>

            {error && (
              <p
                role="alert"
                className="text-center text-xs text-[#DC2626] dark:text-red-400 mb-5"
              >
                {error}
              </p>
            )}

            {/* Minimalist Numeric Keypad */}
            <div className="grid grid-cols-3 gap-3 max-w-[264px] mx-auto">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  disabled={verifying}
                  className="h-14 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-lg font-medium text-[#0F172A] dark:text-slate-100 font-mono tabular-nums hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all"
                >
                  {digit}
                </button>
              ))}
              <div />
              <button
                type="button"
                onClick={() => handleDigit('0')}
                disabled={verifying}
                className="h-14 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-lg font-medium text-[#0F172A] dark:text-slate-100 font-mono tabular-nums hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                disabled={verifying || pin.length === 0}
                aria-label="Apagar último dígito"
                className="h-14 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white disabled:opacity-40 active:scale-[0.98] transition-all"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-8 flex items-center justify-center gap-6 text-xs">
              {!user.isPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setFallbackMode(true);
                    setError(null);
                    setPin('');
                  }}
                  className="font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Entrar com Google
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="font-medium text-slate-500 dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 transition-colors whitespace-nowrap"
              >
                Sair da conta
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <button
              type="button"
              onClick={() => {
                setFallbackMode(false);
                setFallbackError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao PIN</span>
            </button>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Confirme o acesso com sua conta Google ({user.email}) para desbloquear o painel.
            </p>

            {fallbackError && (
              <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400">
                {fallbackError}
              </p>
            )}

            <button
              type="button"
              disabled={fallbackLoading}
              onClick={() => void handleGoogleReauth()}
              className="w-full h-11 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors"
            >
              {fallbackLoading ? 'Verificando...' : 'Confirmar com Google'}
            </button>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-center">
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-red-400 transition-colors"
              >
                Sair da conta
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
