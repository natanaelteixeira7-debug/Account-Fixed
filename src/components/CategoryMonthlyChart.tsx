import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { Category, FixedCost } from '../types/finance';
import type { Theme } from '../lib/theme';
import { formatCurrencyBRL, getCostType } from '../lib/dateAndFormat';

interface CategoryMonthlyChartProps {
  costs: FixedCost[];
  selectedYear: number;
  selectedMonth: number;
  theme: Theme;
}

type ChartMode = 'mensal' | 'categoria' | 'tipo';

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

function getCategoryColors(theme: Theme): Record<Category, string> {
  if (theme === 'dark') {
    return {
      Moradia: '#E2E8F0',
      Consumo: '#22C55E',
      Assinaturas: '#94A3B8',
      Alimentação: '#10B981',
      Transporte: '#64748B',
      Saúde: '#F59E0B',
      Lazer: '#475569',
      Outros: '#334155',
    };
  }
  return {
    Moradia: '#0F172A',
    Consumo: '#15803D',
    Assinaturas: '#475569',
    Alimentação: '#10B981',
    Transporte: '#64748B',
    Saúde: '#D97706',
    Lazer: '#94A3B8',
    Outros: '#CBD5E1',
  };
}

function formatYAxisBRL(value: number): string {
  if (value === 0) return 'R$ 0';
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${value}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  mode: ChartMode;
}

