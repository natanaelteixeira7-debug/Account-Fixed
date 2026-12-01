import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  FixedCost,
  FixedCostInput,
  MonthlyIncome,
  RecurrenceFrequency,
} from '../types/finance';
import { getNextCycleDate } from './dateAndFormat';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getUserMealAllowance,
  getUserSalary,
  saveUserMealAllowance,
  saveUserMonthlyIncome,
  saveUserSalary,
} from './storage';

const COSTS_COLLECTION = 'fixed_costs';
const SETTINGS_COLLECTION = 'user_settings';
const MONTHLY_INCOMES_COLLECTION = 'monthly_incomes';
const FIRESTORE_CACHE_PREFIX = 'af_firestore_cache_v1_';
const INCOME_CACHE_PREFIX = 'af_income_cache_v1_';

function sanitizeDescription(raw: string): string {
  const trimmed = raw.trim();
  return (trimmed || 'Lançamento').slice(0, 120);
}

function sanitizeAmount(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(100000000, Math.round(raw * 100) / 100);
}

function sanitizeDueDate(raw: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return new Date().toISOString().slice(0, 10);
}

export function getCachedFirestoreCosts(userId: string): FixedCost[] | null {
  try {
    const raw = localStorage.getItem(`${FIRESTORE_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FixedCost[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function setCachedFirestoreCosts(userId: string, costs: FixedCost[]): void {
  try {
    localStorage.setItem(`${FIRESTORE_CACHE_PREFIX}${userId}`, JSON.stringify(costs));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeUserCosts(
  userId: string,
  onData: (costs: FixedCost[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COSTS_COLLECTION), where('user_id', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FixedCost[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          user_id: String(data.user_id ?? userId),
          description: String(data.description ?? ''),
          category: (data.category as FixedCost['category']) ?? 'Outros',
          cost_type: (data.cost_type as FixedCost['cost_type']) ?? 'fixo',
          amount: Number(data.amount ?? 0),
          due_date: String(data.due_date ?? ''),
          recurrence: (data.recurrence as FixedCost['recurrence']) ?? 'unica',
          is_recurring: Boolean(data.is_recurring),
          frequency: (data.frequency as FixedCost['frequency']) ?? 'mensal',
          auto_renew: Boolean(data.auto_renew),
          is_paid: Boolean(data.is_paid),
          paid_at: (data.paid_at as string | null | undefined) ?? null,
        };
      });
      items.sort((a, b) => a.due_date.localeCompare(b.due_date));
      setCachedFirestoreCosts(userId, items);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COSTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createFirestoreCostsBatch(
  userId: string,
  input: FixedCostInput,
  dueDatesOverride?: string[]
): Promise<FixedCost[]> {
  const datesToCreate: string[] = [];

  if (dueDatesOverride) {
    for (const rawDate of dueDatesOverride) {
      datesToCreate.push(sanitizeDueDate(rawDate));
    }
  } else {
    const count = input.is_recurring ? Math.max(1, Math.min(24, input.repeat_count ?? 1)) : 1;
    let cursorDate = sanitizeDueDate(input.due_date);
    for (let i = 0; i < count; i++) {
      datesToCreate.push(cursorDate);
      cursorDate = getNextCycleDate(cursorDate, input.frequency);
    }
  }

  if (datesToCreate.length === 0) return [];

  const batch = writeBatch(db);
  const created: FixedCost[] = [];
  const sanitizedInputDate = sanitizeDueDate(input.due_date);
  const description = sanitizeDescription(input.description);
  const amount = sanitizeAmount(input.amount);
  const recurrence = input.is_recurring ? 'mensal' : 'unica';
  const autoRenew = input.is_recurring ? Boolean(input.auto_renew) : false;

  datesToCreate.forEach((dateISO, i) => {
    const docRef = doc(collection(db, COSTS_COLLECTION));
    const paidFirst = i === 0 && dateISO === sanitizedInputDate && Boolean(input.is_paid);
    const paidAt = paidFirst ? new Date().toISOString() : null;

    const payload = {
      user_id: userId,
      description,
      category: input.category,
      cost_type: input.cost_type,
      amount,
      due_date: dateISO,
      recurrence,
      is_recurring: Boolean(input.is_recurring),
      frequency: input.frequency,
      auto_renew: autoRenew,
      is_paid: paidFirst,
      paid_at: paidAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(docRef, payload);

    created.push({
      id: docRef.id,
      user_id: userId,
      description,
      category: input.category,
      cost_type: input.cost_type,
      amount,
      due_date: dateISO,
      recurrence,
      is_recurring: Boolean(input.is_recurring),
      frequency: input.frequency,
      auto_renew: autoRenew,
      is_paid: paidFirst,
      paid_at: paidAt,
    });
  });

  try {
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COSTS_COLLECTION);
  }
}

export async function createNextFirestoreRecurringCycle(
  userId: string,
  cost: FixedCost
): Promise<string> {
  const freq = cost.frequency ?? 'mensal';
  const nextDueDate = sanitizeDueDate(getNextCycleDate(cost.due_date, freq));
  const docRef = doc(collection(db, COSTS_COLLECTION));

  try {
    await setDoc(docRef, {
      user_id: userId,
      description: sanitizeDescription(cost.description),
      category: cost.category,
      cost_type: cost.cost_type ?? 'fixo',
      amount: sanitizeAmount(cost.amount),
      due_date: nextDueDate,
      recurrence: 'mensal',
      is_recurring: true,
      frequency: freq,
      auto_renew: cost.auto_renew ?? true,
      is_paid: false,
      paid_at: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return nextDueDate;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COSTS_COLLECTION}/${docRef.id}`);
  }
}

