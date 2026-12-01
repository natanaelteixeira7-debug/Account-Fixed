import type {
  AuthUser,
  CostType,
  FixedCost,
  FixedCostInput,
  MonthlyIncome,
  RecurrenceFrequency,
} from '../types/finance';
import { getTodayISO, addDaysISO, getNextCycleDate } from './dateAndFormat';

function normalizeUsername(username: string): string {
  return username
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@app.local`;
}

const PIN_KEY_PREFIX = 'cf_pin_hash_';
const SALARY_KEY_PREFIX = 'cf_salary_v1_';
const MEAL_ALLOWANCE_KEY_PREFIX = 'af_meal_allowance_v1_';
const MONTHLY_INCOME_KEY_PREFIX = 'af_monthly_income_v1_';
const PREVIEW_USERS_KEY = 'cf_preview_users_v1';
const PREVIEW_SESSION_KEY = 'cf_preview_session_v1';
const PREVIEW_COSTS_KEY = 'cf_preview_costs_v1';
const RECURRENCE_META_KEY = 'cf_recurrence_meta_v1';

interface StoredPreviewUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
}

export interface RecurrenceMeta {
  is_recurring: boolean;
  frequency: RecurrenceFrequency;
  auto_renew: boolean;
  cost_type?: CostType;
}

export function getCostRecurrenceMetaMap(): Record<string, RecurrenceMeta> {
  try {
    const raw = localStorage.getItem(RECURRENCE_META_KEY);
    return raw ? (JSON.parse(raw) as Record<string, RecurrenceMeta>) : {};
  } catch {
    return {};
  }
}

export function setCostRecurrenceMeta(costId: string, meta: RecurrenceMeta): void {
  try {
    const map = getCostRecurrenceMetaMap();
    map[costId] = meta;
    localStorage.setItem(RECURRENCE_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

// --- PIN Management (stored as hash in localStorage per user) ---

export async function hashPin(userId: string, pin: string): Promise<string> {
  return sha256Hex(`cf_pin_v1:${userId}:${pin}`);
}

export function isPinEnabled(userId: string): boolean {
  try {
    return Boolean(localStorage.getItem(`${PIN_KEY_PREFIX}${userId}`));
  } catch {
    return false;
  }
}

export async function saveUserPin(userId: string, pin: string): Promise<void> {
  const hash = await hashPin(userId, pin);
  localStorage.setItem(`${PIN_KEY_PREFIX}${userId}`, hash);
}

export async function verifyUserPin(userId: string, pin: string): Promise<boolean> {
  const stored = localStorage.getItem(`${PIN_KEY_PREFIX}${userId}`);
  if (!stored) return false;
  const candidate = await hashPin(userId, pin);
  return stored === candidate;
}

export function clearUserPin(userId: string): void {
  localStorage.removeItem(`${PIN_KEY_PREFIX}${userId}`);
}

export function getUserSalary(userId: string): number {
  try {
    const raw = localStorage.getItem(`${SALARY_KEY_PREFIX}${userId}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveUserSalary(userId: string, salary: number): void {
  try {
    const safe = Number.isFinite(salary) && salary > 0 ? salary : 0;
    localStorage.setItem(`${SALARY_KEY_PREFIX}${userId}`, String(safe));
  } catch {
    // Ignore storage errors
  }
}

export function getUserMealAllowance(userId: string): number {
  try {
    const raw = localStorage.getItem(`${MEAL_ALLOWANCE_KEY_PREFIX}${userId}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveUserMealAllowance(userId: string, mealAllowance: number): void {
  try {
    const safe = Number.isFinite(mealAllowance) && mealAllowance > 0 ? mealAllowance : 0;
    localStorage.setItem(`${MEAL_ALLOWANCE_KEY_PREFIX}${userId}`, String(safe));
  } catch {
    // Ignore storage errors
  }
}

export function getUserMonthlyIncomes(userId: string): Record<string, MonthlyIncome> {
  try {
    const raw = localStorage.getItem(`${MONTHLY_INCOME_KEY_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MonthlyIncome>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveUserMonthlyIncome(
  userId: string,
  monthKey: string,
  income: MonthlyIncome
): Record<string, MonthlyIncome> {
  const current = getUserMonthlyIncomes(userId);
  const next = { ...current, [monthKey]: income };
  try {
    localStorage.setItem(`${MONTHLY_INCOME_KEY_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

// --- Preview Mode Local Auth & Storage ---

function readPreviewUsers(): StoredPreviewUser[] {
  try {
    const raw = localStorage.getItem(PREVIEW_USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredPreviewUser[]) : [];
  } catch {
    return [];
  }
}

function writePreviewUsers(users: StoredPreviewUser[]): void {
  localStorage.setItem(PREVIEW_USERS_KEY, JSON.stringify(users));
}

export function getPreviewSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(PREVIEW_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function clearPreviewSession(): void {
  localStorage.removeItem(PREVIEW_SESSION_KEY);
}

export async function previewSignUp(
  usernameInput: string,
  password: string
): Promise<{ user?: AuthUser; error?: string }> {
  const normalized = normalizeUsername(usernameInput);
  if (normalized.length < 3) {
    return { error: 'O nome de usuário deve ter pelo menos 3 caracteres válidos.' };
  }
  if (password.length < 6) {
    return { error: 'A senha deve ter no mínimo 6 caracteres.' };
  }

  const email = usernameToEmail(usernameInput);
  const users = readPreviewUsers();
  if (users.some((u) => u.email === email)) {
    return { error: 'Este nome de usuário já está em uso.' };
  }

  const passwordHash = await sha256Hex(`cf_pwd_v1:${email}:${password}`);
  const newUser: StoredPreviewUser = {
    id: `local-${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`,
    username: normalized,
    email,
    passwordHash,
  };
  writePreviewUsers([...users, newUser]);

  const sessionUser: AuthUser = {
    id: newUser.id,
    username: newUser.username,
    email: newUser.email,
    isPreview: true,
  };
  localStorage.setItem(PREVIEW_SESSION_KEY, JSON.stringify(sessionUser));
  return { user: sessionUser };
}

export async function previewSignIn(
  usernameInput: string,
  password: string
): Promise<{ user?: AuthUser; error?: string }> {
  const normalized = normalizeUsername(usernameInput);
  const email = usernameToEmail(usernameInput);
  const users = readPreviewUsers();
  const found = users.find((u) => u.email === email);

  if (!found) {
    return { error: 'Usuário ou senha inválidos.' };
  }

  const candidateHash = await sha256Hex(`cf_pwd_v1:${email}:${password}`);
  if (found.passwordHash !== candidateHash) {
    return { error: 'Usuário ou senha inválidos.' };
  }

  const sessionUser: AuthUser = {
    id: found.id,
    username: normalized || found.username,
    email: found.email,
    isPreview: true,
  };
  localStorage.setItem(PREVIEW_SESSION_KEY, JSON.stringify(sessionUser));
  return { user: sessionUser };
}

export async function previewVerifyPassword(email: string, password: string): Promise<boolean> {
  if (email === 'demo@app.local' && password === '123456') return true;
  const users = readPreviewUsers();
  const found = users.find((u) => u.email === email);
  if (!found) return false;
  const candidateHash = await sha256Hex(`cf_pwd_v1:${email}:${password}`);
  return found.passwordHash === candidateHash;
}

export function enterQuickDemoPreview(): AuthUser {
  const demoUser: AuthUser = {
    id: 'local-demo-user',
    username: 'demo',
    email: 'demo@app.local',
    isPreview: true,
  };
  localStorage.setItem(PREVIEW_SESSION_KEY, JSON.stringify(demoUser));

  const existing = readAllPreviewCosts();
  const hasDemoData = existing.some((item) => item.user_id === demoUser.id);
  if (!hasDemoData) {
    const today = getTodayISO();
    const seeded: FixedCost[] = [
      {
        id: 'demo-1',
        user_id: demoUser.id,
        description: 'Energia Elétrica',
        category: 'Consumo',
        cost_type: 'fixo',
        amount: 218.4,
        due_date: addDaysISO(today, -3),
        recurrence: 'mensal',
        is_recurring: true,
        frequency: 'mensal',
        auto_renew: true,
        is_paid: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-2',
        user_id: demoUser.id,
        description: 'Aluguel Residencial',
        category: 'Moradia',
        cost_type: 'fixo',
        amount: 2150.0,
        due_date: today,
        recurrence: 'mensal',
        is_recurring: true,
        frequency: 'mensal',
        auto_renew: true,
        is_paid: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-3',
        user_id: demoUser.id,
        description: 'Internet Fibra',
        category: 'Assinaturas',
        cost_type: 'fixo',
        amount: 119.9,
        due_date: addDaysISO(today, 4),
        recurrence: 'mensal',
        is_recurring: true,
        frequency: 'mensal',
        auto_renew: false,
        is_paid: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-4',
        user_id: demoUser.id,
        description: 'Supermercado do Mês',
        category: 'Alimentação',
        cost_type: 'variavel',
        amount: 640.0,
        due_date: addDaysISO(today, -2),
        recurrence: 'unica',
        is_recurring: false,
        frequency: 'mensal',
        auto_renew: false,
        is_paid: true,
        paid_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-5',
        user_id: demoUser.id,
        description: 'Combustível',
        category: 'Transporte',
        cost_type: 'variavel',
        amount: 280.0,
        due_date: addDaysISO(today, 6),
        recurrence: 'unica',
        is_recurring: false,
        frequency: 'mensal',
        auto_renew: false,
        is_paid: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-6',
        user_id: demoUser.id,
        description: 'Condomínio',
        category: 'Moradia',
        cost_type: 'fixo',
        amount: 480.0,
        due_date: addDaysISO(today, -6),
        recurrence: 'mensal',
        is_recurring: true,
        frequency: 'mensal',
        auto_renew: true,
        is_paid: true,
        paid_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      },
    ];
    localStorage.setItem(PREVIEW_COSTS_KEY, JSON.stringify([...existing, ...seeded]));
  }
  return demoUser;
}

function readAllPreviewCosts(): FixedCost[] {
  try {
    const raw = localStorage.getItem(PREVIEW_COSTS_KEY);
    return raw ? (JSON.parse(raw) as FixedCost[]) : [];
  } catch {
    return [];
  }
}

export function getPreviewCosts(userId: string): FixedCost[] {
  return readAllPreviewCosts()
    .filter((item) => item.user_id === userId)
    .map((item) => ({
      ...item,
      cost_type: item.cost_type ?? 'fixo',
      is_recurring: item.is_recurring ?? item.recurrence === 'mensal',
      frequency: item.frequency ?? 'mensal',
      auto_renew: item.auto_renew ?? item.recurrence === 'mensal',
    }));
}

export function createPreviewCostsBatch(
  userId: string,
  input: FixedCostInput,
  dueDatesOverride?: string[]
): FixedCost[] {
  const all = readAllPreviewCosts();
  const datesToCreate: string[] = [];

  if (dueDatesOverride) {
    datesToCreate.push(...dueDatesOverride);
  } else {
    const count = input.is_recurring ? Math.max(1, input.repeat_count ?? 1) : 1;
    let cursorDate = input.due_date;
    for (let i = 0; i < count; i++) {
      datesToCreate.push(cursorDate);
      cursorDate = getNextCycleDate(cursorDate, input.frequency);
    }
  }

  if (datesToCreate.length === 0) return [];

  const createdItems: FixedCost[] = datesToCreate.map((dateISO, i) => {
    const paidFirst = i === 0 && dateISO === input.due_date && Boolean(input.is_paid);
    return {
      id: `cost-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${i}`}`,
      user_id: userId,
      description: input.description,
      category: input.category,
      cost_type: input.cost_type,
      amount: input.amount,
      due_date: dateISO,
      recurrence: input.is_recurring ? 'mensal' : 'unica',
      is_recurring: input.is_recurring,
      frequency: input.frequency,
      auto_renew: input.is_recurring ? input.auto_renew : false,
      is_paid: paidFirst,
      paid_at: paidFirst ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
    };
  });

  localStorage.setItem(PREVIEW_COSTS_KEY, JSON.stringify([...createdItems, ...all]));
  return createdItems;
}

export function updatePreviewCost(
  userId: string,
  id: string,
  patch: Partial<FixedCost>
): FixedCost | null {
  const all = readAllPreviewCosts();
  let updatedItem: FixedCost | null = null;
  const next = all.map((item) => {
    if (item.id === id && item.user_id === userId) {
      updatedItem = { ...item, ...patch };
      return updatedItem;
    }
    return item;
  });
  localStorage.setItem(PREVIEW_COSTS_KEY, JSON.stringify(next));
  return updatedItem;
}

export function deletePreviewCost(userId: string, id: string): void {
  const all = readAllPreviewCosts();
  const next = all.filter((item) => !(item.id === id && item.user_id === userId));
  localStorage.setItem(PREVIEW_COSTS_KEY, JSON.stringify(next));
}
