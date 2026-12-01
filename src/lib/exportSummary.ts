import type { FixedCost, TypeFilter } from '../types/finance';
import {
  formatCurrencyBRL,
  formatDateBR,
  getCostType,
  getDueStatusInfo,
} from './dateAndFormat';

export interface ExportSummaryOptions {
  periodLabel: string;
  typeFilter: TypeFilter;
  costs: FixedCost[];
  todayISO: string;
  baseSalary: number;
  mealAllowance: number;
  thirteenthAmount: number;
  extraAmount: number;
  extraNote: string;
  includeIncome: boolean;
  includePaid: boolean;
}

function getShortStatusLabel(cost: FixedCost, todayISO: string): string {
  if (cost.is_paid) return 'Pago';
  const info = getDueStatusInfo(cost, todayISO);
  if (info.status === 'overdue') return 'Vencido';
  if (info.diffDays === 0) return 'Vence hoje';
  if (info.diffDays === 1) return 'Vence amanhã';
  return 'Pendente';
}

export function getFilteredExportCosts(
  costs: FixedCost[],
  includePaid: boolean
): FixedCost[] {
  return includePaid ? costs : costs.filter((c) => !c.is_paid);
}

export function buildMinimalistTextSummary(options: ExportSummaryOptions): string {
  const {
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
  } = options;

  const visibleCosts = getFilteredExportCosts(costs, includePaid);
  const totalAll = costs.reduce((acc, c) => acc + c.amount, 0);
  const paidTotal = costs.filter((c) => c.is_paid).reduce((acc, c) => acc + c.amount, 0);
  const remainingTotal = Math.max(0, totalAll - paidTotal);
  const fixedTotal = costs
    .filter((c) => getCostType(c) === 'fixo')
    .reduce((acc, c) => acc + c.amount, 0);
  const variableTotal = costs
    .filter((c) => getCostType(c) === 'variavel')
    .reduce((acc, c) => acc + c.amount, 0);
  const foodTotal = costs
    .filter((c) => c.category === 'Alimentação')
    .reduce((acc, c) => acc + c.amount, 0);

  const normalIncome = baseSalary + thirteenthAmount + extraAmount;
  const totalIncome = normalIncome + mealAllowance;
  const mealRemaining = mealAllowance > 0 ? Math.max(0, mealAllowance - foodTotal) : 0;
  const foodOverflow = mealAllowance > 0 ? Math.max(0, foodTotal - mealAllowance) : foodTotal;
  const normalFreeBalance = normalIncome - ((totalAll - foodTotal) + foodOverflow);

  const lines: string[] = [];
  const filterSuffix =
    typeFilter === 'fixo' ? ' (Fixos)' : typeFilter === 'variavel' ? ' (Variáveis)' : '';

  lines.push(`Account Fixed · ${periodLabel}${filterSuffix}`);
  lines.push('');

  if (includeIncome && totalIncome > 0) {
    lines.push(`Renda considerada: ${formatCurrencyBRL(totalIncome)}`);
    const parts: string[] = [];
    if (baseSalary > 0) parts.push(`Salário ${formatCurrencyBRL(baseSalary)}`);
    if (mealAllowance > 0) parts.push(`VR/VA ${formatCurrencyBRL(mealAllowance)}`);
    if (thirteenthAmount > 0) parts.push(`13º ${formatCurrencyBRL(thirteenthAmount)}`);
    if (extraAmount > 0) {
      parts.push(
        extraNote.trim()
          ? `Extra ${formatCurrencyBRL(extraAmount)} (${extraNote.trim()})`
          : `Extra ${formatCurrencyBRL(extraAmount)}`
      );
    }
    if (parts.length > 1 || (parts.length === 1 && baseSalary === 0)) {
      lines.push(`  (${parts.join(' + ')})`);
    }
    const pct = ((totalAll / totalIncome) * 100).toFixed(1).replace('.', ',');
    const freeBalance = totalIncome - totalAll;
    lines.push(
      `Comprometimento: ${pct}% · ${
        freeBalance < 0 ? 'Déficit' : 'Saldo livre'
      }: ${formatCurrencyBRL(freeBalance)}`
    );
    if (mealAllowance > 0) {
      const mealStatus =
        mealRemaining > 0
          ? `Saldo VR/VA: ${formatCurrencyBRL(mealRemaining)}`
          : `Excedente na renda: ${formatCurrencyBRL(foodOverflow)}`;
      lines.push(
        `  VR/VA (Alimentação ${formatCurrencyBRL(foodTotal)}): ${mealStatus}${
          normalIncome > 0 ? ` · Renda normal livre: ${formatCurrencyBRL(normalFreeBalance)}` : ''
        }`
      );
    }
    lines.push('');
  }

  lines.push(`Total de gastos: ${formatCurrencyBRL(totalAll)}`);
  if (typeFilter === 'todos' && (fixedTotal > 0 || variableTotal > 0)) {
    lines.push(
      `  Fixos ${formatCurrencyBRL(fixedTotal)} · Variáveis ${formatCurrencyBRL(variableTotal)}`
    );
  }
  lines.push(
    `Pago: ${formatCurrencyBRL(paidTotal)} · Restante: ${formatCurrencyBRL(remainingTotal)}`
  );

  lines.push('');
  if (visibleCosts.length === 0) {
    lines.push('Nenhuma conta listada para este filtro.');
  } else {
    lines.push(`Lançamentos (${visibleCosts.length}):`);
    for (const item of visibleCosts) {
      const dateShort = formatDateBR(item.due_date).slice(0, 5);
      const status = getShortStatusLabel(item, todayISO);
      lines.push(
        `• ${item.description} — ${formatCurrencyBRL(item.amount)} (${dateShort} · ${status})`
      );
    }
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function buildMinimalistCsv(options: ExportSummaryOptions): string {
  const {
    periodLabel,
    costs,
    todayISO,
    baseSalary,
    mealAllowance,
    thirteenthAmount,
    extraAmount,
    extraNote,
    includeIncome,
    includePaid,
  } = options;

  const visibleCosts = getFilteredExportCosts(costs, includePaid);
  const rows: string[] = [];

  rows.push(`"Account Fixed";${escapeCsvCell(periodLabel)}`);
  if (includeIncome && baseSalary + mealAllowance + thirteenthAmount + extraAmount > 0) {
    const totalIncome = baseSalary + mealAllowance + thirteenthAmount + extraAmount;
    rows.push(`"Renda Total";"${totalIncome.toFixed(2).replace('.', ',')}"`);
    if (baseSalary > 0) {
      rows.push(`"Salário Base";"${baseSalary.toFixed(2).replace('.', ',')}"`);
    }
    if (mealAllowance > 0) {
      rows.push(`"Vale Refeição/Alimentação";"${mealAllowance.toFixed(2).replace('.', ',')}"`);
    }
    if (thirteenthAmount > 0) {
      rows.push(`"13º Salário";"${thirteenthAmount.toFixed(2).replace('.', ',')}"`);
    }
    if (extraAmount > 0) {
      rows.push(
        `${escapeCsvCell(extraNote.trim() ? `Renda Extra (${extraNote.trim()})` : 'Renda Extra')};"${extraAmount
          .toFixed(2)
          .replace('.', ',')}"`
      );
    }
  }
  rows.push('');
  rows.push('"Descrição";"Categoria";"Tipo";"Vencimento";"Situação";"Valor (BRL)"');

  for (const item of visibleCosts) {
    const tipo = getCostType(item) === 'variavel' ? 'Variável' : 'Fixo';
    const status = getShortStatusLabel(item, todayISO);
    const val = item.amount.toFixed(2).replace('.', ',');
    rows.push(
      [
        escapeCsvCell(item.description),
        escapeCsvCell(item.category),
        escapeCsvCell(tipo),
        escapeCsvCell(formatDateBR(item.due_date)),
        escapeCsvCell(status),
        escapeCsvCell(val),
      ].join(';')
    );
  }

  const totalVisible = visibleCosts.reduce((acc, c) => acc + c.amount, 0);
  rows.push('');
  rows.push(`"Total listado";"";"";"";"";"${totalVisible.toFixed(2).replace('.', ',')}"`);

  return `\uFEFF${rows.join('\n')}`;
}