export async function updateFirestoreCostDetails(
  costId: string,
  input: FixedCostInput
): Promise<void> {
  const path = `${COSTS_COLLECTION}/${costId}`;
  try {
    await updateDoc(doc(db, COSTS_COLLECTION, costId), {
      description: sanitizeDescription(input.description),
      category: input.category,
      cost_type: input.cost_type,
      amount: sanitizeAmount(input.amount),
      due_date: sanitizeDueDate(input.due_date),
      recurrence: input.is_recurring ? 'mensal' : 'unica',
      is_recurring: Boolean(input.is_recurring),
      frequency: input.frequency,
      auto_renew: input.is_recurring ? Boolean(input.auto_renew) : false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFirestoreCostPaid(
  costId: string,
  nextPaid: boolean
): Promise<void> {
  const path = `${COSTS_COLLECTION}/${costId}`;
  try {
    await updateDoc(doc(db, COSTS_COLLECTION, costId), {
      is_paid: nextPaid,
      paid_at: nextPaid ? new Date().toISOString() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFirestoreCostRecurring(
  costId: string,
  nextRecurring: boolean,
  frequency: RecurrenceFrequency
): Promise<void> {
  const path = `${COSTS_COLLECTION}/${costId}`;
  try {
    await updateDoc(doc(db, COSTS_COLLECTION, costId), {
      is_recurring: nextRecurring,
      recurrence: nextRecurring ? 'mensal' : 'unica',
      frequency,
      auto_renew: nextRecurring,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreCost(costId: string): Promise<void> {
  const path = `${COSTS_COLLECTION}/${costId}`;
  try {
    await deleteDoc(doc(db, COSTS_COLLECTION, costId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchFirestoreSalary(userId: string): Promise<number | null> {
  const settings = await fetchFirestoreUserSettings(userId);
  return settings ? settings.salary : null;
}

export async function fetchFirestoreUserSettings(
  userId: string
): Promise<{ salary: number; mealAllowance: number } | null> {
  const path = `${SETTINGS_COLLECTION}/${userId}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, userId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const salaryVal = Number(data.monthly_salary ?? 0);
    const mealVal = Number(data.meal_allowance ?? 0);
    const safeSalary = Number.isFinite(salaryVal) && salaryVal >= 0 ? salaryVal : 0;
    const safeMeal = Number.isFinite(mealVal) && mealVal >= 0 ? mealVal : 0;
    saveUserSalary(userId, safeSalary);
    if ('meal_allowance' in data) {
      saveUserMealAllowance(userId, safeMeal);
    }
    return {
      salary: safeSalary,
      mealAllowance: 'meal_allowance' in data ? safeMeal : getUserMealAllowance(userId),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFirestoreSalary(userId: string, salary: number): Promise<void> {
  const safeSalary = sanitizeAmount(salary);
  saveUserSalary(userId, safeSalary);
  const path = `${SETTINGS_COLLECTION}/${userId}`;
  const docRef = doc(db, SETTINGS_COLLECTION, userId);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        monthly_salary: safeSalary,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        user_id: userId,
        monthly_salary: safeSalary,
        meal_allowance: sanitizeAmount(getUserMealAllowance(userId)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFirestoreMealAllowance(
  userId: string,
  mealAllowance: number
): Promise<void> {
  const safeMeal = sanitizeAmount(mealAllowance);
  const path = `${SETTINGS_COLLECTION}/${userId}`;
  const docRef = doc(db, SETTINGS_COLLECTION, userId);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        meal_allowance: safeMeal,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        user_id: userId,
        monthly_salary: sanitizeAmount(getUserSalary(userId)),
        meal_allowance: safeMeal,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    saveUserMealAllowance(userId, safeMeal);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sanitizeMonthKey(raw: string): string {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return raw;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function sanitizeExtraNote(raw: string): string {
  return raw.trim().slice(0, 80);
}

export function getCachedMonthlyIncomes(userId: string): Record<string, MonthlyIncome> | null {
  try {
    const raw = localStorage.getItem(`${INCOME_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, MonthlyIncome>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function setCachedMonthlyIncomes(
  userId: string,
  map: Record<string, MonthlyIncome>
): void {
  try {
    localStorage.setItem(`${INCOME_CACHE_PREFIX}${userId}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeMonthlyIncomes(
  userId: string,
  onData: (incomes: Record<string, MonthlyIncome>) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, MONTHLY_INCOMES_COLLECTION), where('user_id', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, MonthlyIncome> = {};
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        const monthKey = String(data.month_key ?? '');
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) continue;
        map[monthKey] = {
          month_key: monthKey,
          include_thirteenth: Boolean(data.include_thirteenth),
          thirteenth_amount: Number(data.thirteenth_amount ?? 0),
          extra_amount: Number(data.extra_amount ?? 0),
          extra_note: String(data.extra_note ?? ''),
        };
      }
      setCachedMonthlyIncomes(userId, map);
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MONTHLY_INCOMES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveFirestoreThirteenthSalary(
  userId: string,
  monthKey: string,
  includeThirteenth: boolean,
  thirteenthAmount: number
): Promise<void> {
  const safeMonthKey = sanitizeMonthKey(monthKey);
  const isNovOrDec = /^\d{4}-(11|12)$/.test(safeMonthKey);
  const safeInclude = isNovOrDec && Boolean(includeThirteenth);
  const safeAmount = safeInclude ? sanitizeAmount(thirteenthAmount) : 0;

  const docId = `${userId}_${safeMonthKey}`;
  const path = `${MONTHLY_INCOMES_COLLECTION}/${docId}`;
  const docRef = doc(db, MONTHLY_INCOMES_COLLECTION, docId);

  try {
    const existingSnap = await getDoc(docRef);
    const currentData = existingSnap.exists() ? existingSnap.data() : null;

    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        include_thirteenth: safeInclude,
        thirteenth_amount: safeAmount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        user_id: userId,
        month_key: safeMonthKey,
        include_thirteenth: safeInclude,
        thirteenth_amount: safeAmount,
        extra_amount: 0,
        extra_note: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    saveUserMonthlyIncome(userId, safeMonthKey, {
      month_key: safeMonthKey,
      include_thirteenth: safeInclude,
      thirteenth_amount: safeAmount,
      extra_amount: Number(currentData?.extra_amount ?? 0),
      extra_note: String(currentData?.extra_note ?? ''),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveFirestoreExtraIncome(
  userId: string,
  monthKey: string,
  extraAmount: number,
  extraNote: string
): Promise<void> {
  const safeMonthKey = sanitizeMonthKey(monthKey);
  const safeAmount = sanitizeAmount(extraAmount);
  const safeNote = safeAmount > 0 ? sanitizeExtraNote(extraNote) : '';

  const docId = `${userId}_${safeMonthKey}`;
  const path = `${MONTHLY_INCOMES_COLLECTION}/${docId}`;
  const docRef = doc(db, MONTHLY_INCOMES_COLLECTION, docId);

  try {
    const existingSnap = await getDoc(docRef);
    const currentData = existingSnap.exists() ? existingSnap.data() : null;

    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        extra_amount: safeAmount,
        extra_note: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        user_id: userId,
        month_key: safeMonthKey,
        include_thirteenth: false,
        thirteenth_amount: 0,
        extra_amount: safeAmount,
        extra_note: safeNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    saveUserMonthlyIncome(userId, safeMonthKey, {
      month_key: safeMonthKey,
      include_thirteenth: Boolean(currentData?.include_thirteenth ?? false),
      thirteenth_amount: Number(currentData?.thirteenth_amount ?? 0),
      extra_amount: safeAmount,
      extra_note: safeNote,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

