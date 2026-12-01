import { useMemo, useState } from 'react';
import { X, Copy, Check, Share2, Printer, Download } from 'lucide-react';
import type { FixedCost, TypeFilter } from '../types/finance';
import {
  buildMinimalistCsv,
  buildMinimalistTextSummary,
} from '../lib/exportSummary';
import { MinimalistPdfReport } from './MinimalistPdfReport';

interface ExportModalProps {
  periodLabel: string;
  periodSlug: string;
  typeFilter: TypeFilter;
  costs: FixedCost[];
  allCosts: FixedCost[];
  referenceYear: number;
  referenceMonth: number;
  todayISO: string;
  baseSalary: number;
  mealAllowance: number;
  thirteenthAmount: number;
  extraAmount: number;
  extraNote: string;
  onClose: () => void;
  onExported?: (msg: string) => void;
}

type PreviewTab = 'pdf' | 'texto';

export function ExportModal({
  periodLabel,
  periodSlug,
  typeFilter,
  costs,
  allCosts,
  referenceYear,
  referenceMonth,
  todayISO,
  baseSalary,
  mealAllowance,
  thirteenthAmount,
  extraAmount,
  extraNote,
  onClose,
  onExported,
}: ExportModalProps) {
  const totalIncome = baseSalary + mealAllowance + thirteenthAmount + extraAmount;
  const [includeIncome, setIncludeIncome] = useState(totalIncome > 0);
  const [includePaid, setIncludePaid] = useState(true);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('pdf');
  const [copied, setCopied] = useState(false);

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const exportOptions = useMemo(
    () => ({
      periodLabel,
      typeFilter,
      costs,
      todayISO,
      baseSalary,
      mealAllowance,
      thirteenthAmount,
      extraAmount,
      extraNote,
      includeIncome,
      includePaid,
    }),
    [
      periodLabel,
      typeFilter,
      costs,
      todayISO,
      baseSalary,
      mealAllowance,
      thirteenthAmount,
      extraAmount,
      extraNote,
      includeIncome,
      includePaid,
    ]
  );

  const textSummary = useMemo(
    () => buildMinimalistTextSummary(exportOptions),
    [exportOptions]
  );

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(textSummary);
      setCopied(true);
      onExported?.('Resumo copiado para a área de transferência.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onExported?.('Não foi possível copiar automaticamente.');
    }
  };

  const handleNativeShare = async () => {
    if (!canShare) return;
    try {
      await navigator.share({
        title: `Account Fixed · ${periodLabel}`,
        text: textSummary,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildMinimalistCsv(exportOptions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `account-fixed-${periodSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExported?.('Planilha CSV gerada com sucesso.');
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px] print:hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
      >
        <div className="w-full max-w-3xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2
                id="export-modal-title"
                className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Exportar resumo
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {periodLabel} · PDF visual com gráficos, texto para envio ou planilha CSV
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Options & Preview Mode Switch */}
          <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {totalIncome > 0 && (
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 select-none">
                  <input
                    type="checkbox"
                    checked={includeIncome}
                    onChange={(e) => setIncludeIncome(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
                  />
                  <span>Incluir renda e saldo</span>
                </label>
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={includePaid}
                  onChange={(e) => setIncludePaid(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
                />
                <span>Incluir contas pagas</span>
              </label>
            </div>

            <div
              className="inline-flex items-center gap-0.5 p-0.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg"
              role="tablist"
              aria-label="Modo de visualização"
            >
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === 'pdf'}
                onClick={() => setPreviewTab('pdf')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  previewTab === 'pdf'
                    ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                Prévia PDF (com gráficos)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === 'texto'}
                onClick={() => setPreviewTab('texto')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  previewTab === 'texto'
                    ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                Texto simples
              </button>
            </div>
          </div>

          {/* Preview Body */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 dark:bg-slate-950/60">
            {previewTab === 'pdf' ? (
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs">
                <MinimalistPdfReport
                  periodLabel={periodLabel}
                  typeFilter={typeFilter}
                  costs={costs}
                  allCosts={allCosts}
                  referenceYear={referenceYear}
                  referenceMonth={referenceMonth}
                  todayISO={todayISO}
                  baseSalary={baseSalary}
                  mealAllowance={mealAllowance}
                  thirteenthAmount={thirteenthAmount}
                  extraAmount={extraAmount}
                  extraNote={extraNote}
                  includeIncome={includeIncome}
                  includePaid={includePaid}
                />
              </div>
            ) : (
              <pre className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed text-[#0F172A] dark:text-slate-200 font-mono whitespace-pre-wrap break-words select-all">
                {textSummary}
              </pre>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Salvar PDF / Imprimir</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copiar texto</span>
                  </>
                )}
              </button>

              {canShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Baixar CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Minimalist Print / PDF Layout */}
      <div className="hidden print:block bg-white text-[#0F172A]">
        <MinimalistPdfReport
          periodLabel={periodLabel}
          typeFilter={typeFilter}
          costs={costs}
          allCosts={allCosts}
          referenceYear={referenceYear}
          referenceMonth={referenceMonth}
          todayISO={todayISO}
          baseSalary={baseSalary}
          mealAllowance={mealAllowance}
          thirteenthAmount={thirteenthAmount}
          extraAmount={extraAmount}
          extraNote={extraNote}
          includeIncome={includeIncome}
          includePaid={includePaid}
        />
      </div>
    </>
  );
}
