import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  Lock,
  LogOut,
  KeyRound,
  ChevronLeft,
  ChevronRight,
  Check,
  RotateCcw,
  Pencil,
  Trash2,
  Repeat,
  Wallet,
  Search,
  Home,
  Zap,
  Layers,
  Receipt,
  Utensils,
  Car,
  HeartPulse,
  Ticket,
  AlertCircle,
  Clock,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import type {
  AuthUser,
  Category,
  FilterTab,
  FixedCost,
  FixedCostInput,
  FortnightFilter,
  MonthlyIncome,
  TypeFilter,
} from '../types/finance';
import type { Theme } from '../lib/theme';
import {
  getPreviewCosts,
  createPreviewCostsBatch,
  updatePreviewCost,
  deletePreviewCost,
  isPinEnabled,
  getUserSalary,
  saveUserSalary,
  getUserMealAllowance,
  saveUserMealAllowance,
  getUserMonthlyIncomes,
  saveUserMonthlyIncome,
} from '../lib/storage';
import {
  createFirestoreCostsBatch,
  createNextFirestoreRecurringCycle,
  deleteFirestoreCost,
  fetchFirestoreUserSettings,
  getCachedFirestoreCosts,
  getCachedMonthlyIncomes,
  saveFirestoreExtraIncome,
  saveFirestoreMealAllowance,
  saveFirestoreSalary,
  saveFirestoreThirteenthSalary,
  subscribeMonthlyIncomes,
  subscribeUserCosts,
  toggleFirestoreCostPaid,
  toggleFirestoreCostRecurring,
  updateFirestoreCostDetails,
} from '../lib/firestoreCosts';
import {
  formatCentsToInput,
  formatCurrencyBRL,
  formatDateBR,
  formatMonthYearLabel,
  getCostType,
  getDueStatusInfo,
  getFrequencyLabel,
  getNextCycleDate,
  getTodayISO,
  isCostRecurring,
  numberToInputDisplay,
  parseCurrencyInputToNumber,
  parseISODateParts,
  sortFixedCostsByUrgency,
} from '../lib/dateAndFormat';
import { findDuplicateCost, type SkippedDuplicateItem } from '../lib/duplicateCheck';
import { FixedCostModal } from './FixedCostModal';
import { PinSetupModal } from './PinSetupModal';
import { RecurrenceConfirmModal } from './RecurrenceConfirmModal';
import { CategoryMonthlyChart } from './CategoryMonthlyChart';
import { ThemeToggle } from './ThemeToggle';
import { PWAInstallButton } from './PWAInstallButton';
import { ExportModal } from './ExportModal';
import { DuplicateNoticeModal, type DuplicateNoticeState } from './DuplicateNoticeModal';

