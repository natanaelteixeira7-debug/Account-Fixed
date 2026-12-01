import type { FixedCost, RecurrenceFrequency } from '../types/finance';

export type DuplicateMatchReason =
  | 'same_name_and_details'
  | 'same_name'
  | 'same_amount_and_due_date';

export type DuplicateSource = 'recorrencia' | 'novo_lancamento';

export interface SkippedDuplicateItem {
  attemptedDescription: string;
  attemptedAmount: number;
  attemptedDueDate: string;
  existingCost: FixedCost;
  reason: DuplicateMatchReason;
}

export interface DuplicateCandidate {
  description: string;
  amount: number;
  due_date: string;
  is_recurring?: boolean;
  frequency?: RecurrenceFrequency;
}

export function normalizeCostDescription(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function findDuplicateCost(
  costs: FixedCost[],
  candidate: DuplicateCandidate,
  excludeId?: string
): { existing: FixedCost; reason: DuplicateMatchReason } | null {
  const targetMonthPrefix = candidate.due_date.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(targetMonthPrefix)) return null;

  const normalizedCandidateName = normalizeCostDescription(candidate.description);
  const candidateAmount = Math.round(Number(candidate.amount) * 100) / 100;
  const isSubMonthly =
    Boolean(candidate.is_recurring) &&
    (candidate.frequency === 'semanal' || candidate.frequency === 'quinzenal');

  let nameOnlyMatch: FixedCost | null = null;
  let amountDateOnlyMatch: FixedCost | null = null;

  for (const item of costs) {
    if (excludeId && item.id === excludeId) continue;
    if (item.due_date.slice(0, 7) !== targetMonthPrefix) continue;

    // Weekly/biweekly cycles naturally occur multiple times in the same month on different dates.
    if (isSubMonthly && item.due_date !== candidate.due_date) continue;

    const sameName =
      normalizedCandidateName.length > 0 &&
      normalizeCostDescription(item.description) === normalizedCandidateName;

    const itemAmount = Math.round(Number(item.amount) * 100) / 100;
    const sameAmountAndDate =
      Math.abs(itemAmount - candidateAmount) < 0.01 && item.due_date === candidate.due_date;

    if (sameName && sameAmountAndDate) {
      return { existing: item, reason: 'same_name_and_details' };
    }
    if (sameName && !nameOnlyMatch) {
      nameOnlyMatch = item;
    }
    if (sameAmountAndDate && !amountDateOnlyMatch) {
      amountDateOnlyMatch = item;
    }
  }

  if (nameOnlyMatch) {
    return { existing: nameOnlyMatch, reason: 'same_name' };
  }
  if (amountDateOnlyMatch) {
    return { existing: amountDateOnlyMatch, reason: 'same_amount_and_due_date' };
  }

  return null;
}

export function getDuplicateReasonLabel(reason: DuplicateMatchReason): string {
  switch (reason) {
    case 'same_name_and_details':
      return 'Mesmo nome, valor e vencimento';
    case 'same_name':
      return 'Mesmo nome no mês';
    case 'same_amount_and_due_date':
      return 'Mesmo valor e vencimento';
  }
}
