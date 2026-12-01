import type { DueStatus, FixedCost, RecurrenceFrequency, CostType } from '../types/finance';

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatCurrencyBRL(value: number): string {
  return BRL_FORMATTER.format(Number.isFinite(value) ? value : 0);
}

export function formatCentsToInput(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  return (safe / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseCurrencyInputToNumber(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10) / 100;
}

export function numberToInputDisplay(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return formatCentsToInput(Math.round(value * 100));
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return {
    year: y || new Date().getFullYear(),
    month: m || 1,
    day: d || 1,
  };
}

function toUTCStamp(iso: string): number {
  const { year, month, day } = parseISODateParts(iso);
  return Date.UTC(year, month - 1, day);
}

export function diffDaysFromToday(iso: string, todayISO = getTodayISO()): number {
  const msPerDay = 86_400_000;
  return Math.round((toUTCStamp(iso) - toUTCStamp(todayISO)) / msPerDay);
}

export function addDaysISO(iso: string, days: number): string {
  const { year, month, day } = parseISODateParts(iso);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextMonthDate(iso: string): string {
  const { year, month, day } = parseISODateParts(iso);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonthOneBased = month === 12 ? 1 : month + 1;
  const lastDayOfNextMonth = new Date(Date.UTC(nextYear, nextMonthOneBased, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfNextMonth);
  return `${nextYear}-${String(nextMonthOneBased).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function getNextYearDate(iso: string): string {
  const { year, month, day } = parseISODateParts(iso);
  const nextYear = year + 1;
  const lastDay = new Date(Date.UTC(nextYear, month, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return `${nextYear}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function getNextCycleDate(
  iso: string,
  frequency: RecurrenceFrequency = 'mensal'
): string {
  switch (frequency) {
    case 'semanal':
      return addDaysISO(iso, 7);
    case 'quinzenal':
      return addDaysISO(iso, 15);
    case 'anual':
      return getNextYearDate(iso);
    case 'mensal':
    default:
      return getNextMonthDate(iso);
  }
}

export function getFrequencyLabel(frequency: RecurrenceFrequency = 'mensal'): string {
  switch (frequency) {
    case 'semanal':
      return 'Semanal';
    case 'quinzenal':
      return 'Quinzenal';
    case 'anual':
      return 'Anual';
    case 'mensal':
    default:
      return 'Mensal';
  }
}

export function isCostRecurring(cost: Pick<FixedCost, 'recurrence' | 'is_recurring'>): boolean {
  if (typeof cost.is_recurring === 'boolean') return cost.is_recurring;
  return cost.recurrence === 'mensal';
}

export function getCostType(cost: Pick<FixedCost, 'cost_type'>): CostType {
  return cost.cost_type === 'variavel' ? 'variavel' : 'fixo';
}

export function formatDateBR(iso: string): string {
  const { year, month, day } = parseISODateParts(iso);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatMonthYearLabel(year: number, monthOneBased: number): string {
  return `${MONTH_NAMES[monthOneBased - 1] ?? ''} ${year}`;
}

export function getDueStatusInfo(
  cost: Pick<FixedCost, 'due_date' | 'is_paid'>,
  todayISO = getTodayISO()
): { status: DueStatus; label: string; diffDays: number } {
  const diffDays = diffDaysFromToday(cost.due_date, todayISO);

  if (cost.is_paid) {
    return { status: 'paid', label: 'Pago', diffDays };
  }

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      status: 'overdue',
      label: abs === 1 ? 'Venceu ontem' : `Venceu há ${abs} dias`,
      diffDays,
    };
  }

  if (diffDays === 0) {
    return { status: 'due_soon', label: 'Vence hoje', diffDays };
  }

  if (diffDays === 1) {
    return { status: 'due_soon', label: 'Vence amanhã', diffDays };
  }

  if (diffDays <= 15) {
    return { status: 'due_soon', label: `Vence em ${diffDays} dias`, diffDays };
  }

  return { status: 'upcoming', label: `Vence em ${diffDays} dias`, diffDays };
}

export function sortFixedCostsByUrgency(costs: FixedCost[], todayISO = getTodayISO()): FixedCost[] {
  return [...costs].sort((a, b) => {
    const rank = (item: FixedCost): number => {
      if (item.is_paid) return 2;
      if (item.due_date < todayISO) return 0;
      return 1;
    };

    const rA = rank(a);
    const rB = rank(b);
    if (rA !== rB) return rA - rB;

    if (rA === 2) {
      return b.due_date.localeCompare(a.due_date);
    }

    const cmp = a.due_date.localeCompare(b.due_date);
    if (cmp !== 0) return cmp;
    return a.description.localeCompare(b.description, 'pt-BR');
  });
}