interface DashboardProps {
  user: AuthUser;
  theme: Theme;
  onToggleTheme: () => void;
  onLockWithPin: () => void;
  onSignOut: () => void;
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

function CategoryIcon({ category }: { category: Category }) {
  const cls = 'w-4 h-4 text-slate-600 dark:text-slate-300';
  switch (category) {
    case 'Moradia':
      return <Home className={cls} aria-hidden="true" />;
    case 'Consumo':
      return <Zap className={cls} aria-hidden="true" />;
    case 'Assinaturas':
      return <Layers className={cls} aria-hidden="true" />;
    case 'Alimentação':
      return <Utensils className={cls} aria-hidden="true" />;
    case 'Transporte':
      return <Car className={cls} aria-hidden="true" />;
    case 'Saúde':
      return <HeartPulse className={cls} aria-hidden="true" />;
    case 'Lazer':
      return <Ticket className={cls} aria-hidden="true" />;
    default:
      return <Receipt className={cls} aria-hidden="true" />;
  }
}

export function Dashboard({
  user,
  theme,
  onToggleTheme,
  onLockWithPin,
  onSignOut,
}: DashboardProps) {
  const todayISO = getTodayISO();
  const initialParts = parseISODateParts(todayISO);

  const [costs, setCosts] = useState<FixedCost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<FilterTab>('todos');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('todos');
  const [fortnightFilter, setFortnightFilter] = useState<FortnightFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [selectedYear, setSelectedYear] = useState(initialParts.year);
  const [selectedMonth, setSelectedMonth] = useState(initialParts.month);

  const [hasPin, setHasPin] = useState(() => isPinEnabled(user.id));
  const [showPinModal, setShowPinModal] = useState(false);

  const [showCostModal, setShowCostModal] = useState(false);
  const [editingCost, setEditingCost] = useState<FixedCost | null>(null);

  const [pendingRecurrenceCost, setPendingRecurrenceCost] = useState<FixedCost | null>(null);
  const [recurrenceLoading, setRecurrenceLoading] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const [salary, setSalary] = useState<number>(
    () => user.monthly_salary || getUserSalary(user.id)
  );
  const [editingSalary, setEditingSalary] = useState(false);
  const [salaryInputDisplay, setSalaryInputDisplay] = useState('');
  const [savingSalary, setSavingSalary] = useState(false);

  const [mealAllowance, setMealAllowance] = useState<number>(() =>
    getUserMealAllowance(user.id)
  );
  const [editingMealAllowance, setEditingMealAllowance] = useState(false);
  const [mealAllowanceInputDisplay, setMealAllowanceInputDisplay] = useState('');
  const [savingMealAllowance, setSavingMealAllowance] = useState(false);

  const [monthlyIncomes, setMonthlyIncomes] = useState<Record<string, MonthlyIncome>>(() =>
    getUserMonthlyIncomes(user.id)
  );
  const [editingExtra, setEditingExtra] = useState(false);
  const [extraAmountDisplay, setExtraAmountDisplay] = useState('');
  const [extraNoteInput, setExtraNoteInput] = useState('');
  const [savingExtra, setSavingExtra] = useState(false);

  const [editingThirteenth, setEditingThirteenth] = useState(false);
  const [thirteenthAmountDisplay, setThirteenthAmountDisplay] = useState('');
  const [savingThirteenth, setSavingThirteenth] = useState(false);

  const [showExportModal, setShowExportModal] = useState(false);
  const [duplicateNotice, setDuplicateNotice] = useState<DuplicateNoticeState | null>(null);

  const isCloudMode = !user.isPreview;

  useEffect(() => {
    if (user.monthly_salary && user.monthly_salary > 0) {
      setSalary(user.monthly_salary);
      saveUserSalary(user.id, user.monthly_salary);
    }
  }, [user.id, user.monthly_salary]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const selectedPeriodPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const isNovOrDec = !showAllMonths && (selectedMonth === 11 || selectedMonth === 12);

  useEffect(() => {
    setEditingExtra(false);
    setEditingThirteenth(false);
  }, [selectedPeriodPrefix, showAllMonths]);

  const currentMonthIncome = !showAllMonths
    ? monthlyIncomes[selectedPeriodPrefix]
    : undefined;
  const includeThirteenth = Boolean(isNovOrDec && currentMonthIncome?.include_thirteenth);
  const thirteenthAmount = includeThirteenth
    ? Number(currentMonthIncome?.thirteenth_amount ?? 0)
    : 0;
  const extraAmount = !showAllMonths ? Number(currentMonthIncome?.extra_amount ?? 0) : 0;
  const extraNote = !showAllMonths ? String(currentMonthIncome?.extra_note ?? '') : '';
  const totalNormalIncome = salary + thirteenthAmount + extraAmount;
  const totalMonthlyIncome = totalNormalIncome + mealAllowance;

  const formatMoneyInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return formatCentsToInput(parseInt(digits, 10));
  };

  const handleOpenSalaryEditor = () => {
    setEditingMealAllowance(false);
    setEditingExtra(false);
    setEditingThirteenth(false);
    setSalaryInputDisplay(salary > 0 ? numberToInputDisplay(salary) : '');
    setEditingSalary(true);
  };

  const handleSalaryInputChange = (raw: string) => {
    setSalaryInputDisplay(formatMoneyInput(raw));
  };

  const handleSaveSalary = async () => {
    const nextSalary = parseCurrencyInputToNumber(salaryInputDisplay);
    setSavingSalary(true);
    try {
      setSalary(nextSalary);
      saveUserSalary(user.id, nextSalary);

      if (isCloudMode) {
        await saveFirestoreSalary(user.id, nextSalary);
      }

      setEditingSalary(false);
      showToast(
        nextSalary > 0
          ? `Salário base atualizado para ${formatCurrencyBRL(nextSalary)}.`
          : 'Salário base removido.'
      );
    } catch {
      showToast('Não foi possível salvar o salário na nuvem agora.');
    } finally {
      setSavingSalary(false);
    }
  };

  const handleOpenMealAllowanceEditor = () => {
    setEditingSalary(false);
    setEditingExtra(false);
    setEditingThirteenth(false);
    setMealAllowanceInputDisplay(mealAllowance > 0 ? numberToInputDisplay(mealAllowance) : '');
    setEditingMealAllowance(true);
  };

  const handleSaveMealAllowance = async (overrideAmount?: number) => {
    const nextMeal =
      overrideAmount !== undefined
        ? overrideAmount
        : parseCurrencyInputToNumber(mealAllowanceInputDisplay);
    const previousMeal = mealAllowance;
    setSavingMealAllowance(true);
    try {
      setMealAllowance(nextMeal);
      saveUserMealAllowance(user.id, nextMeal);

      if (isCloudMode) {
        await saveFirestoreMealAllowance(user.id, nextMeal);
      }

      setEditingMealAllowance(false);
      showToast(
        nextMeal > 0
          ? `VR/VA atualizado para ${formatCurrencyBRL(nextMeal)}.`
          : 'VR/VA removido.'
      );
    } catch {
      setMealAllowance(previousMeal);
      saveUserMealAllowance(user.id, previousMeal);
      showToast('Não foi possível salvar o VR/VA na nuvem agora.');
    } finally {
      setSavingMealAllowance(false);
    }
  };

  const persistThirteenth = async (include: boolean, amount: number) => {
    if (!isNovOrDec) return;
    const safeAmount = include ? Math.max(0, Math.round(amount * 100) / 100) : 0;
    const existing = monthlyIncomes[selectedPeriodPrefix] ?? {
      month_key: selectedPeriodPrefix,
      include_thirteenth: false,
      thirteenth_amount: 0,
      extra_amount: 0,
      extra_note: '',
    };

    const nextRecord: MonthlyIncome = {
      ...existing,
      month_key: selectedPeriodPrefix,
      include_thirteenth: include,
      thirteenth_amount: safeAmount,
    };

    setSavingThirteenth(true);
    const previousMap = monthlyIncomes;
    try {
      if (!isCloudMode) {
        const updatedMap = saveUserMonthlyIncome(user.id, selectedPeriodPrefix, nextRecord);
        setMonthlyIncomes(updatedMap);
      } else {
        setMonthlyIncomes((prev) => ({ ...prev, [selectedPeriodPrefix]: nextRecord }));
        await saveFirestoreThirteenthSalary(
          user.id,
          selectedPeriodPrefix,
          include,
          safeAmount
        );
      }

      setEditingThirteenth(false);
      showToast(
        include
          ? `13º salário de ${formatCurrencyBRL(safeAmount)} incluído no mês.`
          : '13º salário removido deste mês.'
      );
    } catch {
      setMonthlyIncomes(previousMap);
      showToast('Não foi possível atualizar o 13º salário agora.');
    } finally {
      setSavingThirteenth(false);
    }
  };

  const handleToggleThirteenthClick = async () => {
    if (!isNovOrDec) return;
    if (includeThirteenth) {
      await persistThirteenth(false, 0);
      return;
    }
    if (salary > 0) {
      await persistThirteenth(true, Math.round((salary / 2) * 100) / 100);
    } else {
      setEditingSalary(false);
      setEditingMealAllowance(false);
      setEditingExtra(false);
      setThirteenthAmountDisplay('');
      setEditingThirteenth(true);
    }
  };

  const handleOpenThirteenthEditor = () => {
    setEditingSalary(false);
    setEditingMealAllowance(false);
    setEditingExtra(false);
    setThirteenthAmountDisplay(
      thirteenthAmount > 0 ? numberToInputDisplay(thirteenthAmount) : ''
    );
    setEditingThirteenth(true);
  };

  const handleSaveThirteenthCustom = async () => {
    const val = parseCurrencyInputToNumber(thirteenthAmountDisplay);
    if (val <= 0) {
      await persistThirteenth(false, 0);
      return;
    }
    await persistThirteenth(true, val);
  };

  const handleOpenExtraEditor = () => {
    setEditingSalary(false);
    setEditingMealAllowance(false);
    setEditingThirteenth(false);
    setExtraAmountDisplay(extraAmount > 0 ? numberToInputDisplay(extraAmount) : '');
    setExtraNoteInput(extraNote);
    setEditingExtra(true);
  };

  const handleSaveExtra = async (overrideAmount?: number) => {
    if (showAllMonths) return;
    const nextAmount =
      overrideAmount !== undefined
        ? overrideAmount
        : parseCurrencyInputToNumber(extraAmountDisplay);
    const nextNote = nextAmount > 0 ? extraNoteInput.trim().slice(0, 80) : '';

    const existing = monthlyIncomes[selectedPeriodPrefix] ?? {
      month_key: selectedPeriodPrefix,
      include_thirteenth: false,
      thirteenth_amount: 0,
      extra_amount: 0,
      extra_note: '',
    };

    const nextRecord: MonthlyIncome = {
      ...existing,
      month_key: selectedPeriodPrefix,
      extra_amount: nextAmount,
      extra_note: nextNote,
    };

    setSavingExtra(true);
    const previousMap = monthlyIncomes;
    try {
      if (!isCloudMode) {
        const updatedMap = saveUserMonthlyIncome(user.id, selectedPeriodPrefix, nextRecord);
        setMonthlyIncomes(updatedMap);
      } else {
        setMonthlyIncomes((prev) => ({ ...prev, [selectedPeriodPrefix]: nextRecord }));
        await saveFirestoreExtraIncome(
          user.id,
          selectedPeriodPrefix,
          nextAmount,
          nextNote
        );
      }

      setEditingExtra(false);
      showToast(
        nextAmount > 0
          ? `Renda extra de ${formatCurrencyBRL(nextAmount)} adicionada ao mês.`
          : 'Renda extra removida deste mês.'
      );
    } catch {
      setMonthlyIncomes(previousMap);
      showToast('Não foi possível salvar a renda extra agora.');
    } finally {
      setSavingExtra(false);
    }
  };

  useEffect(() => {
    setLoadError(null);

    if (!isCloudMode) {
      setCosts(getPreviewCosts(user.id));
      setMealAllowance(getUserMealAllowance(user.id));
      setMonthlyIncomes(getUserMonthlyIncomes(user.id));
      setLoading(false);
      return;
    }

    const cached = getCachedFirestoreCosts(user.id);
    if (cached) {
      setCosts(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const cachedIncomes = getCachedMonthlyIncomes(user.id);
    if (cachedIncomes) {
      setMonthlyIncomes(cachedIncomes);
    }

    const unsubscribeCosts = subscribeUserCosts(
      user.id,
      (items) => {
        setCosts(items);
        setLoading(false);
        setLoadError(null);
      },
      () => {
        if (!cached) {
          setLoadError('Não foi possível carregar seus lançamentos na nuvem.');
        }
        setLoading(false);
      }
    );

    const unsubscribeIncomes = subscribeMonthlyIncomes(
      user.id,
      (incomesMap) => {
        setMonthlyIncomes(incomesMap);
      },
      () => {
        // Keep cached/local monthly incomes silently on transient error
      }
    );

    void fetchFirestoreUserSettings(user.id)
      .then((settings) => {
        if (!settings) return;
        if (settings.salary > 0) {
          setSalary(settings.salary);
        }
        if (settings.mealAllowance > 0) {
          setMealAllowance(settings.mealAllowance);
        }
      })
      .catch(() => {
        // Ignore silent settings read errors if user_settings doc doesn't exist yet
      });

    return () => {
      unsubscribeCosts();
      unsubscribeIncomes();
    };
  }, [user.id, isCloudMode]);

  const handleSaveCost = async (input: FixedCostInput, existingId?: string) => {
    if (existingId) {
      if (!isCloudMode) {
        const updated = updatePreviewCost(user.id, existingId, {
          description: input.description,
          category: input.category,
          cost_type: input.cost_type,
          amount: input.amount,
          due_date: input.due_date,
          recurrence: input.is_recurring ? 'mensal' : 'unica',
          is_recurring: input.is_recurring,
          frequency: input.frequency,
          auto_renew: input.auto_renew,
        });
        if (updated) {
          setCosts((prev) => prev.map((c) => (c.id === existingId ? updated : c)));
        }
      } else {
        await updateFirestoreCostDetails(existingId, input);
      }
      return;
    }

    const count = input.is_recurring ? Math.max(1, Math.min(24, input.repeat_count ?? 1)) : 1;
    const projectedDates: string[] = [];
    let cursorDate = input.due_date;
    for (let i = 0; i < count; i++) {
      projectedDates.push(cursorDate);
      cursorDate = getNextCycleDate(cursorDate, input.frequency);
    }

    const validDates: string[] = [];
    const skippedItems: SkippedDuplicateItem[] = [];

    for (const dateISO of projectedDates) {
      const match = findDuplicateCost(costs, {
        description: input.description,
        amount: input.amount,
        due_date: dateISO,
        is_recurring: input.is_recurring,
        frequency: input.frequency,
      });

      if (match) {
        skippedItems.push({
          attemptedDescription: input.description,
          attemptedAmount: input.amount,
          attemptedDueDate: dateISO,
          existingCost: match.existing,
          reason: match.reason,
        });
      } else {
        validDates.push(dateISO);
      }
    }

    if (validDates.length > 0) {
      const createdBatch = !isCloudMode
        ? createPreviewCostsBatch(user.id, input, validDates)
        : await createFirestoreCostsBatch(user.id, input, validDates);

      if (!isCloudMode) {
        setCosts((prev) => [...createdBatch, ...prev]);
      }

      if (skippedItems.length === 0 && createdBatch.length > 1) {
        showToast(
          `${createdBatch.length} lançamentos recorrentes criados (${getFrequencyLabel(input.frequency).toLowerCase()}).`
        );
      }

      if (!showAllMonths && createdBatch[0]) {
        const parts = parseISODateParts(createdBatch[0].due_date);
        setSelectedYear(parts.year);
        setSelectedMonth(parts.month);
      }
    }

    if (skippedItems.length > 0) {
      setDuplicateNotice({
        items: skippedItems,
        source: 'novo_lancamento',
        createdCount: validDates.length,
      });
    }
  };

  const applyPaidState = async (cost: FixedCost, nextPaid: boolean) => {
    setBusyRowId(cost.id);
    const paidAt = nextPaid ? new Date().toISOString() : null;
    try {
      if (!isCloudMode) {
        const updated = updatePreviewCost(user.id, cost.id, {
          is_paid: nextPaid,
          paid_at: paidAt,
        });
        if (updated) {
          setCosts((prev) => prev.map((c) => (c.id === cost.id ? updated : c)));
        }
        return;
      }

      await toggleFirestoreCostPaid(cost.id, nextPaid);
    } finally {
      setBusyRowId(null);
    }
  };

  const createNextRecurringCycle = async (cost: FixedCost): Promise<string> => {
    if (!isCloudMode) {
      const freq = cost.frequency ?? 'mensal';
      const nextDueDateISO = getNextCycleDate(cost.due_date, freq);
      const created = createPreviewCostsBatch(user.id, {
        description: cost.description,
        category: cost.category,
        cost_type: getCostType(cost),
        amount: cost.amount,
        due_date: nextDueDateISO,
        recurrence: 'mensal',
        is_recurring: true,
        frequency: freq,
        auto_renew: cost.auto_renew ?? true,
        repeat_count: 1,
      });
      const first = created[0];
      if (first) {
        setCosts((prev) => [first, ...prev]);
        return first.due_date;
      }
      return nextDueDateISO;
    }

    return createNextFirestoreRecurringCycle(user.id, cost);
  };

  const handleTogglePaidClick = async (cost: FixedCost) => {
    const recurring = isCostRecurring(cost);
    if (!cost.is_paid && recurring) {
      if (cost.auto_renew) {
        const freq = cost.frequency ?? 'mensal';
        const nextDueDate = getNextCycleDate(cost.due_date, freq);
        const duplicate = findDuplicateCost(
          costs,
          {
            description: cost.description,
            amount: cost.amount,
            due_date: nextDueDate,
            is_recurring: true,
            frequency: freq,
          },
          cost.id
        );

        await applyPaidState(cost, true);

        if (duplicate) {
          setDuplicateNotice({
            source: 'recorrencia',
            paidSourceDescription: cost.description,
            items: [
              {
                attemptedDescription: cost.description,
                attemptedAmount: cost.amount,
                attemptedDueDate: nextDueDate,
                existingCost: duplicate.existing,
                reason: duplicate.reason,
              },
            ],
          });
          return;
        }

        const createdDueDate = await createNextRecurringCycle(cost);
        showToast(
          `Pago! Próximo vencimento recorrente criado para ${formatDateBR(createdDueDate)}.`
        );
        return;
      }
      setPendingRecurrenceCost(cost);
      return;
    }
    await applyPaidState(cost, !cost.is_paid);
  };

  const handleToggleRowRecurring = async (cost: FixedCost) => {
    setBusyRowId(cost.id);
    const currentlyRecurring = isCostRecurring(cost);
    const nextRecurring = !currentlyRecurring;
    const freq = cost.frequency ?? 'mensal';

    try {
      if (!isCloudMode) {
        const updated = updatePreviewCost(user.id, cost.id, {
          recurrence: nextRecurring ? 'mensal' : 'unica',
          is_recurring: nextRecurring,
          frequency: freq,
          auto_renew: nextRecurring,
        });
        if (updated) {
          setCosts((prev) => prev.map((c) => (c.id === cost.id ? updated : c)));
        }
      } else {
        await toggleFirestoreCostRecurring(cost.id, nextRecurring, freq);
      }

      showToast(
        nextRecurring
          ? `Pagamento recorrente ativado (${getFrequencyLabel(freq)}) para "${cost.description}".`
          : `Pagamento recorrente desativado para "${cost.description}".`
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmGenerateNext = async () => {
    if (!pendingRecurrenceCost) return;
    setRecurrenceLoading(true);
    try {
      const freq = pendingRecurrenceCost.frequency ?? 'mensal';
      const nextDueDate = getNextCycleDate(pendingRecurrenceCost.due_date, freq);
      const duplicate = findDuplicateCost(
        costs,
        {
          description: pendingRecurrenceCost.description,
          amount: pendingRecurrenceCost.amount,
          due_date: nextDueDate,
          is_recurring: true,
          frequency: freq,
        },
        pendingRecurrenceCost.id
      );

      await applyPaidState(pendingRecurrenceCost, true);

      if (duplicate) {
        setDuplicateNotice({
          source: 'recorrencia',
          paidSourceDescription: pendingRecurrenceCost.description,
          items: [
            {
              attemptedDescription: pendingRecurrenceCost.description,
              attemptedAmount: pendingRecurrenceCost.amount,
              attemptedDueDate: nextDueDate,
              existingCost: duplicate.existing,
              reason: duplicate.reason,
            },
          ],
        });
        setPendingRecurrenceCost(null);
        return;
      }

      const createdDueDate = await createNextRecurringCycle(pendingRecurrenceCost);
      showToast(`Próximo vencimento criado para ${formatDateBR(createdDueDate)}.`);
      setPendingRecurrenceCost(null);
    } finally {
      setRecurrenceLoading(false);
    }
  };

  const handleMarkOnlyPaid = async () => {
    if (!pendingRecurrenceCost) return;
    setRecurrenceLoading(true);
    try {
      await applyPaidState(pendingRecurrenceCost, true);
      setPendingRecurrenceCost(null);
    } finally {
      setRecurrenceLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyRowId(id);
    try {
      if (!isCloudMode) {
        deletePreviewCost(user.id, id);
        setCosts((prev) => prev.filter((c) => c.id !== id));
      } else {
        await deleteFirestoreCost(id);
      }
      setConfirmDeleteId(null);
    } finally {
      setBusyRowId(null);
    }
  };

  const handlePrevMonth = () => {
    setShowAllMonths(false);
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setShowAllMonths(false);
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const periodCosts = useMemo(() => {
    if (showAllMonths) return costs;
    const monthItems = costs.filter((c) => c.due_date.startsWith(selectedPeriodPrefix));
    if (fortnightFilter === 'todos') return monthItems;
    return monthItems.filter((c) => {
      const day = parseISODateParts(c.due_date).day;
      return fortnightFilter === '1a' ? day <= 15 : day >= 16;
    });
  }, [costs, showAllMonths, selectedPeriodPrefix, fortnightFilter]);

  const typeScopedPeriodCosts = useMemo(() => {
    if (typeFilter === 'todos') return periodCosts;
    return periodCosts.filter((c) => getCostType(c) === typeFilter);
  }, [periodCosts, typeFilter]);

  const summary = useMemo(() => {
    let overdueTotal = 0;
    let overdueCount = 0;
    let upcomingTotal = 0;
    let upcomingCount = 0;
    let dueWithin15DaysCount = 0;
    let dueWithin15DaysTotal = 0;
    let paidMonthTotal = 0;
    let paidMonthCount = 0;
    let periodTotal = 0;
    let periodPaidTotal = 0;
    let fixedTotal = 0;
    let variableTotal = 0;
    let foodTotal = 0;

    const currentMonthPrefix = `${initialParts.year}-${String(initialParts.month).padStart(2, '0')}`;

    for (const cost of typeScopedPeriodCosts) {
      periodTotal += cost.amount;
      if (cost.category === 'Alimentação') {
        foodTotal += cost.amount;
      }
      if (getCostType(cost) === 'variavel') {
        variableTotal += cost.amount;
      } else {
        fixedTotal += cost.amount;
      }

      if (cost.is_paid) {
        periodPaidTotal += cost.amount;
        if (!showAllMonths || cost.due_date.startsWith(currentMonthPrefix)) {
          paidMonthTotal += cost.amount;
          paidMonthCount += 1;
        }
        continue;
      }

      const info = getDueStatusInfo(cost, todayISO);
      if (info.status === 'overdue') {
        overdueTotal += cost.amount;
        overdueCount += 1;
      } else {
        upcomingTotal += cost.amount;
        upcomingCount += 1;
        if (info.diffDays >= 0 && info.diffDays <= 15) {
          dueWithin15DaysCount += 1;
          dueWithin15DaysTotal += cost.amount;
        }
      }
    }

    const paidProgress = periodTotal > 0 ? Math.round((periodPaidTotal / periodTotal) * 100) : 0;

    return {
      overdueTotal,
      overdueCount,
      upcomingTotal,
      upcomingCount,
      dueWithin15DaysCount,
      dueWithin15DaysTotal,
      paidMonthTotal,
      paidMonthCount,
      periodTotal,
      periodPaidTotal,
      paidProgress,
      fixedTotal,
      variableTotal,
      foodTotal,
    };
  }, [typeScopedPeriodCosts, showAllMonths, todayISO, initialParts.year, initialParts.month]);

  const categoryBreakdown = useMemo(() => {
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
    let grandTotal = 0;
    for (const cost of typeScopedPeriodCosts) {
      totals[cost.category] = (totals[cost.category] ?? 0) + cost.amount;
      grandTotal += cost.amount;
    }

    return ALL_CATEGORIES.map((cat) => ({
      category: cat,
      amount: totals[cat],
      percent: grandTotal > 0 ? Math.round((totals[cat] / grandTotal) * 100) : 0,
    }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [typeScopedPeriodCosts]);

  const recurringSummary = useMemo(() => {
    const activeRecurring = typeScopedPeriodCosts.filter((c) => isCostRecurring(c));
    const total = activeRecurring.reduce((acc, item) => acc + item.amount, 0);
    return {
      count: activeRecurring.length,
      total,
    };
  }, [typeScopedPeriodCosts]);

  const outsideOverdueCount = useMemo(() => {
    if (showAllMonths) return 0;
    return costs.filter(
      (c) =>
        !c.is_paid &&
        c.due_date < todayISO &&
        !c.due_date.startsWith(selectedPeriodPrefix)
    ).length;
  }, [costs, showAllMonths, todayISO, selectedPeriodPrefix]);

  const filteredAndSortedCosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = typeScopedPeriodCosts.filter((cost) => {
      if (q && !cost.description.toLowerCase().includes(q) && !cost.category.toLowerCase().includes(q)) {
        return false;
      }
      if (filterTab === 'todos') return true;
      if (filterTab === 'pagos') return cost.is_paid;
      if (filterTab === 'vencidos') return !cost.is_paid && cost.due_date < todayISO;
      if (filterTab === 'vencimento_proximo') {
        if (cost.is_paid) return false;
        const info = getDueStatusInfo(cost, todayISO);
        return info.diffDays >= 0 && info.diffDays <= 15;
      }
      if (filterTab === 'a_vencer') return !cost.is_paid && cost.due_date >= todayISO;
      return true;
    });
    return sortFixedCostsByUrgency(filtered, todayISO);
  }, [typeScopedPeriodCosts, filterTab, searchQuery, todayISO]);

  const tabCounts = useMemo(() => {
    let overdue = 0;
    let dueSoon15 = 0;
    let upcoming = 0;
    let paid = 0;
    for (const c of typeScopedPeriodCosts) {
      if (c.is_paid) {
        paid += 1;
      } else if (c.due_date < todayISO) {
        overdue += 1;
      } else {
        upcoming += 1;
        const info = getDueStatusInfo(c, todayISO);
        if (info.diffDays >= 0 && info.diffDays <= 15) {
          dueSoon15 += 1;
        }
      }
    }
    return {
      todos: typeScopedPeriodCosts.length,
      vencidos: overdue,
      vencimento_proximo: dueSoon15,
      a_vencer: upcoming,
      pagos: paid,
    };
  }, [typeScopedPeriodCosts, todayISO]);

  const defaultModalDueDate = useMemo(() => {
    if (showAllMonths) return todayISO;
    const isCurrentMonth =
      selectedYear === initialParts.year && selectedMonth === initialParts.month;
    if (isCurrentMonth) return todayISO;
    return `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-10`;
  }, [showAllMonths, todayISO, selectedYear, selectedMonth, initialParts.year, initialParts.month]);

  const fortnightSuffix =
    !showAllMonths && fortnightFilter !== 'todos'
      ? fortnightFilter === '1a'
        ? ' · 1ª quinzena (1–15)'
        : ' · 2ª quinzena (16–31)'
      : '';

  const periodLabel = showAllMonths
    ? 'Todos os meses'
    : `${formatMonthYearLabel(selectedYear, selectedMonth)}${fortnightSuffix}`;

  return (
    <>
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 transition-colors print:hidden">
      {/* Minimalist Top Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-slate-100 whitespace-nowrap shrink-0">
              Account Fixed
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[160px] pr-2.5 border-r border-slate-200 dark:border-slate-800">
              {user.username}
            </span>

            <PWAInstallButton />

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={() => setShowPinModal(true)}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title={hasPin ? 'Alterar ou remover PIN' : 'Configurar PIN rápido'}
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {hasPin ? 'PIN ativo' : 'Configurar PIN'}
              </span>
            </button>

            {hasPin && (
              <button
                type="button"
                onClick={onLockWithPin}
                className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                title="Bloquear tela com PIN"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xs:inline">Bloquear</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Sair da conta"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Title, Month Selector & Primary Action */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 sm:hidden">
              Conta: <span className="font-medium text-[#0F172A] dark:text-slate-100">{user.username}</span>
            </p>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#0F172A] dark:text-slate-100">
              Visão Geral
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {showAllMonths
                ? 'Custos fixos e variáveis de todos os períodos'
                : `Custos fixos e variáveis · ${formatMonthYearLabel(selectedYear, selectedMonth)}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Discrete Month / Year Selector */}
            <div className="inline-flex items-center bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white rounded-md transition-colors"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAllMonths(false);
                  setSelectedYear(initialParts.year);
                  setSelectedMonth(initialParts.month);
                }}
                className="px-3 py-1 text-xs font-medium text-[#0F172A] dark:text-slate-100 min-w-[132px] text-center whitespace-nowrap"
                title="Voltar para o mês atual"
              >
                {showAllMonths
                  ? 'Todos os meses'
                  : formatMonthYearLabel(selectedYear, selectedMonth)}
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white rounded-md transition-colors"
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAllMonths((prev) => !prev)}
              className={`h-10 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showAllMonths
                  ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] border-[#0F172A] dark:border-slate-100'
                  : 'bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {showAllMonths ? 'Filtrar por mês' : 'Ver todos'}
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              title="Exportar resumo minimalista para compartilhar ou imprimir"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingCost(null);
                setShowCostModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Novo Lançamento</span>
            </button>
          </div>
        </div>

        {/* Salary Commitment & Monthly Payment Progress */}
        <section
          aria-label="Comprometimento do salário e progresso de pagamentos"
          className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 mb-4"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Salary, VR/VA, 13th Salary (Nov/Dec), Extra Income & Commitment Metric */}
            <div className="lg:pr-6 lg:border-r border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {mealAllowance > 0 || (!showAllMonths && (thirteenthAmount > 0 || extraAmount > 0))
                      ? 'Renda considerada'
                      : 'Salário base mensal'}
                  </span>
                  {!editingSalary && totalMonthlyIncome > 0 && (
                    <span className="text-base font-mono font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                      {formatCurrencyBRL(totalMonthlyIncome)}
                    </span>
                  )}
                </div>

                {!editingSalary && (
                  <button
                    type="button"
                    onClick={handleOpenSalaryEditor}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] dark:text-emerald-400 hover:text-[#166534] dark:hover:text-emerald-300 transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>{salary > 0 ? 'Editar salário' : 'Inserir salário'}</span>
                  </button>
                )}
              </div>

              {/* Monthly composition & quick income actions (VR/VA + 13th in Nov/Dec + Extra in any month) */}
              {!editingSalary && (
                <div className="mb-3 space-y-2">
                  {(mealAllowance > 0 || (!showAllMonths && (thirteenthAmount > 0 || extraAmount > 0))) && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums leading-relaxed">
                      {salary > 0 ? `Base ${formatCurrencyBRL(salary)}` : 'Sem salário base'}
                      {mealAllowance > 0 && ` + VR/VA ${formatCurrencyBRL(mealAllowance)}`}
                      {!showAllMonths && thirteenthAmount > 0 && ` + 13º ${formatCurrencyBRL(thirteenthAmount)}`}
                      {!showAllMonths && extraAmount > 0 &&
                        ` + Extra ${formatCurrencyBRL(extraAmount)}${
                          extraNote ? ` (${extraNote})` : ''
                        }`}
                    </p>
                  )}

                  {!editingMealAllowance && !editingExtra && !editingThirteenth && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                      <button
                        type="button"
                        onClick={handleOpenMealAllowanceEditor}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#15803D] dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
                      >
                        {mealAllowance > 0 ? (
                          <>
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>Editar VR/VA</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Inserir VR/VA</span>
                          </>
                        )}
                      </button>

                      {!showAllMonths && isNovOrDec && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          {includeThirteenth ? (
                            <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-medium text-[#15803D] dark:text-emerald-400">
                                13º ativo:
                              </span>
                              {salary > 0 && (
                                <>
                                  <button
                                    type="button"
                                    disabled={savingThirteenth}
                                    onClick={() =>
                                      void persistThirteenth(
                                        true,
                                        Math.round((salary / 2) * 100) / 100
                                      )
                                    }
                                    className={`px-1.5 py-0.5 rounded border transition-colors ${
                                      Math.abs(thirteenthAmount - salary / 2) < 0.05
                                        ? 'bg-[#F0FDF4] dark:bg-emerald-950/50 border-[#BBF7D0] dark:border-emerald-800 text-[#15803D] dark:text-emerald-300 font-medium'
                                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                                    }`}
                                  >
                                    50%
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingThirteenth}
                                    onClick={() => void persistThirteenth(true, salary)}
                                    className={`px-1.5 py-0.5 rounded border transition-colors ${
                                      Math.abs(thirteenthAmount - salary) < 0.05
                                        ? 'bg-[#F0FDF4] dark:bg-emerald-950/50 border-[#BBF7D0] dark:border-emerald-800 text-[#15803D] dark:text-emerald-300 font-medium'
                                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                                    }`}
                                  >
                                    100%
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                disabled={savingThirteenth}
                                onClick={handleOpenThirteenthEditor}
                                className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 transition-colors"
                              >
                                Valor
                              </button>
                              <button
                                type="button"
                                disabled={savingThirteenth}
                                onClick={() => void persistThirteenth(false, 0)}
                                className="text-slate-400 dark:text-slate-500 hover:text-[#DC2626] dark:hover:text-red-400 transition-colors ml-0.5"
                              >
                                Remover
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={savingThirteenth}
                              onClick={() => void handleToggleThirteenthClick()}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#15803D] dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Incluir 13º salário</span>
                            </button>
                          )}
                        </>
                      )}

                      {!showAllMonths && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={handleOpenExtraEditor}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#15803D] dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
                          >
                            {extraAmount > 0 ? (
                              <>
                                <Pencil className="w-3 h-3" aria-hidden="true" />
                                <span>Editar renda extra</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" aria-hidden="true" />
                                <span>Renda extra no mês</span>
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {editingSalary ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="relative flex-1 min-w-[160px]">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400 font-mono pointer-events-none">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      aria-label="Salário mensal em reais"
                      placeholder="0,00"
                      value={salaryInputDisplay}
                      onChange={(e) => handleSalaryInputChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveSalary();
                        } else if (e.key === 'Escape') {
                          setEditingSalary(false);
                        }
                      }}
                      className="w-full h-9 pl-9 pr-3 text-sm font-mono tabular-nums text-right bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingSalary}
                    onClick={() => void handleSaveSalary()}
                    className="h-9 px-3.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingSalary ? 'Salvando...' : 'Salvar'}
                  </button>
                  <button
                    type="button"
                    disabled={savingSalary}
                    onClick={() => setEditingSalary(false)}
                    className="h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              ) : editingMealAllowance ? (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400 font-mono pointer-events-none">
                        R$
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        aria-label="Valor de vale refeição ou alimentação em reais"
                        placeholder="0,00"
                        value={mealAllowanceInputDisplay}
                        onChange={(e) => setMealAllowanceInputDisplay(formatMoneyInput(e.target.value))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveMealAllowance();
                          } else if (e.key === 'Escape') {
                            setEditingMealAllowance(false);
                          }
                        }}
                        className="w-full h-9 pl-9 pr-3 text-sm font-mono tabular-nums text-right bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={savingMealAllowance}
                      onClick={() => void handleSaveMealAllowance()}
                      className="h-9 px-3.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {savingMealAllowance ? 'Salvando...' : 'Salvar VR/VA'}
                    </button>
                    {mealAllowance > 0 && (
                      <button
                        type="button"
                        disabled={savingMealAllowance}
                        onClick={() => void handleSaveMealAllowance(0)}
                        className="h-9 px-3 text-xs font-medium text-[#DC2626] dark:text-red-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
                      >
                        Remover
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingMealAllowance}
                      onClick={() => setEditingMealAllowance(false)}
                      className="h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gastos da categoria Alimentação serão debitados automaticamente do VR/VA antes de descontar da renda normal.
                  </p>
                </div>
              ) : editingThirteenth ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="relative flex-1 min-w-[150px]">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400 font-mono pointer-events-none">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      aria-label="Valor do 13º salário em reais"
                      placeholder="0,00"
                      value={thirteenthAmountDisplay}
                      onChange={(e) => setThirteenthAmountDisplay(formatMoneyInput(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveThirteenthCustom();
                        } else if (e.key === 'Escape') {
                          setEditingThirteenth(false);
                        }
                      }}
                      className="w-full h-9 pl-9 pr-3 text-sm font-mono tabular-nums text-right bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingThirteenth}
                    onClick={() => void handleSaveThirteenthCustom()}
                    className="h-9 px-3.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingThirteenth ? 'Salvando...' : 'Aplicar 13º'}
                  </button>
                  <button
                    type="button"
                    disabled={savingThirteenth}
                    onClick={() => setEditingThirteenth(false)}
                    className="h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              ) : editingExtra ? (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[140px]">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400 font-mono pointer-events-none">
                        R$
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        aria-label="Valor extra no mês em reais"
                        placeholder="0,00"
                        value={extraAmountDisplay}
                        onChange={(e) => setExtraAmountDisplay(formatMoneyInput(e.target.value))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveExtra();
                          } else if (e.key === 'Escape') {
                            setEditingExtra(false);
                          }
                        }}
                        className="w-full h-9 pl-9 pr-3 text-sm font-mono tabular-nums text-right bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={80}
                      aria-label="Descrição opcional da renda extra"
                      placeholder="Motivo (opcional: bônus, freelance)"
                      value={extraNoteInput}
                      onChange={(e) => setExtraNoteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveExtra();
                        } else if (e.key === 'Escape') {
                          setEditingExtra(false);
                        }
                      }}
                      className="flex-[1.3] min-w-[160px] h-9 px-3 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingExtra}
                      onClick={() => void handleSaveExtra()}
                      className="h-8 px-3 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {savingExtra ? 'Salvando...' : 'Salvar extra'}
                    </button>
                    {extraAmount > 0 && (
                      <button
                        type="button"
                        disabled={savingExtra}
                        onClick={() => void handleSaveExtra(0)}
                        className="h-8 px-3 text-xs font-medium text-[#DC2626] dark:text-red-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-[#FEF2F2] dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
                      >
                        Remover extra
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingExtra}
                      onClick={() => setEditingExtra(false)}
                      className="h-8 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : totalMonthlyIncome > 0 ? (
                (() => {
                  const committedPct = (summary.periodTotal / totalMonthlyIncome) * 100;
                  const fixedPct = (summary.fixedTotal / totalMonthlyIncome) * 100;
                  const variablePct = (summary.variableTotal / totalMonthlyIncome) * 100;
                  const freeBalance = totalMonthlyIncome - summary.periodTotal;
                  const barWidth = Math.min(100, Math.max(0, committedPct));

                  const foodTotal = summary.foodTotal;
                  const nonFoodTotal = Math.max(0, summary.periodTotal - foodTotal);
                  const mealDebited = mealAllowance > 0 ? Math.min(mealAllowance, foodTotal) : 0;
                  const mealRemaining = mealAllowance > 0 ? Math.max(0, mealAllowance - foodTotal) : 0;
                  const foodOverflowToNormal =
                    mealAllowance > 0 ? Math.max(0, foodTotal - mealAllowance) : foodTotal;
                  const normalIncomeFreeBalance =
                    totalNormalIncome - (nonFoodTotal + foodOverflowToNormal);

                  const isOverBudget = committedPct > 100;
                  const isHigh = committedPct > 70 && committedPct <= 90;
                  const isCritical = committedPct > 90;

                  const barColorClass = isCritical
                    ? 'bg-[#DC2626] dark:bg-red-500'
                    : isHigh
                    ? 'bg-[#D97706] dark:bg-amber-500'
                    : 'bg-[#16A34A] dark:bg-emerald-500';

                  const statusTextClass = isCritical
                    ? 'text-[#DC2626] dark:text-red-400'
                    : isHigh
                    ? 'text-[#D97706] dark:text-amber-400'
                    : 'text-[#16A34A] dark:text-emerald-400';

                  const statusLabel = isOverBudget
                    ? 'Acima da renda'
                    : isCritical
                    ? 'Comprometimento crítico'
                    : isHigh
                    ? 'Comprometimento elevado'
                    : 'Dentro do orçamento';

                  return (
                    <>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-2.5">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-semibold tabular-nums ${statusTextClass}`}>
                            {committedPct.toFixed(1).replace('.', ',')}% comprometido
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {statusLabel}
                          </span>
                        </div>

                        <span
                          className={`font-mono font-medium tabular-nums ${
                            freeBalance < 0
                              ? 'text-[#DC2626] dark:text-red-400'
                              : 'text-[#0F172A] dark:text-slate-200'
                          }`}
                        >
                          {freeBalance < 0 ? 'Déficit: ' : 'Saldo livre: '}
                          {formatCurrencyBRL(freeBalance)}
                        </span>
                      </div>

                      {mealAllowance > 0 ? (
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] tabular-nums">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                              <Utensils className="w-3 h-3 text-[#15803D] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                              <span>
                                VR/VA: {formatCurrencyBRL(mealAllowance)}
                                {foodTotal > 0 && ` − Alimentação ${formatCurrencyBRL(mealDebited)}`}
                              </span>
                            </span>
                            <span
                              className={`font-mono font-medium ${
                                foodOverflowToNormal > 0
                                  ? 'text-[#D97706] dark:text-amber-400'
                                  : 'text-[#15803D] dark:text-emerald-400'
                              }`}
                            >
                              {foodOverflowToNormal > 0
                                ? `Excedente ${formatCurrencyBRL(foodOverflowToNormal)} na renda`
                                : `Saldo VR/VA: ${formatCurrencyBRL(mealRemaining)}`}
                            </span>
                          </div>
                          {totalNormalIncome > 0 && (
                            <p className="text-slate-500 dark:text-slate-400">
                              Renda normal ({formatCurrencyBRL(totalNormalIncome)}): livre{' '}
                              <span
                                className={`font-mono font-medium ${
                                  normalIncomeFreeBalance < 0
                                    ? 'text-[#DC2626] dark:text-red-400'
                                    : 'text-[#0F172A] dark:text-slate-200'
                                }`}
                              >
                                {formatCurrencyBRL(normalIncomeFreeBalance)}
                              </span>
                            </p>
                          )}
                        </div>
                      ) : (
                        foodTotal > 0 && (
                          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            Alimentação ({formatCurrencyBRL(foodTotal)}) debitada da renda normal (sem VR/VA)
                          </p>
                        )
                      )}

                      {typeFilter === 'todos' && summary.periodTotal > 0 && (
                        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Fixos: {fixedPct.toFixed(1).replace('.', ',')}% da renda · Variáveis:{' '}
                          {variablePct.toFixed(1).replace('.', ',')}% da renda
                        </p>
                      )}
                    </>
                  );
                })()
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Defina seu salário mensal ou VR/VA para acompanhar o percentual de comprometimento e o saldo livre do mês.
                </p>
              )}
            </div>

            {/* Right: Period Payment Progress */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {!showAllMonths && fortnightFilter !== 'todos'
                      ? fortnightFilter === '1a'
                        ? 'Total (1ª quinzena · 1–15)'
                        : 'Total (2ª quinzena · 16–31)'
                      : 'Total no período'}
                  </span>
                  <span className="text-base font-mono font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {formatCurrencyBRL(summary.periodTotal)}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {summary.paidProgress}% quitado ({formatCurrencyBRL(summary.periodPaidTotal)})
                </span>
              </div>

              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-2.5">
                <div
                  className="h-full bg-[#16A34A] dark:bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${summary.paidProgress}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {typeFilter === 'todos' ? (
                  <span>
                    Fixos {formatCurrencyBRL(summary.fixedTotal)} · Variáveis{' '}
                    {formatCurrencyBRL(summary.variableTotal)}
                  </span>
                ) : (
                  <span>Filtro ativo: {typeFilter === 'fixo' ? 'Custos Fixos' : 'Custos Variáveis'}</span>
                )}
                <span>
                  Restante: {formatCurrencyBRL(Math.max(0, summary.periodTotal - summary.periodPaidTotal))}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Summary Cards */}
        <section
          aria-label="Resumo financeiro"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
        >
          {/* Card 1: Vencidos */}
          <div
            className={`rounded-xl border p-5 transition-colors ${
              summary.overdueCount > 0
                ? 'bg-[#FEF2F2] dark:bg-red-950/30 border-[#FECACA] dark:border-red-900/60'
                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    summary.overdueCount > 0
                      ? 'bg-white dark:bg-red-950/70 text-[#DC2626] dark:text-red-400 border border-[#FECACA] dark:border-red-900/60'
                      : 'bg-[#F8FAFC] dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <span
                  className={`text-xs font-semibold ${
                    summary.overdueCount > 0
                      ? 'text-[#DC2626] dark:text-red-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Vencidos
                </span>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {summary.overdueCount === 1
                  ? '1 conta'
                  : `${summary.overdueCount} contas`}
              </span>
            </div>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
                summary.overdueCount > 0
                  ? 'text-[#DC2626] dark:text-red-400'
                  : 'text-[#0F172A] dark:text-slate-100'
              }`}
            >
              {formatCurrencyBRL(summary.overdueTotal)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {summary.overdueCount > 0
                ? 'Contas pendentes com data anterior a hoje'
                : 'Nenhuma conta em atraso'}
            </p>
          </div>

          {/* Card 2: A Vencer */}
          <div
            className={`rounded-xl border p-5 transition-colors ${
              summary.dueWithin15DaysCount > 0
                ? 'bg-[#FFFBEB] dark:bg-amber-950/30 border-[#FDE68A] dark:border-amber-900/60'
                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    summary.dueWithin15DaysCount > 0
                      ? 'bg-white dark:bg-amber-950/70 text-[#D97706] dark:text-amber-400 border border-[#FDE68A] dark:border-amber-900/60'
                      : 'bg-[#F8FAFC] dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <span
                  className={`text-xs font-semibold ${
                    summary.dueWithin15DaysCount > 0
                      ? 'text-[#D97706] dark:text-amber-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  A Vencer
                </span>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {summary.upcomingCount === 1
                  ? '1 conta'
                  : `${summary.upcomingCount} contas`}
              </span>
            </div>
            <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-slate-100">
              {formatCurrencyBRL(summary.upcomingTotal)}
            </p>
            <p
              className={`mt-1.5 text-xs ${
                summary.dueWithin15DaysCount > 0
                  ? 'text-[#D97706] dark:text-amber-400 font-medium'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {summary.dueWithin15DaysCount > 0
                ? `${summary.dueWithin15DaysCount} ${
                    summary.dueWithin15DaysCount === 1
                      ? 'vence em até 15 dias'
                      : 'vencem em até 15 dias'
                  } (${formatCurrencyBRL(summary.dueWithin15DaysTotal)})`
                : 'Nenhuma vence nos próximos 15 dias'}
            </p>
          </div>

          {/* Card 3: Pagos no Mês */}
          <div
            className={`rounded-xl border p-5 transition-colors ${
              summary.paidMonthCount > 0
                ? 'bg-[#F0FDF4] dark:bg-emerald-950/30 border-[#BBF7D0] dark:border-emerald-900/60'
                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    summary.paidMonthCount > 0
                      ? 'bg-white dark:bg-emerald-950/70 text-[#16A34A] dark:text-emerald-400 border border-[#BBF7D0] dark:border-emerald-900/60'
                      : 'bg-[#F8FAFC] dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <span
                  className={`text-xs font-semibold ${
                    summary.paidMonthCount > 0
                      ? 'text-[#16A34A] dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pagos no Mês
                </span>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {summary.paidMonthCount === 1
                  ? '1 conta'
                  : `${summary.paidMonthCount} contas`}
              </span>
            </div>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
                summary.paidMonthCount > 0
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : 'text-[#0F172A] dark:text-slate-100'
              }`}
            >
              {formatCurrencyBRL(summary.paidMonthTotal)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {showAllMonths
                ? `Quitadas em ${formatMonthYearLabel(initialParts.year, initialParts.month)}`
                : `Quitadas em ${formatMonthYearLabel(selectedYear, selectedMonth)}`}
            </p>
          </div>
        </section>

        {/* Notice if there are overdue bills in other months */}
        {outsideOverdueCount > 0 && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FECACA] dark:border-red-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#DC2626] dark:text-red-400 font-medium">
              Você tem {outsideOverdueCount}{' '}
              {outsideOverdueCount === 1
                ? 'conta vencida em outro mês'
                : 'contas vencidas em outros meses'}
              .
            </span>
            <button
              type="button"
              onClick={() => {
                setShowAllMonths(true);
                setFilterTab('vencidos');
              }}
              className="font-semibold text-[#DC2626] dark:text-red-400 underline underline-offset-4 hover:opacity-80 whitespace-nowrap"
            >
              Visualizar vencidas
            </button>
          </div>
        )}

        {/* 2-Column Workspace (Main Ledger + Chart & Insights Sidebar) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Filters + Search + Ledger List + Monthly Recharts Bar Chart */}
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-4">
              <div className="flex flex-col gap-2.5">
                {/* Row 1: Status Filter Tabs + Search */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div
                    className="flex items-center gap-1 p-1 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto"
                    role="tablist"
                    aria-label="Filtrar contas por situação"
                  >
                    {(
                      [
                        { id: 'todos', label: 'Todos', count: tabCounts.todos },
                        { id: 'vencidos', label: 'Vencidos', count: tabCounts.vencidos },
                        {
                          id: 'vencimento_proximo',
                          label: 'Próx. 15 dias',
                          count: tabCounts.vencimento_proximo,
                        },
                        { id: 'a_vencer', label: 'A Vencer', count: tabCounts.a_vencer },
                        { id: 'pagos', label: 'Pagos', count: tabCounts.pagos },
                      ] as const
                    ).map((tab) => {
                      const active = filterTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setFilterTab(tab.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                            active
                              ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A]'
                              : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                          }`}
                        >
                          {tab.label} ({tab.count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative w-full sm:w-48 shrink-0">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar..."
                      aria-label="Buscar conta por nome ou categoria"
                      className="w-full h-9 pl-8 pr-3 text-xs bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#15803D] dark:focus:border-emerald-500 transition-colors"
                    />
                  </div>
                </div>

                {/* Row 2: Type Filter (Tudo / Fixos / Variáveis) + Fortnight Filter (1–15 / 16–31) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-0.5 p-1 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg shrink-0"
                    role="group"
                    aria-label="Filtrar por tipo de custo"
                  >
                    {(
                      [
                        { id: 'todos', label: 'Tudo' },
                        { id: 'fixo', label: 'Fixos' },
                        { id: 'variavel', label: 'Variáveis' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTypeFilter(t.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          typeFilter === t.id
                            ? 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100'
                            : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {!showAllMonths && (
                    <div
                      className="flex items-center gap-0.5 p-1 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg shrink-0"
                      role="group"
                      aria-label="Filtrar por quinzena de pagamento (dias 15 e 30)"
                    >
                      {(
                        [
                          { id: 'todos', label: 'Mês todo' },
                          { id: '1a', label: 'Dias 1–15' },
                          { id: '2a', label: 'Dias 16–31' },
                        ] as const
                      ).map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setFortnightFilter(q.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                            fortnightFilter === q.id
                              ? 'bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-100'
                              : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {loadError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-[#FEF2F2] dark:bg-red-950/35 border border-[#FECACA] dark:border-red-900/60 text-sm text-[#DC2626] dark:text-red-400"
                >
                  {loadError}
                </div>
              )}

              {/* Ledger List */}
              {loading ? (
                <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                  {[1, 2, 3, 4].map((skeleton) => (
                    <div
                      key={skeleton}
                      className="p-4 sm:px-5 sm:py-4 flex items-center justify-between gap-4 animate-pulse"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-40 bg-slate-100 dark:bg-slate-800 rounded" />
                        <div className="h-3 w-56 bg-slate-100 dark:bg-slate-800 rounded" />
                      </div>
                      <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredAndSortedCosts.length === 0 ? (
                <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-14 text-center">
                  <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                    {typeScopedPeriodCosts.length === 0
                      ? 'Nenhum lançamento registrado para este período.'
                      : 'Nenhuma conta encontrada neste filtro.'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {typeScopedPeriodCosts.length === 0
                      ? 'Adicione seus custos fixos ou variáveis para acompanhar os prazos e gastos.'
                      : 'Altere o filtro acima, limpe a busca ou navegue entre os meses.'}
                  </p>
                  {typeScopedPeriodCosts.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCost(null);
                        setShowCostModal(true);
                      }}
                      className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Novo lançamento</span>
                    </button>
                  )}
                </div>
              ) : (
                <ul className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {filteredAndSortedCosts.map((cost) => {
                    const dueInfo = getDueStatusInfo(cost, todayISO);
                    const isRowBusy = busyRowId === cost.id;
                    const isConfirmingDelete = confirmDeleteId === cost.id;
                    const recurring = isCostRecurring(cost);
                    const freqLabel = getFrequencyLabel(cost.frequency ?? 'mensal');
                    const resolvedType = getCostType(cost);

                    const statusColorClass =
                      dueInfo.status === 'overdue'
                        ? 'text-[#DC2626] dark:text-red-400 font-medium'
                        : dueInfo.status === 'due_soon'
                        ? 'text-[#D97706] dark:text-amber-400 font-medium'
                        : dueInfo.status === 'paid'
                        ? 'text-[#16A34A] dark:text-emerald-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400';

                    return (
                      <li
                        key={cost.id}
                        className={`px-4 sm:px-5 py-4 transition-colors hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 ${
                          cost.is_paid
                            ? 'bg-[#F8FAFC]/50 dark:bg-slate-900/40'
                            : 'bg-white dark:bg-[#0F172A]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                          {/* Left: Category Icon + Title + Unboxed Metadata */}
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                              <CategoryIcon category={cost.category} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-[15px] font-medium truncate ${
                                  cost.is_paid
                                    ? 'text-slate-500 dark:text-slate-500 line-through decoration-slate-300 dark:decoration-slate-700'
                                    : 'text-[#0F172A] dark:text-slate-100'
                                }`}
                              >
                                {cost.description}
                              </p>

                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                <span className="text-slate-600 dark:text-slate-300">
                                  {cost.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {resolvedType === 'variavel' ? 'Variável' : 'Fixo'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    recurring
                                      ? 'text-[#0F172A] dark:text-slate-200 font-medium'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }
                                >
                                  {recurring ? `Recorrente (${freqLabel})` : 'Única'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDateBR(cost.due_date)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className={statusColorClass}>{dueInfo.label}</span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Amount + Quick Actions */}
                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                            <span
                              className={`text-[15px] font-mono font-semibold tabular-nums text-right ${
                                cost.is_paid
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-[#0F172A] dark:text-slate-100'
                              }`}
                            >
                              {formatCurrencyBRL(cost.amount)}
                            </span>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleDelete(cost.id)}
                                  className="h-9 px-3 text-xs font-medium text-white bg-[#DC2626] rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-9 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleTogglePaidClick(cost)}
                                  title={
                                    cost.is_paid
                                      ? 'Marcar como pendente'
                                      : 'Marcar como pago'
                                  }
                                  className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                                    cost.is_paid
                                      ? 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                                      : 'bg-white dark:bg-emerald-950/30 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-900/60 hover:bg-[#F0FDF4] dark:hover:bg-emerald-950/60'
                                  }`}
                                >
                                  {cost.is_paid ? (
                                    <>
                                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Reabrir</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Pagar</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleToggleRowRecurring(cost)}
                                  aria-label={
                                    recurring
                                      ? `Desativar pagamento recorrente de ${cost.description}`
                                      : `Deixar ${cost.description} recorrente`
                                  }
                                  aria-pressed={recurring}
                                  title={
                                    recurring
                                      ? 'Recorrente ativo (clique para desativar)'
                                      : 'Deixar recorrente'
                                  }
                                  className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
                                    recurring
                                      ? 'bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#15803D] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-900/60 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/70'
                                      : 'bg-white dark:bg-transparent text-slate-400 dark:text-slate-500 border-transparent hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <Repeat className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => {
                                    setEditingCost(cost);
                                    setShowCostModal(true);
                                  }}
                                  aria-label={`Editar ${cost.description}`}
                                  title="Editar"
                                  className="h-9 w-9 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => setConfirmDeleteId(cost.id)}
                                  aria-label={`Excluir ${cost.description}`}
                                  title="Excluir"
                                  className="h-9 w-9 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Recharts Monthly Bar Chart Comparing Expenses by Category */}
            <CategoryMonthlyChart
              costs={costs}
              selectedYear={selectedYear}
              selectedMonth={selectedMonth}
              theme={theme}
            />
          </div>

          {/* Right 4 Cols: Category Distribution & Recurring Summary */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 mb-1">
                Distribuição por categoria
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Peso de cada categoria no período selecionado
              </p>

              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
                  Sem lançamentos no período.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {categoryBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#0F172A] dark:text-slate-200">
                          {item.category}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {formatCurrencyBRL(item.amount)} ({item.percent}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F172A] dark:bg-slate-200 rounded-full transition-all duration-300"
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Pagamentos recorrentes
                </h2>
                <Repeat className="w-4 h-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                Contas marcadas como recorrentes renovam o próximo ciclo ao serem pagas.
              </p>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {recurringSummary.count}{' '}
                  {recurringSummary.count === 1 ? 'conta ativa' : 'contas ativas'}
                </span>
                <span className="text-base font-mono font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {formatCurrencyBRL(recurringSummary.total)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Subtle Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] text-xs font-medium px-4 py-3 rounded-xl shadow-sm flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 dark:text-slate-600 hover:text-white dark:hover:text-[#0F172A] transition-colors whitespace-nowrap"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showCostModal && (
        <FixedCostModal
          initialData={editingCost}
          defaultDueDate={defaultModalDueDate}
          onClose={() => {
            setShowCostModal(false);
            setEditingCost(null);
          }}
          onSave={handleSaveCost}
        />
      )}

      {/* PIN Setup Modal */}
      {showPinModal && (
        <PinSetupModal
          userId={user.id}
          hasPin={hasPin}
          onClose={() => setShowPinModal(false)}
          onPinUpdated={(enabled) => setHasPin(enabled)}
        />
      )}

      {/* Monthly/Frequency Recurrence Confirmation Modal */}
      {pendingRecurrenceCost && (
        <RecurrenceConfirmModal
          cost={pendingRecurrenceCost}
          loading={recurrenceLoading}
          onConfirmGenerateNext={handleConfirmGenerateNext}
          onMarkOnlyPaid={handleMarkOnlyPaid}
          onCancel={() => {
            if (!recurrenceLoading) setPendingRecurrenceCost(null);
          }}
        />
      )}

      {/* Duplicate Detection Pop-up */}
      {duplicateNotice && (
        <DuplicateNoticeModal
          notice={duplicateNotice}
          onClose={() => setDuplicateNotice(null)}
        />
      )}
      </div>

      {/* Minimalist Export Modal (outside print:hidden so print layout renders cleanly) */}
      {showExportModal && (
        <ExportModal
          periodLabel={periodLabel}
          periodSlug={showAllMonths ? 'todos' : selectedPeriodPrefix}
          typeFilter={typeFilter}
          costs={sortFixedCostsByUrgency(typeScopedPeriodCosts, todayISO)}
          allCosts={costs}
          referenceYear={showAllMonths ? initialParts.year : selectedYear}
          referenceMonth={showAllMonths ? initialParts.month : selectedMonth}
          todayISO={todayISO}
          baseSalary={salary}
          mealAllowance={mealAllowance}
          thirteenthAmount={thirteenthAmount}
          extraAmount={extraAmount}
          extraNote={extraNote}
          onClose={() => setShowExportModal(false)}
          onExported={showToast}
        />
      )}
    </>
  );
}
