import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  supabaseUrl.startsWith('http');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function normalizeUsername(username: string): string {
  return username
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

export function usernameToEmail(username: string): string {
  const normalized = normalizeUsername(username);
  return `${normalized}@app.local`;
}

export function extractUsernameFromEmail(email?: string | null): string {
  if (!email) return 'usuario';
  return email.replace(/@app\.local$/i, '');
}

export const SUPABASE_SCHEMA_SQL = `create table if not exists public.fixed_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null,
  category text not null check (category in ('Moradia', 'Consumo', 'Assinaturas', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros')),
  cost_type text not null default 'fixo' check (cost_type in ('fixo', 'variavel')),
  amount numeric(12,2) not null check (amount >= 0),
  due_date date not null,
  recurrence text not null check (recurrence in ('mensal', 'unica')),
  frequency text not null default 'mensal' check (frequency in ('semanal', 'quinzenal', 'mensal', 'anual')),
  auto_renew boolean not null default true,
  is_paid boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.fixed_costs enable row level security;

create policy "Usuários gerenciam apenas seus próprios custos"
  on public.fixed_costs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`;
