import { CalendarPlus, X } from 'lucide-react';
import type { FixedCost } from '../types/finance';
import {
  formatCurrencyBRL,
  formatDateBR,
  getFrequencyLabel,
  getNextCycleDate,
} from '../lib/dateAndFormat';

interface RecurrenceConfirmModalProps {
  cost: FixedCost;
  loading: boolean;
  onConfirmGenerateNext: () => Promise<void>;
  onMarkOnlyPaid: () => Promise<void>;
  onCancel: () => void;
}

export function RecurrenceConfirmModal({
  cost,
  loading,
  onConfirmGenerateNext,
  onMarkOnlyPaid,
  onCancel,
}: RecurrenceConfirmModalProps) {
  const freq = cost.frequency ?? 'mensal';
  const nextDateISO = getNextCycleDate(cost.due_date, freq);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recurrence-modal-title"
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#F0FDF4] dark:bg-emerald-950/50 border border-[#BBF7D0] dark:border-emerald-900/60 text-[#16A34A] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 id="recurrence-modal-title" className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                Gerar próximo ciclo?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recorrência {getFrequencyLabel(freq).toLowerCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Cancelar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
          Deseja marcar <span className="font-medium text-[#0F172A] dark:text-slate-100">{cost.description}</span> como paga e gerar automaticamente o próximo vencimento?
        </p>

        <div className="bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 mb-6 flex items-center justify-between gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Próximo vencimento</p>
            <p className="font-mono font-medium text-[#0F172A] dark:text-slate-100 tabular-nums mt-0.5">
              {formatDateBR(nextDateISO)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Valor</p>
            <p className="font-mono font-medium text-[#0F172A] dark:text-slate-100 tabular-nums mt-0.5">
              {formatCurrencyBRL(cost.amount)}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row-reverse gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirmGenerateNext()}
            className="h-11 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? 'Processando...' : 'Sim, gerar próximo'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onMarkOnlyPaid()}
            className="h-11 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            Apenas marcar como pago
          </button>
        </div>
      </div>
    </div>
  );
}
