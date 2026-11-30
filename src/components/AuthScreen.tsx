import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  Repeat,
  CalendarCheck,
  ShieldCheck,
  Wallet,
  Check,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  supabase,
  normalizeUsername,
  usernameToEmail,
  extractUsernameFromEmail,
} from '../lib/supabase';
import {
  previewSignIn,
  previewSignUp,
  enterQuickDemoPreview,
} from '../lib/storage';
import type { AuthUser } from '../types/finance';
import type { Theme } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthTab = 'login' | 'register';

export function AuthScreen({ theme, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const normalizedPreview = normalizeUsername(username);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanUsername = normalizeUsername(username);
    if (cleanUsername.length < 3) {
      setError('Digite um nome de usuário com pelo menos 3 caracteres.');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase) {
        const result =
          tab === 'register'
            ? await previewSignUp(username, password)
            : await previewSignIn(username, password);

        if (result.error || !result.user) {
          setError(result.error ?? 'Não foi possível autenticar.');
          return;
        }
        onAuthenticated(result.user);
        return;
      }

      const internalEmail = usernameToEmail(username);

      if (tab === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: internalEmail,
          password,
          options: {
            data: {
              username: cleanUsername,
            },
          },
        });

        if (signUpError) {
          if (signUpError.message.toLowerCase().includes('already registered')) {
            setError('Este nome de usuário já está cadastrado.');
          } else {
            setError(signUpError.message);
          }
          return;
        }

        if (data.session && data.user) {
          onAuthenticated({
            id: data.user.id,
            username:
              (data.user.user_metadata?.username as string | undefined) ||
              extractUsernameFromEmail(data.user.email),
            email: data.user.email ?? internalEmail,
            isPreview: false,
          });
        } else {
          setInfoMessage(
            'Conta criada. Se a confirmação de e-mail estiver ativa no Supabase, desative-a para acesso imediato com usuário.'
          );
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });

        if (signInError) {
          setError('Nome de usuário ou senha incorretos.');
          return;
        }

        if (data.user) {
          onAuthenticated({
            id: data.user.id,
            username:
              (data.user.user_metadata?.username as string | undefined) ||
              extractUsernameFromEmail(data.user.email),
            email: data.user.email ?? internalEmail,
            isPreview: false,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = () => {
    const demoUser = enterQuickDemoPreview();
    onAuthenticated(demoUser);
  };

  return (
    <div className="min-h-[calc(100vh-44px)] bg-white dark:bg-[#0B1120] flex flex-col justify-between transition-colors">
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
            {!isSupabaseConfigured && (
              <button
                type="button"
                onClick={handleQuickDemo}
                className="text-xs font-medium text-[#15803D] dark:text-emerald-400 hover:text-[#166534] dark:hover:text-emerald-300 transition-colors whitespace-nowrap"
              >
                Testar prévia agora
              </button>
            )}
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
                Suas contas fixas organizadas com clareza todos os meses.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Centralize aluguel, energia, internet e assinaturas em um painel simples. Saiba o que já foi pago, o que vence nos próximos dias e mantenha seus lançamentos recorrentes em dia.
              </p>
            </div>

            {/* Clean Product Snapshot Card */}
            <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Progresso do mês</p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 mt-0.5 tabular-nums">
                    68% das contas fixas quitadas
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

          {/* Right Column: Clean Login / Signup Card */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs">
              <div className="mb-6">
                <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
                  {tab === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {tab === 'login'
                    ? 'Entre com seu nome de usuário e senha.'
                    : 'Cadastre um usuário e senha sem precisar de e-mail.'}
                </p>
              </div>

              {/* Segmented Tabs */}
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg mb-6"
                role="tablist"
                aria-label="Modo de acesso"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'login'}
                  onClick={() => {
                    setTab('login');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    tab === 'login'
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'register'}
                  onClick={() => {
                    setTab('register');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    tab === 'register'
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  Criar Conta
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
                  >
                    Nome de usuário
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="ex: ana.silva"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                    required
                  />
                  {normalizedPreview && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                      Identificador: {normalizedPreview}@app.local
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
                  >
                    Senha
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-11 pl-3.5 pr-11 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors"
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3 text-xs text-[#DC2626] dark:text-red-400 bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-900/60 rounded-lg"
                  >
                    {error}
                  </div>
                )}

                {infoMessage && (
                  <div className="p-3 text-xs text-slate-700 dark:text-slate-300 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {infoMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>
                    {loading
                      ? 'Aguarde...'
                      : tab === 'login'
                      ? 'Entrar'
                      : 'Criar Conta'}
                  </span>
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>

              {!isSupabaseConfigured && (
                <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                  <button
                    type="button"
                    onClick={handleQuickDemo}
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#15803D] dark:hover:text-emerald-400 underline underline-offset-4 transition-colors"
                  >
                    Entrar na prévia com dados de exemplo
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
