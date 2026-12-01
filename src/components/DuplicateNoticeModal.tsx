import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatMonthYearLabel,
  getDueStatusInfo,
  parseISODateParts,
} from '../lib/dateAndFormat';
import {
  getDuplicateReasonLabel,
  type DuplicateSource,
  type SkippedDuplicateItem,
} from '../lib/duplicateCheck';

export interface DuplicateNoticeState {
  items: SkippedDuplicateItem[];
  source: DuplicateSource;
  createdCount?: number;
  paidSourceDescription?: string;
}

interface DuplicateNoticeModalProps {
  notice: DuplicateNoticeState;
  onClose: () => void;
}

export function DuplicateNoticeModal({ notice, onClose }: DuplicateNoticeModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const firstItem = notice.items[0];
  const monthParts = firstItem ? parseISODateParts(firstItem.attemptedDueDate) : null;
  const targetMonthLabel = monthParts
    ? formatMonthYearLabel(monthParts.year, monthParts.month)
    : 'mês de destino';

  const renderDescription = () => {
    if (notice.source === 'recorrencia') {
      return (
        <>
          O pagamento de{' '}
          <span className="font-medium text-[#0F172A] dark:text-slate-100">
            {notice.paidSourceDescription ?? firstItem?.attemptedDescription}
          </span>{' '}
          foi marcado como pago, mas a geração automática para{' '}
          <span className="font-medium text-[#0F172A] dark:text-slate-100">
            {targetMonthLabel}
          </span>{' '}
          foi desconsiderada porque já existe um lançamento equivalente nesse mês.
        </>
      );
    }

    if ((notice.createdCount ?? 0) > 0) {
      const created = notice.createdCount ?? 0;
      return (
        <>
          {created === 1
            ? '1 lançamento sem duplicidade foi salvo, e '
            : `${created} lançamentos sem duplicidade foram salvos, e `}
          {notice.items.length === 1
            ? '1 lançamento duplicado foi desconsiderado:'
            : `${notice.items.length} lançamentos duplicados foram desconsiderados:`}
        </>
      );
    }

    return notice.items.length === 1
      ? 'O lançamento foi desconsiderado porque já existe uma conta com o mesmo nome ou mesmo valor e vencimento no mês selecionado.'
      : `${notice.items.length} lançamentos foram desconsiderados porque já existem contas equivalentes nos meses selecionados.`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-notice-title"
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="duplicate-notice-title"
                className="text-base font-semibold text-[#0F172A] dark:text-slate-100"
              >
                Duplicidade identificada
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lançamento desconsiderado automaticamente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
          {renderDescription()}
        </p>

        <div className="space-y-2.5 max-h-64 overflow-y-auto mb-6">
          {notice.items.map((item, idx) => {
            const statusInfo = getDueStatusInfo(item.existingCost);
            return (
              <div
                key={`${item.existingCost.id}-${item.attemptedDueDate}-${idx}`}
                className="bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 px-2 py-0.5 rounded">
                    {getDuplicateReasonLabel(item.reason)}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tentativa: {formatDateBR(item.attemptedDueDate)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3 mt-2">
                  <div className="min-w-0">
                    <p className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                      {item.existingCost.description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Já cadastrado para {formatDateBR(item.existingCost.due_date)} ·{' '}
                      <span
                        className={
                          item.existingCost.is_paid
                            ? 'text-[#15803D] dark:text-emerald-400 font-medium'
                            : statusInfo.status === 'overdue'
                              ? 'text-[#DC2626] dark:text-red-400 font-medium'
                              : 'text-slate-600 dark:text-slate-300'
                        }
                      >
                        {statusInfo.label}
                      </span>
                    </p>
                  </div>
                  <p className="font-mono font-medium text-[#0F172A] dark:text-slate-100 tabular-nums shrink-0">
                    {formatCurrencyBRL(item.existingCost.amount)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 px-4 text-sm font-medium text-white dark:text-[#0F172A] bg-[#0F172A] dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