function ChartTooltip({ active, payload, label, mode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  if (mode === 'categoria') {
    const item = payload[0];
    return (
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs">
        <p className="font-semibold text-[#0F172A] dark:text-slate-100 mb-1">{label}</p>
        <p className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {formatCurrencyBRL(Number(item?.value ?? 0))}
        </p>
      </div>
    );
  }

  const nonZero = payload.filter((entry) => Number(entry.value ?? 0) > 0);
  const itemsToShow = nonZero.length > 0 ? nonZero : payload;
  const total = payload.reduce((acc, entry) => acc + Number(entry.value ?? 0), 0);

  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2.5 shadow-sm text-xs min-w-[190px]">
      <div className="flex items-center justify-between gap-4 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
        <span className="font-semibold text-[#0F172A] dark:text-slate-100">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-slate-100">
          {formatCurrencyBRL(total)}
        </span>
      </div>
      <div className="space-y-1">
        {itemsToShow.map((entry) => (
          <div
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span className="text-slate-600 dark:text-slate-300">{entry.name}</span>
            </div>
            <span className="font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
              {formatCurrencyBRL(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CategoryMonthlyChart({
  costs,
  selectedYear,
  selectedMonth,
  theme,
}: CategoryMonthlyChartProps) {
  const [mode, setMode] = useState<ChartMode>('mensal');
  const colors = useMemo(() => getCategoryColors(theme), [theme]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const fixedColor = isDark ? '#E2E8F0' : '#0F172A';
  const variableColor = isDark ? '#22C55E' : '#15803D';

  const activeCategories = useMemo(() => {
    const used = new Set<Category>();
    for (const c of costs) used.add(c.category);
    const list = ALL_CATEGORIES.filter((cat) => used.has(cat));
    return list.length > 0 ? list : (['Moradia', 'Consumo', 'Assinaturas', 'Outros'] as Category[]);
  }, [costs]);

  const monthlyData = useMemo(() => {
    const months: Array<
      Record<Category, number> & {
        key: string;
        label: string;
        total: number;
      }
    > = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(Date.UTC(selectedYear, selectedMonth - 1 - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const prefix = `${y}-${String(m).padStart(2, '0')}`;
      const shortYear = String(y).slice(-2);

      const entry = {
        key: prefix,
        label: `${SHORT_MONTHS[m - 1]}/${shortYear}`,
        Moradia: 0,
        Consumo: 0,
        Assinaturas: 0,
        Alimentação: 0,
        Transporte: 0,
        Saúde: 0,
        Lazer: 0,
        Outros: 0,
        total: 0,
      };

      for (const cost of costs) {
        if (cost.due_date.startsWith(prefix)) {
          entry[cost.category] = (entry[cost.category] ?? 0) + cost.amount;
          entry.total += cost.amount;
        }
      }

      months.push(entry);
    }

    return months;
  }, [costs, selectedYear, selectedMonth]);

  const monthlyTypeData = useMemo(() => {
    const months: Array<{
      key: string;
      label: string;
      Fixos: number;
      Variáveis: number;
      total: number;
    }> = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(Date.UTC(selectedYear, selectedMonth - 1 - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const prefix = `${y}-${String(m).padStart(2, '0')}`;
      const shortYear = String(y).slice(-2);

      const entry = {
        key: prefix,
        label: `${SHORT_MONTHS[m - 1]}/${shortYear}`,
        Fixos: 0,
        Variáveis: 0,
        total: 0,
      };

      for (const cost of costs) {
        if (cost.due_date.startsWith(prefix)) {
          if (getCostType(cost) === 'variavel') {
            entry.Variáveis += cost.amount;
          } else {
            entry.Fixos += cost.amount;
          }
          entry.total += cost.amount;
        }
      }

      months.push(entry);
    }

    return months;
  }, [costs, selectedYear, selectedMonth]);

  const currentMonthData = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
    const totals: Record<Category, number> = {
      Moradia: 0,
      Consumo: 0,
      Assinaturas: 0,
      Alimentação: 0,
      Transporte: 0,
      Saúde: 0,
      Lazer: 0,
      Outros: 0,
    };

    for (const cost of costs) {
      if (cost.due_date.startsWith(prefix)) {
        totals[cost.category] = (totals[cost.category] ?? 0) + cost.amount;
      }
    }

    return activeCategories.map((cat) => ({
      category: cat,
      valor: totals[cat],
    }));
  }, [costs, selectedYear, selectedMonth, activeCategories]);

  const hasAnyData = useMemo(() => {
    if (mode === 'mensal') return monthlyData.some((m) => m.total > 0);
    if (mode === 'tipo') return monthlyTypeData.some((m) => m.total > 0);
    return currentMonthData.some((c) => c.valor > 0);
  }, [mode, monthlyData, monthlyTypeData, currentMonthData]);

  return (
    <section
      aria-label="Gráfico mensal de gastos por categoria"
      className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            {mode === 'tipo'
              ? 'Comparativo mensal: Fixos × Variáveis'
              : 'Comparativo de gastos por categoria'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {mode === 'categoria'
              ? `Totais de ${SHORT_MONTHS[selectedMonth - 1]}/${selectedYear} por categoria`
              : `Evolução dos últimos 6 meses até ${SHORT_MONTHS[selectedMonth - 1]}/${selectedYear}`}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('mensal')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'mensal'
                ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
            }`}
          >
            6 meses
          </button>
          <button
            type="button"
            onClick={() => setMode('categoria')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'categoria'
                ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
            }`}
          >
            Mês atual
          </button>
          <button
            type="button"
            onClick={() => setMode('tipo')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'tipo'
                ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
            }`}
          >
            Fixo × Variável
          </button>
        </div>
      </div>

      {/* Minimalist Inline Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-4 text-xs text-slate-600 dark:text-slate-300">
        {mode === 'tipo' ? (
          <>
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: fixedColor }}
                aria-hidden="true"
              />
              <span>Custos Fixos</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: variableColor }}
                aria-hidden="true"
              />
              <span>Custos Variáveis</span>
            </div>
          </>
        ) : (
          activeCategories.map((cat) => (
            <div key={cat} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: colors[cat] }}
                aria-hidden="true"
              />
              <span>{cat}</span>
            </div>
          ))
        )}
      </div>

      {!hasAnyData ? (
        <div className="h-[220px] flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg bg-[#F8FAFC]/50 dark:bg-slate-900/40">
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center px-4">
            Adicione lançamentos neste período para visualizar o gráfico comparativo.
          </p>
        </div>
      ) : (
        <div className="w-full h-[230px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'mensal' ? (
              <BarChart
                data={monthlyData}
                margin={{ top: 6, right: 6, left: -10, bottom: 0 }}
                barCategoryGap="26%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={formatYAxisBRL}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? 'rgba(30, 41, 59, 0.45)' : 'rgba(241, 245, 249, 0.8)',
                  }}
                  content={<ChartTooltip mode="mensal" />}
                />
                {activeCategories.map((cat, idx) => (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    stackId="a"
                    fill={colors[cat]}
                    radius={idx === activeCategories.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            ) : mode === 'tipo' ? (
              <BarChart
                data={monthlyTypeData}
                margin={{ top: 6, right: 6, left: -10, bottom: 0 }}
                barCategoryGap="24%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={formatYAxisBRL}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? 'rgba(30, 41, 59, 0.45)' : 'rgba(241, 245, 249, 0.8)',
                  }}
                  content={<ChartTooltip mode="tipo" />}
                />
                <Bar dataKey="Fixos" fill={fixedColor} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Variáveis" fill={variableColor} radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart
                data={currentMonthData}
                margin={{ top: 6, right: 6, left: -10, bottom: 0 }}
                barCategoryGap="30%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={formatYAxisBRL}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? 'rgba(30, 41, 59, 0.45)' : 'rgba(241, 245, 249, 0.8)',
                  }}
                  content={<ChartTooltip mode="categoria" />}
                />
                <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                  {currentMonthData.map((entry) => (
                    <Cell key={entry.category} fill={colors[entry.category]} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
