import { useState } from 'react';
import { Download, Smartphone, X, Share, CheckCircle2, Terminal } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'mobile' | 'apk'>(() =>
    isIOS ? 'mobile' : 'apk'
  );

  // Suppress install UI when already running as an installed standalone PWA / Capacitor app
  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setActiveTab(isIOS ? 'mobile' : 'mobile');
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePrimaryClick()}
        className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-[#15803D] dark:text-emerald-400 bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#BBF7D0] dark:border-emerald-900/60 hover:bg-[#DCFCE7] dark:hover:bg-emerald-950/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
        title={isInstallable ? 'Instalar Account Fixed no dispositivo' : 'Instalar no celular ou gerar APK'}
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {isInstallable ? 'Instalar App' : 'App / APK'}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/65 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-apk-modal-title"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="pwa-apk-modal-title"
                    className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
                  >
                    Account Fixed no Smartphone
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Instale como app no celular ou gere o arquivo .apk para Android
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Fechar janela"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pt-4">
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'mobile'}
                  onClick={() => setActiveTab('mobile')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === 'mobile'
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  Instalar no Celular
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'apk'}
                  onClick={() => setActiveTab('apk')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === 'apk'
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  Gerar Arquivo .APK
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeTab === 'mobile' ? (
                <>
                  {isInstallable && (
                    <button
                      type="button"
                      onClick={() => void install()}
                      className="w-full h-10 px-4 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Instalar agora neste dispositivo</span>
                    </button>
                  )}

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0" />
                      Android (Google Chrome)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400">
                      <li>Abra a URL publicada do <strong>Account Fixed</strong> no Chrome.</li>
                      <li>Toque no menu <strong>⋮</strong> (canto superior direito).</li>
                      <li>Selecione <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
                    </ol>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                      <Share className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
                      iPhone / iPad (Safari)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400">
                      <li>Abra a URL publicada no navegador <strong>Safari</strong>.</li>
                      <li>Toque no botão <strong>Compartilhar</strong> na barra inferior.</li>
                      <li>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                    </ol>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                      1. Automático via GitHub Actions (sem instalar Android Studio)
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">
                      O fluxo <code className="font-mono text-[#0F172A] dark:text-slate-200">.github/workflows/build-apk.yml</code> já está configurado com Capacitor. Ao enviar o projeto ao GitHub, acesse a aba <strong>Actions</strong> e baixe o artefato <code className="font-mono text-[#0F172A] dark:text-slate-200">account-fixed-debug-apk</code> (<code className="font-mono">app-debug.apk</code>).
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
                      2. Compilação local com Capacitor
                    </p>
                    <pre className="p-2.5 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-[#0F172A] dark:text-slate-200 overflow-x-auto">
{`npm run apk:add
npm run apk:open`}
                    </pre>
                    <p className="text-slate-500 dark:text-slate-400">
                      No Android Studio, clique em <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong>.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                      3. Gerar APK pela URL (PWABuilder)
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">
                      Cole a URL HTTPS publicada em <span className="font-mono text-[#0F172A] dark:text-slate-200">pwabuilder.com</span> e selecione <strong>Android</strong> para baixar o pacote <code className="font-mono">.apk</code> assinado usando o manifest PWA já incluído.
                    </p>
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="h-9 px-4 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
