import { useMemo, useState } from 'react';
import { X, Copy, Check, Share2, Printer, Download } from 'lucide-react';
import type { FixedCost, TypeFilter } from '../types/finance';
import {
  buildMinimalistCsv,
  buildMinimalistTextSummary,
  getFilteredExportCosts,
} from '../lib/exportSummary';
import {
  formatCurrencyBRL,
  formatDateBR,
  getCostType,
  getDueStatusInfo,
} from '../lib/dateAndFormat';

interface ExportModalProps {
  periodLabel: string;
  periodSlug: string;
  typeFilter: TypeFilter;
  costs: FixedCost[];
  todayISO: string;
  baseSalary: number;
  thirteenthAmount: number;
  extraAmount: number;
  extraNote: string;
  onClose: () => void;
  onExported?: (msg: string) => void;
}

export function ExportModal({
  periodLabel,
  periodSlug,
  typeFilter,
  costs,
  todayISO,
  baseSalary,
  thirteenthAmount,
  extraAmount,
  extraNote,
  onClose,
  onExported,
}: ExportModalProps) {
  const totalIncome = baseSalary + thirteenthAmount + extraAmount;
  const [includeIncome, setIncludeIncome] = useState(totalIncome > 0);
  const [includePaid, setIncludePaid] = useState(true);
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

  const visibleCosts = useMemo(
    () => getFilteredExportCosts(costs, includePaid),
    [costs, includePaid]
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

  const totalAll = costs.reduce((acc, c) => acc + c.amount, 0);
  const paidTotal = costs.filter((c) => c.is_paid).reduce((acc, c) => acc + c.amount, 0);
  const remainingTotal = Math.max(0, totalAll - paidTotal);

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px] print:hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
      >
        <div className="w-full max-w-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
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
                {periodLabel} · Formato limpo para enviar ou salvar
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

          {/* Options */}
          <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/50 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            {totalIncome > 0 && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={includeIncome}
                  onChange={(e) => setIncludeIncome(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
                />
                <span>Incluir renda e saldo livre</span>
              </label>
            )}
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 select-none">
              <input
                type="checkbox"
                checked={includePaid}
                onChange={(e) => setIncludePaid(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
              />
              <span>Incluir contas já pagas</span>
            </label>
          </div>

          {/* Minimalist Preview */}
          <div className="p-6 overflow-y-auto flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
              Pré-visualização minimalista
            </p>
            <pre className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed text-[#0F172A] dark:text-slate-200 font-mono whitespace-pre-wrap break-words select-all">
              {textSummary}
            </pre>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF / Imprimir</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Minimalist Print / PDF Layout */}
      <div className="hidden print:block bg-white text-[#0F172A] p-2">
        <div className="flex items-baseline justify-between border-b border-slate-300 pb-3 mb-5">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Account Fixed</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Resumo financeiro · {periodLabel}
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Emitido em {formatDateBR(todayISO)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 text-xs">
          {includeIncome && totalIncome > 0 && (
            <div className="border border-slate-200 rounded-lg p-3.5">
              <p className="text-slate-500 mb-1">Renda considerada</p>
              <p className="text-base font-mono font-semibold tabular-nums">
                {formatCurrencyBRL(totalIncome)}
              </p>
              <p className="text-slate-500 mt-1">
                {baseSalary > 0 ? `Base ${formatCurrencyBRL(baseSalary)}` : ''}
                {thirteenthAmount > 0 ? ` · 13º ${formatCurrencyBRL(thirteenthAmount)}` : ''}
                {extraAmount > 0 ? ` · Extra ${formatCurrencyBRL(extraAmount)}` : ''}
              </p>
              <p className="mt-1.5 font-medium">
                {((totalAll / totalIncome) * 100).toFixed(1).replace('.', ',')}% comprometido ·{' '}
                {totalIncome - totalAll < 0 ? 'Déficit ' : 'Saldo livre '}
                {formatCurrencyBRL(totalIncome - totalAll)}
              </p>
            </div>
          )}

          <div className="border border-slate-200 rounded-lg p-3.5">
            <p className="text-slate-500 mb-1">Total de gastos</p>
            <p className="text-base font-mono font-semibold tabular-nums">
              {formatCurrencyBRL(totalAll)}
            </p>
            <p className="text-slate-500 mt-1">
              Pago: {formatCurrencyBRL(paidTotal)} · Restante: {formatCurrencyBRL(remainingTotal)}
            </p>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 text-slate-500">
              <th className="py-2 font-medium">Descrição</th>
              <th className="py-2 font-medium">Categoria</th>
              <th className="py-2 font-medium">Tipo</th>
              <th className="py-2 font-medium">Vencimento</th>
              <th className="py-2 font-medium">Situação</th>
              <th className="py-2 font-medium text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleCosts.map((item) => {
              const info = getDueStatusInfo(item, todayISO);
              const status = item.is_paid
                ? 'Pago'
                : info.status === 'overdue'
                ? 'Vencido'
                : 'Pendente';
              return (
                <tr key={item.id}>
                  <td className="py-2 pr-3 font-medium">{item.description}</td>
                  <td className="py-2 pr-3 text-slate-600">{item.category}</td>
                  <td className="py-2 pr-3 text-slate-600">
                    {getCostType(item) === 'variavel' ? 'Variável' : 'Fixo'}
                  </td>
                  <td className="py-2 pr-3 font-mono tabular-nums">
                    {formatDateBR(item.due_date)}
                  </td>
                  <td className="py-2 pr-3">{status}</td>
                  <td className="py-2 font-mono tabular-nums text-right font-medium">
                    {formatCurrencyBRL(item.amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
