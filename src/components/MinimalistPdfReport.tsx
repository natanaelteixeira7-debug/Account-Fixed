import { useMemo } from 'react';
import { Wallet } from 'lucide-react';
import type { Category, FixedCost, TypeFilter } from '../types/finance';
import {
  formatCurrencyBRL,
  formatDateBR,
  getCostType,
  getDueStatusInfo,
} from '../lib/dateAndFormat';

interface MinimalistPdfReportProps {
  periodLabel: string;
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
  includeIncome: boolean;
  includePaid: boolean;
}

const ALL_CATEGORIES: Category[] = [
  'Moradia',
  'Consumo',
  'Assinaturas',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Lazer',
  'Outros',
];

const CATEGORY_COLORS: Record<Category, string> = {
  Moradia: '#0F172A',
  Consumo: '#15803D',
  Assinaturas: '#475569',
  Alimentação: '#10B981',
  Transporte: '#64748B',
  Saúde: '#D97706',
  Lazer: '#94A3B8',
  Outros: '#CBD5E1',
};

const SHORT_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

function SvgDonut({
  segments,
  total,
  centerLabel,
  centerSublabel,
}: {
  segments: DonutSegment[];
  total: number;
  centerLabel: string;
  centerSublabel: string;
}) {
  const size = 76;
  const cx = size / 2;
  const cy = size / 2;
  const r = 27;
  const circumference = 2 * Math.PI * r;

  let offset = 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#E2E8F0"
        strokeWidth="9"
      />
      {total > 0 && (
        <g transform={`rotate(-90 ${cx} ${cy})`}>
          {segments.map((seg) => {
            if (seg.value <= 0) return null;
            const segLen = (seg.value / total) * circumference;
            const dashOffset = -offset;
            offset += segLen;
            return (
              <circle
                key={seg.label}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="9"
                strokeDasharray={`${segLen} ${circumference}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </g>
      )}
      <text
        x={cx}
        y={cy - 1}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#0F172A"
        fontSize="11"
        fontWeight="700"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {centerLabel}
      </text>
      <text
        x={cx}
        y={cy + 10}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#64748B"
        fontSize="7"
        fontWeight="500"
      >
        {centerSublabel}
      </text>
    </svg>
  );
}

function formatCompactYAxis(value: number): string {
  if (value <= 0) return 'R$ 0';
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
}

export function MinimalistPdfReport({
  periodLabel,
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
  includeIncome,
  includePaid,
}: MinimalistPdfReportProps) {
  const visibleCosts = useMemo(
    () => (includePaid ? costs : costs.filter((c) => !c.is_paid)),
    [costs, includePaid]
  );

  const metrics = useMemo(() => {
    let totalAll = 0;
    let paidTotal = 0;
    let overdueTotal = 0;
    let upcomingTotal = 0;
    let fixedTotal = 0;
    let variableTotal = 0;

    const categoryTotals: Record<Category, number> = {
      Moradia: 0,
      Consumo: 0,
      Assinaturas: 0,
      Alimentação: 0,
      Transporte: 0,
      Saúde: 0,
      Lazer: 0,
      Outros: 0,
    };

    for (const item of costs) {
      totalAll += item.amount;
      categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + item.amount;

      if (getCostType(item) === 'variavel') {
        variableTotal += item.amount;
      } else {
        fixedTotal += item.amount;
      }

      if (item.is_paid) {
        paidTotal += item.amount;
      } else {
        const info = getDueStatusInfo(item, todayISO);
        if (info.status === 'overdue') {
          overdueTotal += item.amount;
        } else {
          upcomingTotal += item.amount;
        }
      }
    }

    const categories = ALL_CATEGORIES.map((cat) => ({
      category: cat,
      amount: categoryTotals[cat],
      percent: totalAll > 0 ? Math.round((categoryTotals[cat] / totalAll) * 100) : 0,
      color: CATEGORY_COLORS[cat],
    }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const remainingTotal = Math.max(0, totalAll - paidTotal);
    const paidPct = totalAll > 0 ? Math.round((paidTotal / totalAll) * 100) : 0;
    const fixedPct = totalAll > 0 ? Math.round((fixedTotal / totalAll) * 100) : 0;

    return {
      totalAll,
      paidTotal,
      overdueTotal,
      upcomingTotal,
      remainingTotal,
      paidPct,
      fixedTotal,
      variableTotal,
      fixedPct,
      foodTotal: categoryTotals['Alimentação'],
      categories,
    };
  }, [costs, todayISO]);

  const sixMonthSeries = useMemo(() => {
    const scopedAll =
      typeFilter === 'todos'
        ? allCosts
        : allCosts.filter((c) => getCostType(c) === typeFilter);

    const months: Array<{
      key: string;
      label: string;
      fixed: number;
      variable: number;
      total: number;
      isSelected: boolean;
    }> = [];

    const selectedPrefix = `${referenceYear}-${String(referenceMonth).padStart(2, '0')}`;

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(Date.UTC(referenceYear, referenceMonth - 1 - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const prefix = `${y}-${String(m).padStart(2, '0')}`;
      const shortYear = String(y).slice(-2);

      let fixed = 0;
      let variable = 0;
      for (const cost of scopedAll) {
        if (cost.due_date.startsWith(prefix)) {
          if (getCostType(cost) === 'variavel') {
            variable += cost.amount;
          } else {
            fixed += cost.amount;
          }
        }
      }

      months.push({
        key: prefix,
        label: `${SHORT_MONTHS[m - 1]}/${shortYear}`,
        fixed,
        variable,
        total: fixed + variable,
        isSelected: prefix === selectedPrefix,
      });
    }

    return months;
  }, [allCosts, typeFilter, referenceYear, referenceMonth]);

  const normalIncome = baseSalary + thirteenthAmount + extraAmount;
  const totalIncome = normalIncome + mealAllowance;
  const mealRemaining = mealAllowance > 0 ? Math.max(0, mealAllowance - metrics.foodTotal) : 0;
  const foodOverflow = mealAllowance > 0 ? Math.max(0, metrics.foodTotal - mealAllowance) : metrics.foodTotal;
  const maxMonthTotal = Math.max(1, ...sixMonthSeries.map((m) => m.total));
  const hasSixMonthData = sixMonthSeries.some((m) => m.total > 0);
  const maxCategoryAmount = Math.max(1, ...(metrics.categories.map((c) => c.amount)));
  const totalVisibleAmount = visibleCosts.reduce((acc, c) => acc + c.amount, 0);

  const filterBadge =
    typeFilter === 'fixo'
      ? ' · Apenas Fixos'
      : typeFilter === 'variavel'
      ? ' · Apenas Variáveis'
      : '';

  // SVG layout dimensions for 6-month chart
  const chartW = 520;
  const chartH = 140;
  const padLeft = 50;
  const padRight = 12;
  const padTop = 18;
  const padBottom = 22;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const slotW = plotW / sixMonthSeries.length;
  const barW = Math.min(34, slotW * 0.48);

  return (
    <div className="bg-white text-[#0F172A] space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[#0F172A] leading-tight">
              Account Fixed
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Resumo financeiro · {periodLabel}
              {filterBadge}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Emissão</p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {formatDateBR(todayISO)}
          </p>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div
        className={`grid gap-3 break-inside-avoid ${
          includeIncome && totalIncome > 0 ? 'grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {includeIncome && totalIncome > 0 && (() => {
          const committedPct = (metrics.totalAll / totalIncome) * 100;
          const freeBalance = totalIncome - metrics.totalAll;
          const barWidth = Math.min(100, Math.max(0, committedPct));
          const barColor =
            committedPct > 90 ? '#DC2626' : committedPct > 70 ? '#D97706' : '#16A34A';

          return (
            <div className="border border-slate-200 rounded-xl p-3.5 bg-[#F8FAFC]">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-medium text-slate-500">
                  Renda considerada
                </span>
                <span className="text-sm font-mono font-semibold tabular-nums text-[#0F172A]">
                  {formatCurrencyBRL(totalIncome)}
                </span>
              </div>

              {(mealAllowance > 0 || thirteenthAmount > 0 || extraAmount > 0) && (
                <p className="text-[10px] text-slate-500 mb-2 tabular-nums">
                  {baseSalary > 0 ? `Base ${formatCurrencyBRL(baseSalary)}` : 'Sem base'}
                  {mealAllowance > 0 && ` + VR/VA ${formatCurrencyBRL(mealAllowance)}`}
                  {thirteenthAmount > 0 && ` + 13º ${formatCurrencyBRL(thirteenthAmount)}`}
                  {extraAmount > 0 &&
                    ` + Extra ${formatCurrencyBRL(extraAmount)}${
                      extraNote.trim() ? ` (${extraNote.trim()})` : ''
                    }`}
                </p>
              )}

              <svg width="100%" height="7" viewBox="0 0 200 7" preserveAspectRatio="none" className="rounded-full overflow-hidden mb-2">
                <rect x="0" y="0" width="200" height="7" rx="3.5" fill="#E2E8F0" />
                <rect
                  x="0"
                  y="0"
                  width={(barWidth / 100) * 200}
                  height="7"
                  rx="3.5"
                  fill={barColor}
                />
              </svg>

              <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                <span className="font-semibold" style={{ color: barColor }}>
                  {committedPct.toFixed(1).replace('.', ',')}% comprometido
                </span>
                <span className="font-mono font-medium text-[#0F172A]">
                  {freeBalance < 0 ? 'Déficit: ' : 'Saldo livre: '}
                  {formatCurrencyBRL(freeBalance)}
                </span>
              </div>

              {mealAllowance > 0 && (
                <p className="text-[10px] text-slate-500 mt-1.5 pt-1.5 border-t border-slate-200 tabular-nums">
                  VR/VA {formatCurrencyBRL(mealAllowance)} − Alimentação {formatCurrencyBRL(metrics.foodTotal)} ={' '}
                  <span className={mealRemaining > 0 ? 'font-medium text-[#15803D]' : 'font-medium text-[#D97706]'}>
                    {mealRemaining > 0
                      ? `Saldo VR/VA ${formatCurrencyBRL(mealRemaining)}`
                      : `Excedente na renda ${formatCurrencyBRL(foodOverflow)}`}
                  </span>
                </p>
              )}
            </div>
          );
        })()}

        <div className="border border-slate-200 rounded-xl p-3.5 bg-[#F8FAFC]">
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-medium text-slate-500">
              Total de gastos no período
            </span>
            <span className="text-sm font-mono font-semibold tabular-nums text-[#0F172A]">
              {formatCurrencyBRL(metrics.totalAll)}
            </span>
          </div>

          <p className="text-[10px] text-slate-500 mb-2 tabular-nums">
            {costs.length} {costs.length === 1 ? 'lançamento' : 'lançamentos'} ·{' '}
            {metrics.paidPct}% quitado
          </p>

          <svg width="100%" height="7" viewBox="0 0 200 7" preserveAspectRatio="none" className="rounded-full overflow-hidden mb-2">
            <rect x="0" y="0" width="200" height="7" rx="3.5" fill="#E2E8F0" />
            <rect
              x="0"
              y="0"
              width={(metrics.paidPct / 100) * 200}
              height="7"
              rx="3.5"
              fill="#16A34A"
            />
          </svg>

          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums font-mono">
            <span className="text-[#15803D] font-medium">
              Pago: {formatCurrencyBRL(metrics.paidTotal)}
            </span>
            <span className="text-slate-600">
              Restante: {formatCurrencyBRL(metrics.remainingTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Charts Row: Category Horizontal Bars + Dual Donuts */}
      {costs.length > 0 && (
        <div className="grid grid-cols-12 gap-3 break-inside-avoid">
          {/* Category Breakdown Bar Chart */}
          <div className="col-span-7 border border-slate-200 rounded-xl p-3.5 bg-white">
            <p className="text-xs font-semibold text-[#0F172A] mb-0.5">
              Gastos por categoria
            </p>
            <p className="text-[10px] text-slate-500 mb-3">
              Distribuição proporcional no período
            </p>

            <div className="space-y-2">
              {metrics.categories.map((cat) => {
                const barPct = Math.max(3, (cat.amount / maxCategoryAmount) * 100);
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-medium text-[#0F172A] truncate">
                          {cat.category}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {formatCurrencyBRL(cat.amount)}{' '}
                        <span className="text-slate-400">({cat.percent}%)</span>
                      </span>
                    </div>
                    <svg
                      width="100%"
                      height="6"
                      viewBox="0 0 240 6"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect x="0" y="0" width="240" height="6" rx="3" fill="#F1F5F9" />
                      <rect
                        x="0"
                        y="0"
                        width={(barPct / 100) * 240}
                        height="6"
                        rx="3"
                        fill={cat.color}
                      />
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dual Donut Charts (Fixo x Variável & Situação) */}
          <div className="col-span-5 flex flex-col gap-3">
            {/* Donut 1: Fixos x Variáveis */}
            <div className="border border-slate-200 rounded-xl p-3 bg-white flex items-center gap-3 flex-1">
              <SvgDonut
                segments={[
                  { label: 'Fixos', value: metrics.fixedTotal, color: '#0F172A' },
                  { label: 'Variáveis', value: metrics.variableTotal, color: '#15803D' },
                ]}
                total={metrics.totalAll}
                centerLabel={`${metrics.fixedPct}%`}
                centerSublabel="fixos"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] font-semibold text-[#0F172A]">
                  Fixos × Variáveis
                </p>
                <div className="space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2 h-2 rounded-[2px] bg-[#0F172A]" />
                      Fixos
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrencyBRL(metrics.fixedTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2 h-2 rounded-[2px] bg-[#15803D]" />
                      Variáveis
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrencyBRL(metrics.variableTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Donut 2: Situação (Pago / A vencer / Vencido) */}
            <div className="border border-slate-200 rounded-xl p-3 bg-white flex items-center gap-3 flex-1">
              <SvgDonut
                segments={[
                  { label: 'Pago', value: metrics.paidTotal, color: '#16A34A' },
                  { label: 'A vencer', value: metrics.upcomingTotal, color: '#D97706' },
                  { label: 'Vencido', value: metrics.overdueTotal, color: '#DC2626' },
                ]}
                total={metrics.totalAll}
                centerLabel={`${metrics.paidPct}%`}
                centerSublabel="pago"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] font-semibold text-[#0F172A]">
                  Situação de pagamento
                </p>
                <div className="space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2 h-2 rounded-[2px] bg-[#16A34A]" />
                      Pago
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrencyBRL(metrics.paidTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2 h-2 rounded-[2px] bg-[#D97706]" />
                      A vencer
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrencyBRL(metrics.upcomingTotal)}
                    </span>
                  </div>
                  {metrics.overdueTotal > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[#DC2626]">
                        <span className="w-2 h-2 rounded-[2px] bg-[#DC2626]" />
                        Vencido
                      </span>
                      <span className="font-mono tabular-nums font-medium text-[#DC2626]">
                        {formatCurrencyBRL(metrics.overdueTotal)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6-Month Comparative Stacked Bar Chart */}
      {hasSixMonthData && (
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white break-inside-avoid">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">
                Comparativo dos últimos 6 meses
              </p>
              <p className="text-[10px] text-slate-500">
                Evolução mensal de custos fixos e variáveis
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-[2px] bg-[#0F172A]" />
                Fixos
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-[2px] bg-[#15803D]" />
                Variáveis
              </span>
            </div>
          </div>

          <svg
            width="100%"
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="overflow-visible"
            role="img"
            aria-label="Gráfico de barras comparando os últimos 6 meses"
          >
            {/* Horizontal dashed grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + plotH * (1 - ratio);
              const val = maxMonthTotal * ratio;
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartW - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 6}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="central"
                    fill="#64748B"
                    fontSize="9"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {formatCompactYAxis(val)}
                  </text>
                </g>
              );
            })}

            {/* Stacked bars */}
            {sixMonthSeries.map((m, idx) => {
              const cx = padLeft + slotW * idx + slotW / 2;
              const x = cx - barW / 2;
              const baseLine = padTop + plotH;

              const totalH = (m.total / maxMonthTotal) * plotH;
              const fixedH = (m.fixed / maxMonthTotal) * plotH;
              const varH = Math.max(0, totalH - fixedH);

              const fixedY = baseLine - fixedH;
              const varY = fixedY - varH;

              return (
                <g key={m.key}>
                  {m.isSelected && (
                    <rect
                      x={x - 5}
                      y={padTop - 2}
                      width={barW + 10}
                      height={plotH + 4}
                      rx="6"
                      fill="#F1F5F9"
                    />
                  )}
                  {m.fixed > 0 && (
                    <rect
                      x={x}
                      y={fixedY}
                      width={barW}
                      height={fixedH}
                      rx={m.variable > 0 ? 0 : 3}
                      fill="#0F172A"
                    />
                  )}
                  {m.variable > 0 && (
                    <rect
                      x={x}
                      y={varY}
                      width={barW}
                      height={varH}
                      rx="3"
                      fill="#15803D"
                    />
                  )}
                  {m.total > 0 && (
                    <text
                      x={cx}
                      y={Math.max(9, baseLine - totalH - 5)}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="8.5"
                      fontWeight={m.isSelected ? '700' : '500'}
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {formatCompactYAxis(m.total)}
                    </text>
                  )}
                  <text
                    x={cx}
                    y={chartH - 6}
                    textAnchor="middle"
                    fill={m.isSelected ? '#0F172A' : '#64748B'}
                    fontSize="9.5"
                    fontWeight={m.isSelected ? '700' : '500'}
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Itemized Table */}
      <div>
        <div className="flex items-baseline justify-between mb-2">
          <p className="text-xs font-semibold text-[#0F172A]">
            Detalhamento dos lançamentos ({visibleCosts.length})
          </p>
          {!includePaid && (
            <span className="text-[10px] text-slate-500">
              Exibindo apenas contas pendentes/vencidas
            </span>
          )}
        </div>

        <table className="w-full text-left border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-slate-300 text-slate-500">
              <th className="py-1.5 font-medium">Descrição</th>
              <th className="py-1.5 font-medium">Categoria</th>
              <th className="py-1.5 font-medium">Tipo</th>
              <th className="py-1.5 font-medium">Vencimento</th>
              <th className="py-1.5 font-medium">Situação</th>
              <th className="py-1.5 font-medium text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visibleCosts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-400">
                  Nenhuma conta listada para este filtro.
                </td>
              </tr>
            ) : (
              visibleCosts.map((item) => {
                const info = getDueStatusInfo(item, todayISO);
                const status = item.is_paid
                  ? 'Pago'
                  : info.status === 'overdue'
                  ? 'Vencido'
                  : 'Pendente';
                const statusColor = item.is_paid
                  ? '#15803D'
                  : info.status === 'overdue'
                  ? '#DC2626'
                  : '#D97706';

                return (
                  <tr key={item.id} className="break-inside-avoid">
                    <td className="py-1.5 pr-3 font-medium text-[#0F172A]">
                      {item.description}
                    </td>
                    <td className="py-1.5 pr-3 text-slate-600">{item.category}</td>
                    <td className="py-1.5 pr-3 text-slate-600">
                      {getCostType(item) === 'variavel' ? 'Variável' : 'Fixo'}
                    </td>
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-slate-600">
                      {formatDateBR(item.due_date)}
                    </td>
                    <td className="py-1.5 pr-3 font-medium" style={{ color: statusColor }}>
                      {status}
                    </td>
                    <td className="py-1.5 font-mono tabular-nums text-right font-semibold text-[#0F172A]">
                      {formatCurrencyBRL(item.amount)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {visibleCosts.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-slate-300 font-semibold text-[#0F172A]">
                <td colSpan={5} className="py-2 text-right pr-3 text-[11px]">
                  Total listado
                </td>
                <td className="py-2 font-mono tabular-nums text-right text-xs">
                  {formatCurrencyBRL(totalVisibleAmount)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
