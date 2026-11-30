import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  Repeat,
  CalendarCheck,
  ShieldCheck,
  Wallet,
  Check,
  Cloud,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { enterQuickDemoPreview } from '../lib/storage';
import type { AuthUser } from '../types/finance';
import type { Theme } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthScreen({ theme, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      onAuthenticated({
        id: fbUser.uid,
        username:
          fbUser.displayName?.trim() ||
          fbUser.email?.split('@')[0] ||
          'Usuário',
        email: fbUser.email ?? '',
        isPreview: false,
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          'Domínio ainda não autorizado no Firebase. Adicione este domínio em Firebase Console → Authentication → Settings → Authorized domains.'
        );
      } else if (code === 'auth/popup-blocked') {
        setError('O navegador bloqueou a janela de login. Permita pop-ups e tente novamente.');
      } else {
        setError('Não foi possível entrar com o Google agora. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLocalOnlyMode = () => {
    const demoUser = enterQuickDemoPreview();
    onAuthenticated(demoUser);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B1120] flex flex-col justify-between transition-colors">
      {/* Subtle Top Bar */}
      <header className="border-b border-slate-100 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
              Account Fixed
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <PWAInstallButton />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      {/* Main Split Editorial + Auth Layout */}
      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Editorial Showcase */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-[#15803D] dark:text-emerald-400">
                Organização financeira pessoal
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[#0F172A] dark:text-slate-100 leading-[1.15] text-balance">
                Suas contas fixas e variáveis organizadas com clareza todos os meses.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Centralize aluguel, energia, internet e gastos do dia a dia em um painel simples. Tudo salvo automaticamente na nuvem para acessar do celular ou computador.
              </p>
            </div>

            {/* Clean Product Snapshot Card */}
            <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Progresso do mês</p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 mt-0.5 tabular-nums">
                    68% das contas do mês quitadas
                  </p>
                </div>
                <span className="text-sm font-mono font-semibold text-[#16A34A] dark:text-emerald-400 tabular-nums">
                  R$ 2.150,00 / R$ 3.160,00
                </span>
              </div>

              <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden my-4">
                <div className="h-full w-[68%] bg-[#16A34A] dark:bg-emerald-500 rounded-full" />
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                <div className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-[#0F172A] dark:text-slate-100">
                      Aluguel Residencial
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">
                      Moradia · Recorrente
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[#16A34A] dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                      <Check className="w-3 h-3" /> Pago
                    </span>
                    <span className="font-mono font-medium text-[#0F172A] dark:text-slate-100 tabular-nums">
                      R$ 2.150,00
                    </span>
                  </div>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-[#0F172A] dark:text-slate-100">
                      Internet Fibra
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 ml-2">
                      Assinaturas · Vence em 3 dias
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[#D97706] dark:text-amber-400 font-medium">
                      A vencer
                    </span>
                    <span className="font-mono font-medium text-[#0F172A] dark:text-slate-100 tabular-nums">
                      R$ 119,90
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Concise Feature Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-1">
              <div className="space-y-1.5">
                <CalendarCheck className="w-4 h-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Fila de urgência
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Vencidos e próximos do prazo sempre no topo da lista.
                </p>
              </div>
              <div className="space-y-1.5">
                <Repeat className="w-4 h-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Recorrência fácil
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Ative pagamento recorrente mensal, semanal ou anual em um clique.
                </p>
              </div>
              <div className="space-y-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Acesso com PIN
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Proteja sua sessão no dispositivo com PIN numérico de 4 dígitos.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Clean 1-Click Cloud Login Card */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-400 text-xs font-medium mb-4">
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sincronização automática na nuvem</span>
              </div>

              <div className="mb-6">
                <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
                  Acesse sua conta
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Entre com sua conta Google em um clique. Seus lançamentos e salário ficam salvos na nuvem sem precisar configurar nada.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3 text-xs text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-900/60 rounded-lg"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="w-full h-12 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors flex items-center justify-center gap-3 whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                  />
                </svg>
                <span>{loading ? 'Conectando...' : 'Entrar com Google'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>

              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                Após entrar, você pode definir um PIN de 4 dígitos para abrir o app rapidamente no celular.
              </p>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  type="button"
                  onClick={handleLocalOnlyMode}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#15803D] dark:hover:text-emerald-400 underline underline-offset-4 transition-colors"
                >
                  Testar ou usar apenas neste aparelho (sem nuvem)
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
