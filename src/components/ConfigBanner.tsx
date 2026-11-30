import { useState } from 'react';
import { Info, X, Copy, Check } from 'lucide-react';
import { SUPABASE_SCHEMA_SQL } from '../lib/supabase';

export function ConfigBanner() {
  const [showInstructions, setShowInstructions] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <>
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
            <p className="leading-snug">
              Modo de prévia local: defina{' '}
              <code className="font-mono text-[11px] text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-900 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                VITE_SUPABASE_URL
              </code>{' '}
              e{' '}
              <code className="font-mono text-[11px] text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-900 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              no arquivo <span className="font-medium text-[#0F172A] dark:text-slate-200">.env</span> ou nas variáveis de ambiente para sincronizar com o Supabase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInstructions(true)}
            className="text-xs font-medium text-[#15803D] dark:text-emerald-400 underline underline-offset-4 hover:text-[#166534] dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
          >
            Ver guia SQL
          </button>
        </div>
      </div>

      {showInstructions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sql-guide-title"
        >
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 id="sql-guide-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                Configuração do Supabase
              </h2>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
                aria-label="Fechar guia"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Adicione as chaves no arquivo <code className="font-mono text-xs text-[#0F172A] dark:text-slate-100">.env</code> na raiz do projeto (ou nas variáveis de ambiente da hospedagem) e execute o script abaixo no SQL Editor do seu projeto Supabase:
            </p>

            <div className="relative bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 mb-5">
              <button
                type="button"
                onClick={handleCopySql}
                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado' : 'Copiar SQL'}</span>
              </button>
              <pre className="font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 overflow-x-auto pr-20">
                {SUPABASE_SCHEMA_SQL}
              </pre>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
