import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { X, Repeat } from 'lucide-react';
import type {
  Category,
  CostType,
  FixedCost,
  FixedCostInput,
  RecurrenceFrequency,
} from '../types/finance';
import {
  formatCentsToInput,
  formatDateBR,
  getCostType,
  getFrequencyLabel,
  getNextCycleDate,
  getTodayISO,
  isCostRecurring,
  numberToInputDisplay,
  parseCurrencyInputToNumber,
} from '../lib/dateAndFormat';

interface FixedCostModalProps {
  initialData?: FixedCost | null;
  defaultDueDate?: string;
  onClose: () => void;
  onSave: (input: FixedCostInput, existingId?: string) => Promise<void>;
}

const CATEGORIES: Category[] = [
  'Moradia',
  'Consumo',
  'Assinaturas',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Lazer',
  'Outros',
];

const FREQUENCIES: RecurrenceFrequency[] = ['semanal', 'quinzenal', 'mensal', 'anual'];

export function FixedCostModal({
  initialData,
  defaultDueDate,
  onClose,
  onSave,
}: FixedCostModalProps) {
  const [costType, setCostType] = useState<CostType>(
    initialData ? getCostType(initialData) : 'fixo'
  );
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [category, setCategory] = useState<Category>(initialData?.category ?? 'Moradia');
  const [amountDisplay, setAmountDisplay] = useState(
    initialData ? numberToInputDisplay(initialData.amount) : ''
  );
  const [dueDate, setDueDate] = useState(
    initialData?.due_date ?? defaultDueDate ?? getTodayISO()
  );

  const [isRecurring, setIsRecurring] = useState<boolean>(
    initialData ? isCostRecurring(initialData) : true
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    initialData?.frequency ?? 'mensal'
  );
  const [autoRenew, setAutoRenew] = useState<boolean>(
    initialData ? (initialData.auto_renew ?? isCostRecurring(initialData)) : true
  );
  const [repeatCount, setRepeatCount] = useState<number>(1);
  const [markAsPaidOnCreate, setMarkAsPaidOnCreate] = useState<boolean>(false);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectCostType = (nextType: CostType) => {
    setCostType(nextType);
    if (!initialData) {
      if (nextType === 'variavel') {
        setIsRecurring(false);
        setRepeatCount(1);
        if (category === 'Moradia' || category === 'Consumo' || category === 'Assinaturas') {
          setCategory('Alimentação');
        }
      } else {
        setIsRecurring(true);
        setAutoRenew(true);
        setMarkAsPaidOnCreate(false);
        if (
          category === 'Alimentação' ||
          category === 'Transporte' ||
          category === 'Saúde' ||
          category === 'Lazer'
        ) {
          setCategory('Moradia');
        }
      }
    }
  };

  const handleAmountChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setAmountDisplay('');
      return;
    }
    const cents = parseInt(digits, 10);
    setAmountDisplay(formatCentsToInput(cents));
    setError(null);
  };

  const lastProjectedDate = useMemo(() => {
    if (!isRecurring || repeatCount <= 1 || !dueDate) return null;
    let cursor = dueDate;
    for (let i = 1; i < repeatCount; i++) {
      cursor = getNextCycleDate(cursor, frequency);
    }
    return cursor;
  }, [isRecurring, repeatCount, dueDate, frequency]);

  const handleToggleRecurring = () => {
    setIsRecurring((prev) => {
      const next = !prev;
      if (next && !autoRenew) {
        setAutoRenew(true);
      }
      if (!next) {
        setRepeatCount(1);
      }
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setError('Informe a descrição do lançamento.');
      return;
    }

    const numericAmount = parseCurrencyInputToNumber(amountDisplay);
    if (numericAmount <= 0) {
      setError('Informe um valor maior que R$ 0,00.');
      return;
    }

    if (!dueDate) {
      setError('Selecione a data de vencimento ou pagamento.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          description: trimmedDesc,
          category,
          cost_type: costType,
          amount: numericAmount,
          due_date: dueDate,
          recurrence: isRecurring ? 'mensal' : 'unica',
          is_recurring: isRecurring,
          frequency,
          auto_renew: isRecurring ? autoRenew : false,
          repeat_count: !initialData && isRecurring ? repeatCount : 1,
          is_paid: !initialData ? markAsPaidOnCreate : undefined,
        },
        initialData?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar lançamento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cost-modal-title"
    >
      <div className="bg-white dark:bg-[#0F172A] border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl w-full sm:max-w-md p-6 shadow-sm max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 id="cost-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-slate-100">
            {initialData ? 'Editar Lançamento' : 'Novo Lançamento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Fechar formulário"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Fixed vs Variable Cost Type Selector */}
          <div>
            <span className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
              Tipo de custo
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => handleSelectCostType('fixo')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  costType === 'fixo'
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                Custo Fixo
              </button>
              <button
                type="button"
                onClick={() => handleSelectCostType('variavel')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  costType === 'variavel'
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                Custo Variável
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="cost-description"
              className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              Descrição
            </label>
            <input
              id="cost-description"
              type="text"
              autoFocus
              placeholder={
                costType === 'fixo'
                  ? 'ex: Água, Luz, Aluguel, Internet'
                  : 'ex: Supermercado, Combustível, Farmácia'
              }
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError(null);
              }}
              className="w-full h-11 px-3.5 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cost-category"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
              >
                Categoria
              </label>
              <select
                id="cost-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full h-11 px-3 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cost-amount"
                className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
              >
                Valor (R$)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-slate-400 font-mono pointer-events-none">
                  R$
                </span>
                <input
                  id="cost-amount"
                  type="text"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={amountDisplay}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  className="w-full h-11 pl-10 pr-3.5 text-sm font-mono tabular-nums text-right bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="cost-due-date"
              className="block text-sm font-medium text-[#0F172A] dark:text-slate-200 mb-1.5"
            >
              {costType === 'variavel' ? 'Data do gasto / vencimento' : 'Data de vencimento'}
            </label>
            <input
              id="cost-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                setError(null);
              }}
              className="w-full h-11 px-3 text-sm font-mono tabular-nums bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              required
            />
          </div>

          {/* Recurring Payment Activation Block */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5 min-w-0">
                <Repeat className="w-4 h-4 text-[#15803D] dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <span className="block text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    Pagamento recorrente
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isRecurring
                      ? 'Conta configurada para se repetir automaticamente'
                      : 'Ative para deixar esta conta recorrente'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isRecurring}
                aria-label="Ativar pagamento recorrente"
                onClick={handleToggleRecurring}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 ${
                  isRecurring
                    ? 'bg-[#15803D] border-[#15803D]'
                    : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-150 ${
                    isRecurring ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {isRecurring && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
                <div>
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Frequência
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg">
                    {FREQUENCIES.map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => setFrequency(freq)}
                        className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          frequency === freq
                            ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A]'
                            : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                        }`}
                      >
                        {getFrequencyLabel(freq)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoRenew}
                    onChange={(e) => setAutoRenew(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Gerar próximo vencimento automaticamente ao marcar como pago
                  </span>
                </label>

                {!initialData && (
                  <div>
                    <label
                      htmlFor="repeat-count"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Projeção inicial na agenda
                    </label>
                    <select
                      id="repeat-count"
                      value={repeatCount}
                      onChange={(e) => setRepeatCount(Number(e.target.value))}
                      className="w-full h-10 px-3 text-xs bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D]"
                    >
                      <option value={1}>Apenas este lançamento (renova ao pagar)</option>
                      <option value={3}>Gerar próximos 3 ciclos</option>
                      <option value={6}>Gerar próximos 6 ciclos</option>
                      <option value={12}>Gerar próximos 12 ciclos</option>
                    </select>
                    {lastProjectedDate && (
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {repeatCount} lançamentos ({getFrequencyLabel(frequency).toLowerCase()}) até{' '}
                        {formatDateBR(lastProjectedDate)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {!initialData && (
            <label className="flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={markAsPaidOnCreate}
                onChange={(e) => setMarkAsPaidOnCreate(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-[#15803D]"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Marcar como já pago agora
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 text-sm font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-5 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Salvando...' : initialData ? 'Salvar alterações' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
