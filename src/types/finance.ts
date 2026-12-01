export type CostType = 'fixo' | 'variavel';

export type Category =
  | 'Moradia'
  | 'Consumo'
  | 'Assinaturas'
  | 'Alimentação'
  | 'Transporte'
  | 'Saúde'
  | 'Lazer'
  | 'Outros';

export type Recurrence = 'mensal' | 'unica';

export type RecurrenceFrequency = 'semanal' | 'quinzenal' | 'mensal' | 'anual';

export type FilterTab =
  | 'todos'
  | 'vencidos'
  | 'vencimento_proximo'
  | 'a_vencer'
  | 'pagos';

export type TypeFilter = 'todos' | 'fixo' | 'variavel';

export type FortnightFilter = 'todos' | '1a' | '2a';

export type DueStatus = 'overdue' | 'due_soon' | 'upcoming' | 'paid';

export interface FixedCost {
  id: string;
  user_id: string;
  description: string;
  category: Category;
  cost_type?: CostType;
  amount: number;
  due_date: string; // YYYY-MM-DD
  recurrence: Recurrence;
  is_recurring?: boolean;
  frequency?: RecurrenceFrequency;
  auto_renew?: boolean;
  is_paid: boolean;
  paid_at?: string | null;
  created_at?: string;
}

export interface FixedCostInput {
  description: string;
  category: Category;
  cost_type: CostType;
  amount: number;
  due_date: string;
  recurrence: Recurrence;
  is_recurring: boolean;
  frequency: RecurrenceFrequency;
  auto_renew: boolean;
  repeat_count?: number;
  is_paid?: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  isPreview: boolean;
  monthly_salary?: number;
}

export interface MonthlyIncome {
  month_key: string; // YYYY-MM
  include_thirteenth: boolean;
  thirteenth_amount: number;
  extra_amount: number;
  extra_note: string;
}

