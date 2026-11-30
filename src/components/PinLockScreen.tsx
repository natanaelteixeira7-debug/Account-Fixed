import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Delete, Lock, ArrowLeft } from 'lucide-react';
import { verifyUserPin, previewVerifyPassword } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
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

  const [passwordMode, setPasswordMode] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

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
      if (verifying || passwordMode) return;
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
    [verifying, passwordMode, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (verifying || passwordMode) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [verifying, passwordMode]);

  useEffect(() => {
    if (passwordMode) return;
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
  }, [passwordMode, handleDigit, handleBackspace]);

  const handlePasswordUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (password.length < 6) {
      setPasswordError('Digite sua senha (mínimo 6 caracteres).');
      return;
    }

    setPasswordLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase || user.isPreview) {
        const ok = await previewVerifyPassword(user.email, password);
        if (ok) {
          onUnlock();
        } else {
          setPasswordError('Senha incorreta.');
        }
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password,
      });

      if (signInError) {
        setPasswordError('Senha incorreta.');
        return;
      }
      onUnlock();
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-44px)] flex flex-col items-center justify-center px-4 py-12 bg-white dark:bg-[#0B1120] relative transition-colors">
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

        {!passwordMode ? (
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
              <button
                type="button"
                onClick={() => {
                  setPasswordMode(true);
                  setError(null);
                  setPin('');
                }}
                className="font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                Entrar com senha
              </button>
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
          <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <button
              type="button"
              onClick={() => {
                setPasswordMode(false);
                setPasswordError(null);
                setPassword('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 mb-4 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao PIN</span>
            </button>

            <form onSubmit={handlePasswordUnlock} className="space-y-4">
              <div>
                <label
                  htmlFor="unlock-password"
                  className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
                >
                  Senha da conta
                </label>
                <input
                  id="unlock-password"
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full h-11 px-3.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D]"
                  required
                />
              </div>

              {passwordError && (
                <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400">
                  {passwordError}
                </p>
              )}

              <button
                type="submit"
                disabled={passwordLoading}
                className="w-full h-11 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors"
              >
                {passwordLoading ? 'Verificando...' : 'Desbloquear'}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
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
