"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, Wallet, BookOpen, Tags, ChartNoAxesCombined, CalendarDays,
  Target, FileText, Settings, Plus, Search, Download, Upload, Moon, Sun,
  Trash2, Pencil, X, LockKeyhole, Menu, CircleHelp,
ShieldCheck, RotateCcw, Crown
} from "lucide-react";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import {
  getMonthlyTotals,
  getExpenseForecast,
  getFinancialInsights,
  getBudgetAlerts,
  calculateRollover,
  getBudgetForecastStatus,
  getCategoryBudgetForecast,
  calculateSavingsPlan,
  getDebtPayoffOrder,
} from "@/lib/finance-engine";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { saveCloudData } from "@/lib/cloud-sync";

type Tx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  description: string;
  date: string;
  recurringExpenseId?: string;
  recurringDueDate?: string;
  subscriptionId?: string;
  subscriptionRenewalDate?: string;
};
type Plan = { income: string; fixedExpenses: string; savingsTarget: string };
type Goal = { id: string; name: string; target: number; saved: number };
type RecurringExpense = {
  id: string;
  name: string;
  amount: number;
  category: string;
  frequency: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
  nextDate: string;
  reminderDays: number;
  active: boolean;
};

type Debt = {
  id: string;
  name: string;
  debtType: "loan" | "credit-card" | "other";
  principal: number;
  balance: number;
  interestRate: number;
  monthlyPayment: number;
  startDate: string;
};

type SavingsMilestone = {
  id: string;
  amount: number;
  completed: boolean;
};
type ExtendedGoal = Goal & {
  deadline?: string;
  milestones?: SavingsMilestone[];
  monthlyContribution?: number;
  targetDate?: string;
};

type BudgetAlertSettings = {
  enabled: boolean;
  thresholds: number[];
};
type Review = { unnecessary: string; improvement: string };
type MonthlyReview = { best: string; challenge: string; lesson: string; nextGoal: string };
type Subscription = {
  id: string;
  name: string;
  amount: number;
  category: string;
  billingCycle: "monthly" | "yearly";
  nextRenewalDate: string;
  reminderDays: number;
  status: "active" | "paused" | "cancelled";
};
type Data = {
  transactions: Tx[];
  plan: Plan;
  budgets: Record<string, string>;
  goals: ExtendedGoal[];
  dailyReflection: Record<string, string>;
  weekly: Record<string, Review>;
  monthly: Record<string, MonthlyReview>;
  recurringExpenses: RecurringExpense[];
  subscriptions: Subscription[];
  debts: Debt[];
  budgetAlertSettings: BudgetAlertSettings;
  rolloverBudgets: Record<string, number>;
};
type Theme = "light" | "dark";


const KEY = "spendwiseDataV1";
const OLD_KEYS = {
  transactions: "spendwiseTransactions", plan: "spendwisePlan", goal: "spendwiseGoal",
  budgets: "spendwiseCategoryBudget", reflection: "spendwiseReflection",
  weekly: "spendwiseWeeklyReviews", monthly: "spendwiseMonthlyReviews"
};
const CATEGORIES = [
  { name: "Needs", emoji: "🏠", description: "Essentials and necessities", color: "#14532D" },
  { name: "Wants", emoji: "🛍️", description: "Lifestyle and enjoyment", color: "#9A4D0B" },
  { name: "Culture", emoji: "📚", description: "Learning and growth", color: "#123E8A" },
  { name: "Unexpected", emoji: "⚡", description: "Unplanned expenses", color: "#8B1E24" }
];
const INCOME_CATEGORIES = ["Salary", "Business", "Investment", "Gift", "Other"];
const NAV = [
  ["Dashboard", LayoutDashboard], ["Transactions", Wallet], ["Monthly Plan", BookOpen],
  ["Categories & Budgets", Tags], ["Analytics", ChartNoAxesCombined], ["Weekly Review", CalendarDays],
  ["Monthly Reflection", CircleHelp], ["Savings Goals", Target],
["Recurring Bills", CalendarDays],
["Subscription Tracker", RotateCcw],
["Financial Calendar", CalendarDays],
["Debt Planner", Wallet],
["Reports", FileText], ["Premium", Crown], ["Settings", Settings]
] as const;
const emptyData: Data = {
  transactions: [],
  plan: {
    income: "",
    fixedExpenses: "",
    savingsTarget: ""
  },
  budgets: {
    Needs: "5000",
    Wants: "2000",
    Culture: "1000",
    Unexpected: "1000"
  },
  goals: [],
  dailyReflection: {},
  weekly: {},
  monthly: {},
  recurringExpenses: [],
  subscriptions: [],
  debts: [],
  budgetAlertSettings: {
    enabled: true,
    thresholds: [75, 90, 100]
  },
  rolloverBudgets: {}
};
function hasLocalFinanceData(value: Data): boolean {
  return (
    value.transactions.length > 0 ||
    Boolean(
      value.plan.income ||
      value.plan.fixedExpenses ||
      value.plan.savingsTarget
    ) ||
    JSON.stringify(value.budgets) !== JSON.stringify(emptyData.budgets) ||
    value.goals.length > 0 ||
    Object.keys(value.dailyReflection).length > 0 ||
    Object.keys(value.weekly).length > 0 ||
    Object.keys(value.monthly).length > 0 ||
    value.recurringExpenses.length > 0 ||
    value.subscriptions.length > 0 ||
    value.debts.length > 0 ||
    Object.keys(value.rolloverBudgets).length > 0
  );
}
const today = () => {
  const d = new Date(); const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
};
function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  return {
    firstDay,
    totalDays,
    days: Array.from({ length: totalDays }, (_, index) => index + 1),
  };
}
function advanceRecurringDate(
  date: string,
  frequency: RecurringExpense["frequency"]
): string {
  const [year, month, day] = date.split("-").map(Number);

  if (frequency === "daily" || frequency === "weekly") {
    const next = new Date(year, month - 1, day, 12);

    next.setDate(
      next.getDate() + (frequency === "daily" ? 1 : 7)
    );

    return [
      next.getFullYear(),
      String(next.getMonth() + 1).padStart(2, "0"),
      String(next.getDate()).padStart(2, "0"),
    ].join("-");
  }

  const monthsToAdd =
    frequency === "monthly" ? 1 :
    frequency === "quarterly" ? 3 : 12;

  const targetMonth = month - 1 + monthsToAdd;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;

  const lastDay = new Date(
    targetYear,
    normalizedMonth + 1,
    0
  ).getDate();

  const nextDay = Math.min(day, lastDay);

  return [
    targetYear,
    String(normalizedMonth + 1).padStart(2, "0"),
    String(nextDay).padStart(2, "0"),
  ].join("-");
}
const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(n) ? n : 0);
const monthKey = (d: string) => d.slice(0, 7);
const monthName = (m: string) => m ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(Number(m.slice(0,4)), Number(m.slice(5,7))-1, 1)) : "";
const safeNumber = (v: string) => Math.max(0, Number(v) || 0);
const id = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Older versions may contain everyday categories such as Food or Rent.
// This keeps those transactions visible in the four Kakeibo budget groups.
function kakeiboGroup(category: string) {
  const value = category.trim().toLowerCase();
  if (CATEGORIES.some(c => c.name.toLowerCase() === value)) {
    return CATEGORIES.find(c => c.name.toLowerCase() === value)!.name;
  }
  if (["food", "groceries", "rent", "utilities", "transport", "medical", "health", "bills", "fuel", "household", "education fees"].includes(value)) return "Needs";
  if (["shopping", "entertainment", "restaurant", "restaurants", "dining", "travel", "subscription", "subscriptions", "games"].includes(value)) return "Wants";
  if (["books", "course", "courses", "hobby", "hobbies", "learning", "museum"].includes(value)) return "Culture";
  return "Unexpected";
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}
function CashMark({ size = 24 }: { size?: number }) {
  return (
    <img
      src="/cash-stack.png"
      alt="Stack of cash"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        display: "block",
      }}
    />
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
function Stat({ label, value, hint, tone = "green" }: { label: string; value: string; hint: string; tone?: string }) {
  return <Panel><p className="muted text-sm">{label}</p><p className={`stat-value ${tone}`}>{value}</p><p className="muted text-xs">{hint}</p></Panel>;
}

export default function Home() {
  const [data, setData] = useState<Data>(emptyData);
  const [ready, setReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
  "idle" | "syncing" | "synced" | "offline" | "conflict" | "error"
>("idle");

const [cloudUpdatedAt, setCloudUpdatedAt] = useState<string | null>(null);

const [cloudSyncEnabled, setCloudSyncEnabled] = useState(false);
const [cloudInitialLoadComplete, setCloudInitialLoadComplete] = useState(false);
const cloudUserIdRef = useRef<string | null>(null);
const cloudInitialComparisonDoneRef = useRef(false);
const cloudLastSavedDataRef = useRef<string | null>(null);
const cloudSaveInProgressRef = useRef(false);
const cloudCanSaveRef = useRef(false);
const cloudDataRef = useRef<Data>(emptyData);
const cloudUpdatedAtRef = useRef<string | null>(null);
const [cloudSaveRevision, setCloudSaveRevision] = useState(0);
const [cloudRemoteData, setCloudRemoteData] = useState<Data | null>(null);
const [premiumAccess, setPremiumAccess] = useState(false);
const [premiumPlan, setPremiumPlan] = useState<string | null>(null);
const [premiumPeriodEnd, setPremiumPeriodEnd] = useState<string | null>(null);
  const [page, setPage] = useState<string>("Dashboard");
  const [month, setMonth] = useState("");
  const [theme, setTheme] = useState<Theme>("light");
  const [showWelcome, setShowWelcome] = useState(false);
  const [pin, setPin] = useState("");
  const [pinDraft, setPinDraft] = useState("");
  const [pinEntry, setPinEntry] = useState("");
  const [unlocked, setUnlocked] = useState(true);
  const [pinError, setPinError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState("newest");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [tx, setTx] = useState<Tx>({ id: "", type: "expense", amount: 0, category: "Needs", description: "", date: "" });
  const [goalDraft, setGoalDraft] = useState({
  name: "",
  target: "",
  deadline: "",
  monthlyContribution: "",
});
  const [recurringDraft, setRecurringDraft] = useState<RecurringExpense>({
    id: "", name: "", amount: 0, category: "Needs", frequency: "monthly",
    nextDate: today(), reminderDays: 3, active: true
  });
  const [subscriptionDraft, setSubscriptionDraft] = useState<Subscription>({
  id: "",
  name: "",
  amount: 0,
  category: "Wants",
  billingCycle: "monthly",
  nextRenewalDate: today(),
  reminderDays: 3,
  status: "active",
});
const [calendarMonth, setCalendarMonth] = useState(() => {
  const current = new Date();
  return {
    year: current.getFullYear(),
    month: current.getMonth(),
  };
});
const [selectedCalendarDate, setSelectedCalendarDate] = useState(today());
  const [debtStrategy, setDebtStrategy] = useState<"snowball" | "avalanche">("snowball");
  const [debtDraft, setDebtDraft] = useState<Debt>({
    id: "", name: "", debtType: "loan", principal: 0, balance: 0,
    interestRate: 0, monthlyPayment: 0, startDate: today()
  });
  const [weeklyOffset, setWeeklyOffset] = useState(0);
  const restoreRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const now = today(); setMonth(monthKey(now));
    try {
      const savedTheme = localStorage.getItem("spendwiseTheme") as Theme | null;
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      const savedPin = localStorage.getItem("spendwisePin") || "";
      setPin(savedPin); setUnlocked(!savedPin);
      const welcome = localStorage.getItem("spendwiseOnboardingComplete");
      setShowWelcome(!welcome);
      const current = localStorage.getItem(KEY);
      if (current) {
        const parsed = JSON.parse(current) as Partial<Data>;
        setData({ ...emptyData, ...parsed, budgets: { ...emptyData.budgets, ...(parsed.budgets || {}) }, goals: (parsed.goals || []).map(g=>({...g,milestones:g.milestones||[]})), recurringExpenses: parsed.recurringExpenses || [],subscriptions: parsed.subscriptions || [], debts: parsed.debts || [], budgetAlertSettings: { ...emptyData.budgetAlertSettings, ...(parsed.budgetAlertSettings || {}) }, rolloverBudgets: parsed.rolloverBudgets || {} });
      } else {
        const oldTx = JSON.parse(localStorage.getItem(OLD_KEYS.transactions) || "[]");
        const oldPlan = JSON.parse(localStorage.getItem(OLD_KEYS.plan) || JSON.stringify(emptyData.plan));
        const oldGoal = JSON.parse(localStorage.getItem(OLD_KEYS.goal) || "null");
        const oldBudgets = JSON.parse(localStorage.getItem(OLD_KEYS.budgets) || "{}");
        const oldReflection = JSON.parse(localStorage.getItem(OLD_KEYS.reflection) || "{}");
        const oldWeekly = JSON.parse(localStorage.getItem(OLD_KEYS.weekly) || "{}");
        const oldMonthly = JSON.parse(localStorage.getItem(OLD_KEYS.monthly) || "{}");
        const migrated: Data = {
          ...emptyData,
          transactions: Array.isArray(oldTx) ? oldTx : [],
          plan: { ...emptyData.plan, ...oldPlan },
          budgets: { ...emptyData.budgets, ...oldBudgets },
          goals: oldGoal ? [{ id: id(), name: oldGoal.name || "My Savings Goal", target: safeNumber(String(oldGoal.target || "0")), saved: safeNumber(String(oldGoal.saved || "0")) }] : [],
          dailyReflection: oldReflection || {}, weekly: oldWeekly || {}, monthly: oldMonthly || {}
        };
        setData(migrated);
      }
    } catch (e) { console.error("SpendWise data could not be loaded", e); }
    setReady(true);
  }, []);
  useEffect(() => {
  if (!ready) return;

  let cancelled = false;
  cloudInitialComparisonDoneRef.current = false;
  cloudCanSaveRef.current = false;
  cloudLastSavedDataRef.current = null;
  cloudUpdatedAtRef.current = null;
  setCloudInitialLoadComplete(false);
  setCloudSyncEnabled(false);

  async function loadCloudData() {
    try {
      setCloudSyncStatus("syncing");

      const supabase = createSupabaseClient();

      const {
  data: { user },
} = await supabase.auth.getUser();

if (!user) {
        if (!cancelled) {
          cloudUserIdRef.current = null;
          cloudCanSaveRef.current = false;
          cloudUpdatedAtRef.current = null;
          setCloudSyncEnabled(false);
          setCloudSyncStatus("idle");
          setCloudInitialLoadComplete(true);
        }
        return;
      }

    const response = await fetch("/api/cloud-sync", {
  method: "GET",
  credentials: "same-origin",
  cache: "no-store",
});

const result = await response.json().catch(() => ({}));

if (!response.ok) {
  throw new Error(
    result.error || `Cloud backup failed (${response.status})`
  );
}

      if (cancelled) return;

      cloudUserIdRef.current = user.id;
      setCloudSyncEnabled(true);
      cloudUpdatedAtRef.current = result.updatedAt ?? null;
      setCloudUpdatedAt(result.updatedAt ?? null);
      setCloudRemoteData(result.data ?? null);
      setCloudSyncStatus("synced");
      setCloudInitialLoadComplete(true);
    } catch (error) {
      console.error("SpendWise cloud sync could not load", error);

      if (!cancelled) {
        setCloudSyncStatus("offline");
        setCloudInitialLoadComplete(true);
      }
    }
  }

  loadCloudData();

  return () => {
    cancelled = true;
  };
}, [ready]);

useEffect(() => {
  if (!ready) return;
  let cancelled = false;

  async function loadPremiumStatus() {
    try {
      const response = await fetch("/api/payments/status", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load Premium status.");
      if (!cancelled) {
        setPremiumAccess(Boolean(result.active));
        setPremiumPlan(result.plan ?? null);
        setPremiumPeriodEnd(result.currentPeriodEnd ?? null);
      }
    } catch (error) {
      console.error("SpendWise Premium status could not load", error);
    }
  }

  loadPremiumStatus();
  return () => { cancelled = true; };
}, [ready]);

useEffect(() => {
  if (!cloudInitialLoadComplete || !cloudSyncEnabled) return;
  if (cloudInitialComparisonDoneRef.current) return;

  cloudInitialComparisonDoneRef.current = true;

  if (cloudRemoteData === null) {
    // There is no cloud backup yet. The local device may create the first one.
    cloudLastSavedDataRef.current = null;
    cloudCanSaveRef.current = true;
    setCloudSyncStatus("idle");
    return;
  }

  if (!hasLocalFinanceData(data)) {
    const restoredData: Data = {
      ...emptyData,
      ...cloudRemoteData,
      plan: { ...emptyData.plan, ...cloudRemoteData.plan },
      budgets: { ...emptyData.budgets, ...cloudRemoteData.budgets },
      goals: (cloudRemoteData.goals || []).map((goal) => ({
        ...goal,
        milestones: goal.milestones || [],
      })),
      recurringExpenses: cloudRemoteData.recurringExpenses || [],
      subscriptions: cloudRemoteData.subscriptions || [],
      debts: cloudRemoteData.debts || [],
      budgetAlertSettings: {
        ...emptyData.budgetAlertSettings,
        ...(cloudRemoteData.budgetAlertSettings || {}),
      },
      rolloverBudgets: cloudRemoteData.rolloverBudgets || {},
    };

    cloudLastSavedDataRef.current = JSON.stringify(restoredData);
    cloudCanSaveRef.current = true;
    setData(restoredData);
    setCloudSyncStatus("synced");
    return;
  }

  const localSnapshot = JSON.stringify(data);
  const remoteSnapshot = JSON.stringify(cloudRemoteData);

  if (localSnapshot === remoteSnapshot) {
    cloudLastSavedDataRef.current = localSnapshot;
    cloudCanSaveRef.current = true;
    setCloudSyncStatus("synced");
  } else {
    // Never silently overwrite a cloud backup that differs from local data.
    cloudCanSaveRef.current = false;
    setCloudSyncStatus("conflict");
  }
}, [
  cloudInitialLoadComplete,
  cloudSyncEnabled,
  cloudRemoteData,
  data,
]);

useEffect(() => {
  cloudDataRef.current = data;
}, [data]);

useEffect(() => {
  cloudUpdatedAtRef.current = cloudUpdatedAt;
}, [cloudUpdatedAt]);

useEffect(() => {
  if (!ready || !cloudInitialLoadComplete || !cloudSyncEnabled) return;
  if (!cloudCanSaveRef.current) return;

  const snapshot = JSON.stringify(data);
  if (!hasLocalFinanceData(data)) return;
  if (snapshot === cloudLastSavedDataRef.current) return;

  const timeout = window.setTimeout(() => {
    if (cloudSaveInProgressRef.current) return;

    cloudSaveInProgressRef.current = true;
    setCloudSyncStatus("syncing");

    void (async () => {
      try {
        const result = await saveCloudData(
          JSON.parse(snapshot) as Data,
          cloudUpdatedAtRef.current
        );

        cloudUpdatedAtRef.current = result.updatedAt;
        cloudLastSavedDataRef.current = snapshot;
        setCloudUpdatedAt(result.updatedAt);
        setCloudSyncStatus("synced");
      } catch (error) {
        const syncError = error as { code?: number; updatedAt?: string | null };

        if (syncError.code === 409) {
          cloudCanSaveRef.current = false;
          if (syncError.updatedAt !== undefined) {
            cloudUpdatedAtRef.current = syncError.updatedAt;
            setCloudUpdatedAt(syncError.updatedAt);
          }
          setCloudSyncStatus("conflict");
        } else {
          console.error("SpendWise cloud backup could not save", error);
          setCloudSyncStatus("error");
        }
      } finally {
        cloudSaveInProgressRef.current = false;

        // If data changed while the previous upload was running, schedule another pass.
        if (
          cloudCanSaveRef.current &&
          JSON.stringify(cloudDataRef.current) !== cloudLastSavedDataRef.current
        ) {
          setCloudSaveRevision((revision) => revision + 1);
        }
      }
    })();
  }, 900);

  return () => window.clearTimeout(timeout);
}, [
  data,
  ready,
  cloudInitialLoadComplete,
  cloudSyncEnabled,
  cloudSaveRevision,
]);

  useEffect(() => {
  if (!ready) return;

  const cutoffDate = today();

  setData((current) => {
    const updatedTransactions = [...current.transactions];
    let transactionsChanged = false;
    let recurringChanged = false;

    const updatedRecurring = current.recurringExpenses.map((bill) => {
     const validDate =
  /^\d{4}-\d{2}-\d{2}$/.test(bill.nextDate) &&
  !Number.isNaN(new Date(`${bill.nextDate}T12:00:00`).getTime());

if (!bill.active || !validDate || bill.nextDate > cutoffDate) {
  return bill;
}
      let dueDate = bill.nextDate;
      let processedCount = 0;

      while (dueDate <= cutoffDate && processedCount < 500) {
        const alreadyRecorded = updatedTransactions.some(
          (transaction) =>
            transaction.recurringExpenseId === bill.id &&
            transaction.recurringDueDate === dueDate
        );

        if (!alreadyRecorded) {
          updatedTransactions.push({
            id: `recurring-${bill.id}-${dueDate}`,
            type: "expense",
            amount: bill.amount,
            category: bill.category,
            description: `${bill.name} (recurring)`,
            date: dueDate,
            recurringExpenseId: bill.id,
            recurringDueDate: dueDate,
          });

          transactionsChanged = true;
        }

        dueDate = advanceRecurringDate(dueDate, bill.frequency);
        processedCount++;
      }

      if (dueDate !== bill.nextDate) {
        recurringChanged = true;
        return { ...bill, nextDate: dueDate };
      }

      return bill;
    });

    if (!transactionsChanged && !recurringChanged) {
      return current;
    }

    return {
      ...current,
      transactions: updatedTransactions,
      recurringExpenses: updatedRecurring,
    };
  });
}, [ready]);


useEffect(() => {
  if (!ready) return;

  const cutoffDate = today();

  setData((current) => {
    const updatedTransactions = [...current.transactions];
    let transactionsChanged = false;
    let subscriptionsChanged = false;

    const updatedSubscriptions = current.subscriptions.map((subscription) => {
      const validDate =
        /^\d{4}-\d{2}-\d{2}$/.test(subscription.nextRenewalDate) &&
        !Number.isNaN(
          new Date(`${subscription.nextRenewalDate}T12:00:00`).getTime()
        );

      if (
        subscription.status !== "active" ||
        !validDate ||
        subscription.nextRenewalDate > cutoffDate ||
        !Number.isFinite(subscription.amount) ||
        subscription.amount <= 0
      ) {
        return subscription;
      }

      let renewalDate = subscription.nextRenewalDate;
      let processedCount = 0;

      while (renewalDate <= cutoffDate && processedCount < 500) {
        const alreadyRecorded = updatedTransactions.some(
          (transaction) =>
            transaction.subscriptionId === subscription.id &&
            transaction.subscriptionRenewalDate === renewalDate
        );

        if (!alreadyRecorded) {
          updatedTransactions.push({
            id: `subscription-${subscription.id}-${renewalDate}`,
            type: "expense",
            amount: subscription.amount,
            category: subscription.category,
            description: `${subscription.name} subscription`,
            date: renewalDate,
            subscriptionId: subscription.id,
            subscriptionRenewalDate: renewalDate,
          });

          transactionsChanged = true;
        }

        renewalDate = advanceRecurringDate(
          renewalDate,
          subscription.billingCycle
        );

        processedCount++;
      }

      if (renewalDate !== subscription.nextRenewalDate) {
        subscriptionsChanged = true;
        return {
          ...subscription,
          nextRenewalDate: renewalDate,
        };
      }

      return subscription;
    });

    if (!transactionsChanged && !subscriptionsChanged) {
      return current;
    }

    return {
      ...current,
      transactions: updatedTransactions,
      subscriptions: updatedSubscriptions,
    };
  });
}, [ready]);


  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(KEY, JSON.stringify(data));
    localStorage.setItem("spendwiseTheme", theme);
  }, [data, theme, ready]);

  const monthTx = useMemo(() => data.transactions.filter(t => month && monthKey(t.date) === month), [data.transactions, month]);
  const monthlyTotals = getMonthlyTotals(data.transactions, month);

const expenseForecast = getExpenseForecast(data.transactions, month);

const financialInsights = getFinancialInsights(data.transactions, month);

const previousMonthDate = new Date(`${month}-01T12:00:00`);
previousMonthDate.setMonth(previousMonthDate.getMonth() - 1);

const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(
  previousMonthDate.getMonth() + 1
).padStart(2, "0")}`;

const previousMonthlyTotals = getMonthlyTotals(
  data.transactions,
  previousMonthKey
);

const incomeChange = previousMonthlyTotals.income > 0
  ? ((monthlyTotals.income - previousMonthlyTotals.income) / previousMonthlyTotals.income) * 100
  : null;

const expenseChange = previousMonthlyTotals.expenses > 0
  ? ((monthlyTotals.expenses - previousMonthlyTotals.expenses) / previousMonthlyTotals.expenses) * 100
  : null;
  const income = monthTx.filter(t => t.type === "income").reduce((s,t) => s + t.amount, 0);
  const expenses = monthTx.filter(t => t.type === "expense").reduce((s,t) => s + t.amount, 0);
  const balance = income - expenses;
  const planAvailable = safeNumber(data.plan.income) - safeNumber(data.plan.fixedExpenses) - safeNumber(data.plan.savingsTarget);
  const categoryStats = CATEGORIES.map(c => ({
    ...c, total: monthTx.filter(t => t.type === "expense" && kakeiboGroup(t.category) === c.name).reduce((s,t) => s + t.amount, 0),
    budget: safeNumber(data.budgets[c.name] || "0") + (data.rolloverBudgets[`${month}:${c.name}`] || 0),
     baseBudget: safeNumber(data.budgets[c.name] || "0"),
     rollover: data.rolloverBudgets[`${month}:${c.name}`] || 0
  }));
  const filtered = data.transactions.filter(t => {
    const q = query.toLowerCase();
    return (t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
      && (kindFilter === "all" || t.type === kindFilter)
      && (categoryFilter === "all" || t.category === categoryFilter)
      && (!fromDate || t.date >= fromDate) && (!toDate || t.date <= toDate);
  }).sort((a,b) => sort === "newest" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));const smartBudgetAlerts = getBudgetAlerts(
  categoryStats.map(c => ({
    category: c.name,
    budget: c.baseBudget,
    spent: c.total,
    rollover: c.rollover,
  })),
  data.budgetAlertSettings.thresholds
);
const categoryForecasts = categoryStats.map(c =>
  getCategoryBudgetForecast(
    data.transactions,
    c.name,
    month,
    c.baseBudget
  )
);
 




const savingsGoalPlans = data.goals.map(goal => ({
  id: goal.id,
  plan: goal.deadline
    ? calculateSavingsPlan(
        goal.target,
        goal.saved,
        goal.monthlyContribution ?? 0,
        goal.deadline
      )
    : null,
}));

const debtPayoffOrder = getDebtPayoffOrder(
  data.debts,
  debtStrategy
);

const totalDebtBalance = data.debts.reduce(
  (sum, debt) => sum + debt.balance,
  0
);
const activeSubscriptions = data.subscriptions.filter(
  (subscription) => subscription.status === "active"
);

const monthlySubscriptionCost = activeSubscriptions.reduce(
  (total, subscription) =>
    total +
    (subscription.billingCycle === "monthly"
      ? subscription.amount
      : subscription.amount / 12),
  0
);

const annualSubscriptionCost = monthlySubscriptionCost * 12;
const calendarMonthKey = [
  calendarMonth.year,
  String(calendarMonth.month + 1).padStart(2, "0"),
].join("-");

const calendarMonthTransactions = data.transactions.filter(
  transaction => transaction.date.startsWith(calendarMonthKey)
);

const calendarMonthIncome = calendarMonthTransactions
  .filter(transaction => transaction.type === "income")
  .reduce((sum, transaction) => sum + transaction.amount, 0);

const calendarMonthExpenses = calendarMonthTransactions
  .filter(transaction => transaction.type === "expense")
  .reduce((sum, transaction) => sum + transaction.amount, 0);

const calendarMonthNet = calendarMonthIncome - calendarMonthExpenses;
const calendarMonthRenewals = data.subscriptions
  .filter(subscription =>
    subscription.status === "active" &&
    subscription.nextRenewalDate.startsWith(calendarMonthKey)
  )
  .reduce((sum, subscription) => sum + subscription.amount, 0);

const calendarMonthBills = data.recurringExpenses
  .filter(bill =>
    bill.active &&
    bill.nextDate.startsWith(calendarMonthKey)
  )
  .reduce((sum, bill) => sum + bill.amount, 0);
  const calendarActiveDays = new Set([
  ...calendarMonthTransactions.map(transaction => transaction.date),
  ...data.subscriptions
    .filter(s => s.status === "active" && s.nextRenewalDate.startsWith(calendarMonthKey))
    .map(s => s.nextRenewalDate),
  ...data.recurringExpenses
    .filter(b => b.active && b.nextDate.startsWith(calendarMonthKey))
    .map(b => b.nextDate),
]).size;
const calendarEventCount =
  calendarMonthTransactions.length +
  data.subscriptions.filter(
    s => s.status === "active" &&
    s.nextRenewalDate.startsWith(calendarMonthKey)
  ).length +
  data.recurringExpenses.filter(
    b => b.active &&
    b.nextDate.startsWith(calendarMonthKey)
  ).length;
const calendarData = getMonthDays(
  calendarMonth.year,
  calendarMonth.month
);

const calendarMonthName = new Date(
  calendarMonth.year,
  calendarMonth.month,
  1
).toLocaleDateString("en-IN", {
  month: "long",
  year: "numeric",
});

const changeCalendarMonth = (direction: number) => {
  setCalendarMonth(current => {
    const next = new Date(
      current.year,
      current.month + direction,
      1
    );

    return {
      year: next.getFullYear(),
      month: next.getMonth(),
    };
  });
};

  function openNew() {
    setEditing(null); setTx({ id: "", type: "expense", amount: 0, category: "Needs", description: "", date: today() }); setModal(true);
  }
  function saveTx(e: React.FormEvent) {
    e.preventDefault();
    if (!tx.amount || tx.amount <= 0 || !tx.date || !Number.isFinite(tx.amount)) return;
    const clean = { ...tx, id: editing || id(), description: tx.description.trim() || tx.category };
    setData(d => ({ ...d, transactions: editing ? d.transactions.map(x => x.id === editing ? clean : x) : [clean, ...d.transactions] }));
    setModal(false);
  }
  function editTx(t: Tx) { setEditing(t.id); setTx(t); setModal(true); }
  function deleteTx(txId: string) {
    if (confirm("Delete this transaction?")) setData(d => ({ ...d, transactions: d.transactions.filter(t => t.id !== txId) }));
  }
  function exportCsv(items = filtered, filename = "spendwise-transactions") {
    const rows = [["Date","Type","Category","Description","Amount"], ...items.map(t => [t.date,t.type,t.category,t.description,String(t.amount)])];
    const csv = rows.map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `${filename}-${today()}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  function backup() {
    const payload = { app: "SpendWise", version: 1, exportedAt: new Date().toISOString(), data, theme };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `spendwise-backup-${today()}.json`; a.click(); URL.revokeObjectURL(url);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.app !== "SpendWise" || !parsed.data || !Array.isArray(parsed.data.transactions)) throw new Error("This is not a valid SpendWise backup.");
      if (!confirm("Restore this backup? Your current SpendWise data will be replaced.")) return;
      setData({ ...emptyData, ...parsed.data, budgets: { ...emptyData.budgets, ...(parsed.data.budgets || {}) }, goals: (parsed.data.goals || []).map((g: ExtendedGoal)=>({...g,milestones:g.milestones||[]})), recurringExpenses: parsed.data.recurringExpenses || [],subscriptions: parsed.data.subscriptions || [], debts: parsed.data.debts || [], budgetAlertSettings: { ...emptyData.budgetAlertSettings, ...(parsed.data.budgetAlertSettings || {}) }, rolloverBudgets: parsed.data.rolloverBudgets || {} });
      if (parsed.theme === "dark" || parsed.theme === "light") setTheme(parsed.theme);
      alert("Backup restored successfully.");
    } catch (e) { alert(e instanceof Error ? e.message : "Unable to restore this file."); }
    finally { if (restoreRef.current) restoreRef.current.value = ""; }
  }
  function setPinNow() {
    if (!/^\d{4}$/.test(pinDraft)) { setPinError("Enter exactly four digits."); return; }
    localStorage.setItem("spendwisePin", pinDraft); setPin(pinDraft); setUnlocked(true); setPinDraft(""); setPinError("");
  }
  function unlock() {
    if (pinEntry === pin) { setUnlocked(true); setPinEntry(""); setPinError(""); }
    else setPinError("Incorrect PIN. Try again.");
  }
  function removePin() {
    if (!confirm("Remove the SpendWise PIN lock?")) return;
    localStorage.removeItem("spendwisePin"); setPin(""); setUnlocked(true);
  }
  function finishWelcome() { localStorage.setItem("spendwiseOnboardingComplete", "yes"); setShowWelcome(false); }

  const currentWeekStart = (() => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const selectedWeekStart = (() => {
    const d = new Date(`${currentWeekStart}T12:00:00`);
    d.setDate(d.getDate() - weeklyOffset * 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const selectedWeekEnd = (() => {
    const d = new Date(`${selectedWeekStart}T12:00:00`);
    d.setDate(d.getDate() + 6);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const weeklyThrough = weeklyOffset === 0 ? today() : selectedWeekEnd;
  const weeklyItems = data.transactions.filter(t => t.date >= selectedWeekStart && t.date <= weeklyThrough);
  const weeklyIncome = weeklyItems.filter(t => t.type === "income").reduce((s,t) => s+t.amount,0);
  const weeklyExpenses = weeklyItems.filter(t => t.type === "expense").reduce((s,t) => s+t.amount,0);
  const weeklyReview = data.weekly[selectedWeekStart] || { unnecessary: "", improvement: "" };
  const weekLabel = `${new Date(`${selectedWeekStart}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${new Date(`${weeklyThrough}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
  const monthlyReview = data.monthly[month] || { best: "", challenge: "", lesson: "", nextGoal: "" };
  const reportData = categoryStats.map(c => ({ name: c.name, amount: c.total, color: c.color })).filter(item => item.amount > 0);

  const shellClass = `app-shell ${theme === "dark" ? "dark" : ""}`;
  if (!ready) return <main className="loading">Loading SpendWise…</main>;
  if (pin && !unlocked) return <main className={shellClass}><div className="gate"><div className="brand-mark"><CashMark size={24}/></div><h1>SpendWise is locked</h1><p className="muted">Enter your four-digit PIN to continue.</p><input className="control pin-input" type="password" inputMode="numeric" maxLength={4} value={pinEntry} onChange={e=>setPinEntry(e.target.value.replace(/\D/g,""))} onKeyDown={e=>e.key==="Enter"&&unlock()} placeholder="••••"/>{pinError&&<p className="error">{pinError}</p>}<button className="primary wide" onClick={unlock}>Unlock SpendWise</button><p className="muted tiny">This is a local privacy screen, not encryption.</p></div></main>;

  return (
    <main className={shellClass}>
      <div className="app-layout">
        <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
          <div className="brand"><div className="brand-mark"><CashMark size={22}/></div><div><b>SpendWise<span>.</span></b><small>YOUR MONEY JOURNAL</small></div></div>
          <div className="nav-label">WORKSPACE</div>
          <nav>{NAV.map(([label, Icon]) => <button key={label} onClick={()=>{setPage(label);setMobileNav(false)}} className={`nav-item ${page===label?"active":""}`}><Icon size={18}/>{label}</button>)}</nav>
          <div className="sidebar-note"><b>A little reminder</b><p>Be mindful of every purchase. Small choices create big changes.</p><span><CashMark size={36}/></span></div>
        </aside>
        {mobileNav && <button className="scrim" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
        <section className="content">
          <header className="topbar">
            <button className="icon-button mobile-menu" onClick={()=>setMobileNav(v=>!v)} aria-label="Toggle menu"><Menu/></button>
            <div><p className="eyebrow">SPENDWISE / {page.toUpperCase()}</p><h1>{page==="Dashboard"?"Your financial overview":page}</h1><p className="muted">Make every rupee count.</p></div>
            <div className="top-actions"><input className="control month-picker" type="month" aria-label="Select reporting month" value={month} onChange={e=>setMonth(e.target.value)}/><button className="icon-button" onClick={()=>setTheme(t=>t==="light"?"dark":"light")} title="Toggle theme">{theme==="light"?<Moon/>:<Sun/>}</button><button className="primary" onClick={openNew}><Plus size={17}/> Add transaction</button></div>
          </header>

          {page==="Dashboard" && <div className="stack">
            <div className="hero" style={{ position: "relative" }}>
  <div>
    <p className="eyebrow">YOUR MONEY THIS MONTH</p>
    <h2>{money(balance)}</h2>
    <p>Monthly balance after recorded transactions</p>
  </div>
  <div style={{ position: "absolute", right: "45px", top: "35px" }}>
    <CashMark size={130} />
  </div>
  <div className="hero-stats"><div><small>Income</small><b>{money(income)}</b></div><div><small>Expenses</small><b>{money(expenses)}</b></div></div></div>
            <div className="grid three"><Stat label="Monthly income" value={money(income)} hint="Money received this month"/><Stat label="Monthly expenses" value={money(expenses)} hint="Money spent this month" tone="red"/><Stat label="Savings difference" value={money(balance)} hint="Income minus expenses"/></div>
            <div className="grid two">
  <Stat
    label="Subscription renewals"
    value={money(calendarMonthRenewals)}
    hint="Scheduled in this month"
  />
  <Stat
    label="Recurring bills"
    value={money(calendarMonthBills)}
    hint="Next due dates in this month"
  />
</div>
<div className="grid">
  <Stat
    label="Days with financial activity"
    value={`${calendarActiveDays} days`}
    hint={`Out of ${calendarData.totalDays} days in ${calendarMonthName}`}
  />
</div>
<div className="grid">
  <Stat
    label="Total financial events"
    value={String(calendarEventCount)}
    hint={`Events scheduled or recorded in ${calendarMonthName}`}
  />
</div>

{data.budgetAlertSettings.enabled && (
  <Panel>
    <div className="panel-heading">
      <div>
        <h3>Smart Budget Alerts</h3>
        <p className="muted tiny">Your spending warning centre</p>
      </div>
      <span className="pill">
        {smartBudgetAlerts.length} alerts
      </span>
    </div>

    {smartBudgetAlerts.length === 0 ? (
      <p className="muted">
        ✓ All budgets are within your selected limits.
      </p>
    ) : (
      <div className="category-list">
        {smartBudgetAlerts.map(alert => (
          <div key={alert.category}>
            <div className="between">
              <b>{alert.category}</b>
              <b className={alert.level === "over" ? "error" : "muted"}>
                {alert.level === "over"
                  ? "Budget exceeded"
                  : alert.level === "warning"
                  ? "High spending"
                  : "Budget warning"}
              </b>
            </div>
            <div className="between">
              <span className="muted tiny">
  {money(alert.spent)} spent
</span>
<span className="muted tiny">
  {alert.level === "over"
    ? `${money(Math.abs(alert.available))} over budget`
    : `${money(alert.available)} remaining`}
</span>
              <span className="muted tiny">
                {alert.percentUsed.toFixed(0)}% used
              </span>
            </div>
          </div>
        ))}
      </div>
    )}
  </Panel>
)}

<Panel>
  <div className="panel-heading">
    <div>
      <h3>Budget Forecasting</h3>
      <p className="muted tiny">
        Estimated spending by the end of this month
      </p>
    </div>
    <span className="pill">
      {categoryForecasts.filter(c => c.status === "over").length} at risk
    </span>
  </div>

  {categoryForecasts.filter(c => c.budget > 0).length === 0 ? (
    <p className="empty">
      Set category budgets to see your spending forecasts.
    </p>
  ) : (
    <div className="category-list">
      {categoryForecasts
        .filter(c => c.budget > 0)
        .sort((a, b) => b.projectedSpending - a.projectedSpending)
        .map(forecast => (
          <div key={forecast.category}>
            <div className="between">
              <b>{forecast.category}</b>
              <b className={
                forecast.status === "over"
                  ? "error"
                  : forecast.status === "warning"
                  ? "muted"
                  : ""
              }>
                {forecast.status === "over"
                  ? "Projected over budget"
                  : forecast.status === "warning"
                  ? "Approaching budget"
                  : "On track"}
              </b>
            </div>

            <div className="between">
              <span className="muted tiny">
                Spent: {money(forecast.spent)}
              </span>
              <span className="muted tiny">
                Budget: {money(forecast.budget)}
              </span>
            </div>

            <div className="between">
              <span className="muted tiny">
                Projected: {money(forecast.projectedSpending)}
              </span>
              <span className="muted tiny">
                {forecast.projectedDifference >= 0
                  ? `${money(forecast.projectedDifference)} under`
                  : `${money(Math.abs(forecast.projectedDifference))} over`}
              </span>
            </div>
          </div>
        ))}
    </div>
  )}
</Panel>


            <div className="grid two"><Panel><div className="panel-heading"><div><h3>Kakeibo categories</h3><p className="muted tiny">Spending this month</p></div><button className="text-button" onClick={()=>setPage("Categories & Budgets")}>View budgets</button></div><div className="category-list">{categoryStats.map(c=><div key={c.name}><div className="between"><span>{c.emoji} {c.name}</span><b>{money(c.total)}</b></div><div className="progress"><i style={{width:`${expenses?c.total/expenses*100:0}%`,background:c.color}}/></div></div>)}</div></Panel><Panel><h3>Monthly plan</h3><p className="muted tiny">Your planned money allocation</p><div className="metric-list"><div><span>Planned income</span><b>{money(safeNumber(data.plan.income))}</b></div><div><span>Fixed expenses</span><b>{money(safeNumber(data.plan.fixedExpenses))}</b></div><div><span>Savings target</span><b>{money(safeNumber(data.plan.savingsTarget))}</b></div><div className="metric-total"><span>Available to plan</span><b>{money(planAvailable)}</b></div></div><button className="soft wide" onClick={()=>setPage("Monthly Plan")}>Edit monthly plan</button></Panel></div>
            <Panel><div className="panel-heading"><h3>Recent transactions</h3><button className="text-button" onClick={()=>setPage("Transactions")}>View journal →</button></div>{data.transactions.length===0?<p className="empty">No transactions yet. Add your first transaction.</p>:<div className="tx-list">{data.transactions.slice(0,6).map(t=><div className="tx-row" key={t.id}><div><b>{t.description}</b><small>{t.category} · {t.date}</small></div><strong className={t.type==="income"?"green":"red"}>{t.type==="income"?"+":"−"}{money(t.amount)}</strong></div>)}</div>}</Panel>
          </div>}

          {page==="Transactions" && <div className="stack"><Panel><div className="panel-heading"><div><h3>Money journal</h3><p className="muted tiny">Search, filter, edit and export your records.</p></div><button className="soft" onClick={()=>exportCsv()}><Download size={16}/> Export CSV</button></div><div className="filters"><label className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search transactions"/></label><select className="control" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select><select className="control" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="all">All categories</option>{Array.from(new Set([...INCOME_CATEGORIES, ...CATEGORIES.map(c=>c.name), ...data.transactions.map(t=>t.category)])).map(c=><option key={c}>{c}</option>)}</select><select className="control" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select><input className="control" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} aria-label="From date"/><input className="control" type="date" value={toDate} onChange={e=>setToDate(e.target.value)} aria-label="To date"/></div><p className="muted tiny">{filtered.length} matching transactions</p>{filtered.length===0?<p className="empty">No matching transactions.</p>:<div className="tx-list">{filtered.map(t=><div className="tx-row" key={t.id}><div><b>{t.description}</b><small>{t.category} · {t.date}</small></div><div className="row-actions"><strong className={t.type==="income"?"green":"red"}>{t.type==="income"?"+":"−"}{money(t.amount)}</strong><button className="icon-button small" onClick={()=>editTx(t)} title="Edit"><Pencil size={15}/></button><button className="icon-button small danger" onClick={()=>deleteTx(t.id)} title="Delete"><Trash2 size={15}/></button></div></div>)}</div>}</Panel></div>}

          {page==="Monthly Plan" && <div className="stack narrow"><div className="hero compact"><div><p className="eyebrow">MONTHLY MONEY JOURNAL</p><h2>Plan before you spend.</h2><p>Decide how to use your money before the month begins.</p></div></div><Panel><h3>Your monthly budget</h3><div className="form-grid"><Field label="Expected monthly income (₹)"><input className="control" type="number" min="0" value={data.plan.income} onChange={e=>setData(d=>({...d,plan:{...d.plan,income:e.target.value}}))}/></Field><Field label="Fixed monthly expenses (₹)"><input className="control" type="number" min="0" value={data.plan.fixedExpenses} onChange={e=>setData(d=>({...d,plan:{...d.plan,fixedExpenses:e.target.value}}))}/></Field><Field label="Monthly savings target (₹)"><input className="control" type="number" min="0" value={data.plan.savingsTarget} onChange={e=>setData(d=>({...d,plan:{...d.plan,savingsTarget:e.target.value}}))}/></Field></div></Panel><div className="hero compact"><p>Money available for other spending</p><h2>{money(planAvailable)}</h2><small>Income − fixed expenses − savings target</small>{planAvailable<0&&<p className="error">Your planned expenses and savings exceed your income.</p>}</div></div>}

          {page==="Categories & Budgets" && <div className="stack"><div className="grid two">{categoryStats.map(c=>{const left=c.budget-c.total;const pct=c.budget?Math.min(c.total/c.budget*100,100):c.total?100:0;return <Panel key={c.name}><div className="category-title"><span className="category-emoji">{c.emoji}</span><div><h3>{c.name}</h3><p className="muted tiny">{c.description}</p></div></div><h2 className="amount-large">{money(c.total)}</h2><p className="muted tiny">Spent this month</p><div className="progress"><i style={{width:`${pct}%`,background:left<0?"#c77d70":c.color}}/></div><Field label="Monthly budget (₹)"><input className="control" type="number" min="0" value={data.budgets[c.name]||""} onChange={e=>setData(d=>({...d,budgets:{...d.budgets,[c.name]:e.target.value}}))}/></Field><p className={left<0?"error":"muted tiny"}>{left<0?`${money(Math.abs(left))} over budget`:`${money(left)} remaining`}</p><p className="muted tiny">
  Base budget: {money(c.baseBudget)}
</p>

{c.rollover > 0 && (
  <p className="tiny" style={{ color: "#D5A342", fontWeight: 700 }}>
    ↗ Rollover added: {money(c.rollover)}
  </p>
)}
          {(() => {
  const previous = new Date(`${month}-01T12:00:00`);
  previous.setMonth(previous.getMonth() - 1);

  const previousKey = `${previous.getFullYear()}-${String(
    previous.getMonth() + 1
  ).padStart(2, "0")}`;

  const previousBudget =
    c.baseBudget +
    (data.rolloverBudgets[`${previousKey}:${c.name}`] || 0);

  const previousSpent = data.transactions
    .filter(
      t =>
        t.type === "expense" &&
        monthKey(t.date) === previousKey &&
        kakeiboGroup(t.category) === c.name
    )
    .reduce((sum, t) => sum + t.amount, 0);

  const preview = calculateRollover(previousBudget, previousSpent);

  return (
    <p className="muted tiny">
      Available to carry forward: <b>{money(preview)}</b>
    </p>
  );
})()}
          <button className="soft" onClick={()=>{const previous=new Date(`${month}-01T12:00:00`);previous.setMonth(previous.getMonth()-1);const previousKey=`${previous.getFullYear()}-${String(previous.getMonth()+1).padStart(2,"0")}`;const previousBudget =
  safeNumber(data.budgets[c.name] || "0") +
  (data.rolloverBudgets[`${previousKey}:${c.name}`] || 0);

const previousSpent = data.transactions
  .filter(
    t =>
      t.type === "expense" &&
      monthKey(t.date) === previousKey &&
      kakeiboGroup(t.category) === c.name
  )
  .reduce((sum, t) => sum + t.amount, 0);

const carry = calculateRollover(previousBudget, previousSpent);setData(d=>({...d,rolloverBudgets:{...d.rolloverBudgets,[`${month}:${c.name}`]:carry}}))}}>Carry Forward Unused Budget</button></Panel>})}</div><Panel><div className="panel-heading"><h3>Budget alerts</h3><label className="tiny"><input type="checkbox" checked={data.budgetAlertSettings.enabled} onChange={e=>setData(d=>({...d,budgetAlertSettings:{...d.budgetAlertSettings,enabled:e.target.checked}}))}/> Enable alerts</label></div><p className="muted tiny">Choose the spending percentages that should trigger a warning.</p><Field label="Alert thresholds (%) — comma separated"><input className="control" value={data.budgetAlertSettings.thresholds.join(", ")} onChange={e=>{const values=e.target.value.split(",").map(v=>Number(v.trim())).filter(v=>Number.isFinite(v)&&v>0&&v<=500);setData(d=>({...d,budgetAlertSettings:{...d.budgetAlertSettings,thresholds:values}}))}}/></Field>{data.budgetAlertSettings.enabled&&categoryStats.filter(c=>c.budget>0&&data.budgetAlertSettings.thresholds.some(t=>c.total/c.budget*100>=t)).map(c=><p className={c.total>c.budget?"error":"muted tiny"} key={c.name}>⚠ {c.name}: {(c.total/c.budget*100).toFixed(0)}% of budget used</p>)}{!data.budgetAlertSettings.enabled&&<p className="muted tiny">Budget alerts are currently disabled.</p>}</Panel><Panel><h3>Category guide</h3><p className="muted">Needs: rent, groceries and essentials. Wants: shopping and entertainment. Culture: books, courses and hobbies. Unexpected: emergencies and unplanned costs.</p></Panel></div>}

          {page==="Analytics" && <div className="stack"><div className="grid three">
  <Stat
    label="Income"
    value={money(income)}
    hint={incomeChange === null
      ? "This month · No previous comparison"
      : `${incomeChange >= 0 ? "↑" : "↓"} ${Math.abs(incomeChange).toFixed(1)}% vs last month`}
  />
  <Stat
    label="Expenses"
    value={money(expenses)}
    hint={expenseChange === null
      ? "This month · No previous comparison"
      : `${expenseChange >= 0 ? "↑" : "↓"} ${Math.abs(expenseChange).toFixed(1)}% vs last month`}
    tone="red"
  />
  <Stat
    label="Net difference"
    value={money(balance)}
    hint={`Savings rate: ${monthlyTotals.income > 0
      ? ((monthlyTotals.net / monthlyTotals.income) * 100).toFixed(1)
      : "0.0"}%`}
  />
</div><div className="grid two"><Panel><h3>Expense distribution</h3>{reportData.length===0?<p className="empty">No expenses recorded this month yet.</p>:<div className="chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie
  data={reportData}
  dataKey="amount"
  nameKey="name"
  outerRadius={105}
>
  {reportData.map((entry, index) => (
    <Cell
      key={entry.name}
      fill={entry.color}
      stroke="none"
      style={{
        filter: `drop-shadow(0 0 5px ${entry.color}) drop-shadow(0 0 10px ${entry.color})`,
      }}
    />
  ))}
</Pie>

<Pie
  data={reportData}
  dataKey="amount"
  nameKey="name"
  outerRadius={105}
  label
>
  {reportData.map((entry) => (
    <Cell
      key={entry.name}
      fill="transparent"
      stroke="#FFFFFF"
      strokeWidth={1.5}
    />
  ))}
</Pie><Tooltip formatter={(v)=>money(Number(v))}/></PieChart></ResponsiveContainer></div>}</Panel><Panel><h3>Income vs expenses</h3><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{name:"This month",Income:income,Expenses:expenses}]}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis/><Tooltip formatter={(v)=>money(Number(v))}/>
<Bar
  dataKey="Income"
  fill="#D5A342"
  radius={[7, 7, 0, 0]}
  style={{
    filter:
      "drop-shadow(0 0 5px #FFD700) drop-shadow(0 0 12px #E6B84A) drop-shadow(0 0 20px #D5A342)",
  }}
/>
<Bar
  dataKey="Expenses"
  fill="#040A3D"
  radius={[7, 7, 0, 0]}
  style={{
    filter:
      "drop-shadow(0 0 4px #263EFF) drop-shadow(0 0 9px #09188C)",
  }}
/>
</BarChart></ResponsiveContainer></div></Panel></div><Panel><h3>Budget health</h3><div className="category-list">{categoryStats.map(c=>{const pct=c.budget?c.total/c.budget*100:0;return <div key={c.name}><div className="between"><span>{c.emoji} {c.name}</span><b>{c.budget?`${pct.toFixed(0)}% used`:"No budget"}</b></div><div className="progress"><i style={{width:`${Math.min(pct,100)}%`,background:pct>100?"#c77d70":c.color}}/></div></div>})}
</div></Panel>

<div className="grid two">
  <Panel>
    <h3>Financial insights</h3>
    {financialInsights.length === 0 ? (
      <p className="empty">
        No insights yet. Add transactions to get started.
      </p>
    ) : (
      <div className="category-list">
        {financialInsights.map((insight, index) => (
          <p key={index}>{insight}</p>
        ))}
      </div>
    )}
  </Panel>

  <Panel>
    <h3>Expense forecast</h3>
    <div className="metric-list">
      <div>
        <span>Spent so far</span>
        <b>{money(expenseForecast.spentSoFar)}</b>
      </div>
      <div>
        <span>Daily average</span>
        <b>{money(expenseForecast.dailyAverage)}</b>
      </div>
      <div>
        <span>Projected month-end expenses</span>
        <b>{money(expenseForecast.projectedTotal)}</b>
      </div>
    </div>
    <p className="muted tiny">
      Based on {expenseForecast.daysElapsed} elapsed days out of {expenseForecast.daysInMonth}.
    </p>
  </Panel>
</div>
</div>}


          {page==="Weekly Review" && <div className="stack narrow">
            <div className="hero compact">
              <p className="eyebrow">YOUR WEEKLY KAKEIBO CHECK-IN</p>
              <h2>Look back. Learn. Move forward.</h2>
              <p>{weekLabel}</p>
              <div className="button-row" style={{ marginTop: 16 }}>
                <button className="soft" onClick={() => setWeeklyOffset(v => v + 1)}>← Previous week</button>
                <button className="soft" disabled={weeklyOffset === 0} onClick={() => setWeeklyOffset(v => Math.max(0, v - 1))}>Next week →</button>
                {weeklyOffset > 0 && <button className="text-button" onClick={() => setWeeklyOffset(0)}>Back to current week</button>}
              </div>
            </div>
            <div className="grid three">
              <Stat label="Weekly income" value={money(weeklyIncome)} hint="Selected week"/>
              <Stat label="Weekly expenses" value={money(weeklyExpenses)} hint="Selected week" tone="red"/>
              <Stat label="Difference" value={money(weeklyIncome-weeklyExpenses)} hint="Income minus expenses"/>
            </div>
            <Panel>
              <h3>Reflect on your spending</h3>
              <Field label="Which purchase could you have avoided?">
                <textarea className="control textarea" value={weeklyReview.unnecessary} onChange={e=>setData(d=>({...d,weekly:{...d.weekly,[selectedWeekStart]:{...weeklyReview,unnecessary:e.target.value}}}))}/>
              </Field>
              <Field label="What will you improve next week?">
                <textarea className="control textarea" value={weeklyReview.improvement} onChange={e=>setData(d=>({...d,weekly:{...d.weekly,[selectedWeekStart]:{...weeklyReview,improvement:e.target.value}}}))}/>
              </Field>
              <p className="muted tiny">Your review is saved automatically for this week.</p>
            </Panel>
            <Panel>
  <div className="panel-heading">
    <h3>Weekly review history</h3>
    <span className="muted tiny">
      {Object.keys(data.weekly).length} saved reviews
    </span>
  </div>

  {Object.keys(data.weekly).length === 0 ? (
    <p className="empty">
      Your saved weekly reflections will appear here.
    </p>
  ) : (
    <div className="tx-list">
      {Object.entries(data.weekly)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([start, review]) => {
          const end = new Date(`${start}T12:00:00`);
          end.setDate(end.getDate() + 6);

          const endText = [
            end.getFullYear(),
            String(end.getMonth() + 1).padStart(2, "0"),
            String(end.getDate()).padStart(2, "0"),
          ].join("-");

          return (
            <button
              key={start}
              type="button"
              className="tx-row history-row"
              onClick={() => {
                const current = new Date(
                  `${currentWeekStart}T12:00:00`
                );
                const selected = new Date(`${start}T12:00:00`);

                const difference =
                  current.getTime() - selected.getTime();

                const weeks = Math.round(
                  difference / (7 * 24 * 60 * 60 * 1000)
                );

                setWeeklyOffset(Math.max(0, weeks));
              }}
            >
              <span>
                <b>
                  {new Date(`${start}T12:00:00`).toLocaleDateString(
                    "en-IN",
                    {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }
                  )}
                </b>

                <small>
                  {review.unnecessary || review.improvement
                    ? "Reflection saved"
                    : "No written reflection yet"}
                </small>
              </span>

              <span className="muted tiny">
                {new Date(`${endText}T12:00:00`).toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "short",
                  }
                )}{" "}
                →
              </span>
            </button>
          );
        })}
    </div>
  )}
</Panel>
          </div>}

          {page==="Monthly Reflection" && <div className="stack narrow"><div className="hero compact"><p className="eyebrow">MONTH-END REFLECTION</p><h2>Celebrate progress. Learn from the month.</h2><p>{monthName(month)}</p></div><Panel><div className="grid three"><Stat label="Income" value={money(income)} hint="This month"/><Stat label="Expenses" value={money(expenses)} hint="This month" tone="red"/><Stat label="Difference" value={money(balance)} hint="Net cash flow"/></div>{([["best","What was your best money decision?"],["challenge","What was your biggest financial challenge?"],["lesson","What did you learn about your spending?"],["nextGoal","What is your goal for next month?"]] as const).map(([key,label])=><Field key={key} label={label}><textarea className="control textarea" value={monthlyReview[key]} onChange={e=>setData(d=>({...d,monthly:{...d.monthly,[month]:{...monthlyReview,[key]:e.target.value}}}))}/></Field>)}</Panel></div>}

          {page==="Savings Goals" && <div className="stack narrow"><div className="hero compact"><h2>Give your savings a purpose.</h2><p>Set a goal and track progress one step at a time.</p></div><Panel>
  <h3>Savings Overview</h3>

  <div className="stats-grid">
    <div>
      <p className="muted tiny">Total targets</p>
      <h3>{money(data.goals.reduce((sum, g) => sum + g.target, 0))}</h3>
    </div>

    <div>
      <p className="muted tiny">Total saved</p>
      <h3>{money(data.goals.reduce((sum, g) => sum + g.saved, 0))}</h3>
    </div>

    <div>
      <p className="muted tiny">Remaining</p>
      <h3>
        {money(data.goals.reduce(
          (sum, g) => sum + Math.max(0, g.target - g.saved),
          0
        ))}
      </h3>
    </div>
  </div>
</Panel><Panel><h3>Create a savings goal</h3><div className="form-grid"><Field label="Goal name"><input className="control" value={goalDraft.name} onChange={e=>setGoalDraft(g=>({...g,name:e.target.value}))} placeholder="Emergency fund"/></Field><Field label="Target amount (₹)"><input className="control" type="number" min="1" value={goalDraft.target} onChange={e=>setGoalDraft(g=>({...g,target:e.target.value}))} placeholder="50000"/></Field><Field label="Target date (optional)"><input className="control" type="date" value={goalDraft.deadline} onChange={e=>setGoalDraft(g=>({...g,deadline:e.target.value}))}/></Field> <Field label="Planned monthly contribution (₹)">
  <input
    className="control"
    type="number"
    min="0"
    value={goalDraft.monthlyContribution}
    onChange={e=>setGoalDraft(g=>({
      ...g,
      monthlyContribution: e.target.value
    }))}
    placeholder="5000"
  />
</Field></div><button className="primary" onClick={()=>{const target=Number(goalDraft.target);if(!goalDraft.name.trim()||!target||target<=0)return;setData(d=>({...d,goals:[...d.goals,{id:id(),name:goalDraft.name.trim(),target,saved: 0,
deadline: goalDraft.deadline || undefined,
targetDate: goalDraft.deadline || undefined,
monthlyContribution: Number(goalDraft.monthlyContribution) || 0,
milestones:[25,50,75,100].map(p=>({id:id(),amount:Math.round(target*p/100),completed:false}))}]}));setGoalDraft({
  name: "",
  target: "",
  deadline: "",
  monthlyContribution: "",
})}}> <Plus size={16}/> Add goal</button></Panel>{data.goals.map(g => {
  const savingsPlan = savingsGoalPlans.find(p => p.id === g.id)?.plan;

  return (
    <Panel key={g.id}><div className="panel-heading"><div><h3>{g.name}</h3><p className="muted tiny">{money(g.saved)} of {money(g.target)}</p></div><button className="icon-button danger" onClick={()=>setData(d=>({...d,goals:d.goals.filter(x=>x.id!==g.id)}))}><Trash2 size={16}/></button></div><div className="progress tall"><i style={{width:`${Math.min(g.saved/g.target*100,100)}%`}}/></div>{g.deadline&&<p className="muted tiny">Target date: {g.deadline}</p>} 
    {savingsPlan && (
  <div className="insight-card" style={{ marginTop: 14 }}>
    <h4>Advanced Savings Plan</h4>

    <p className="muted tiny">
      Required monthly savings
    </p>
    <h3>{money(savingsPlan.requiredMonthly)}</h3>

    <p className="muted tiny">
      Your planned contribution: {money(savingsPlan.monthlyContribution)}
    </p>

    <p className="tiny" style={{
      color: savingsPlan.isOnTrack ? "#22C55E" : "#D5A342",
      fontWeight: 700
    }}>
      {savingsPlan.isOnTrack
        ? "✓ You are on track to reach this goal."
        : "⚠ Increase your monthly contribution to reach your target on time."}
    </p>

    {savingsPlan.estimatedDate && (
      <p className="muted tiny">
        Estimated completion:{" "}
        {new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        }).format(savingsPlan.estimatedDate)}
      </p>
    )}
  </div>
)}
    <div className="milestone-row">{(g.milestones||[25,50,75,100].map(p=>({id:String(p),amount:Math.round(g.target*p/100),completed:g.saved>=g.target*p/100}))).map(m=><span className={`milestone ${g.saved>=m.amount?"complete":""}`} key={m.id}>{g.saved>=m.amount?"✓":"○"} {money(m.amount)}</span>)}</div><div className="goal-edit">
  <label>
    Planned monthly contribution (₹)
    <input
      className="control"
      type="number"
      min="0"
      value={g.monthlyContribution ?? 0}
      onChange={e => setData(d => ({
        ...d,
        goals: d.goals.map(x =>
          x.id === g.id
            ? { ...x, monthlyContribution: safeNumber(e.target.value) }
            : x
        )
      }))}
    />
  </label>
</div><div className="goal-edit"><label>Saved so far (₹)<input className="control" type="number" min="0" value={g.saved} onChange={e=>setData(d=>({...d,goals:d.goals.map(x=>x.id===g.id?{...x,saved:safeNumber(e.target.value)}:x)}))}/></label><b>{Math.min(g.saved/g.target*100,100).toFixed(1)}%</b></div>    </Panel>
  );
})}{data.goals.length===0&&<p className="empty">No savings goals yet.</p>}</div>}

          {page === "Recurring Bills" && (
            <div className="stack">
              <div className="hero compact">
                <p className="eyebrow">RECURRING EXPENSES</p>
                <h2>Stay ahead of your regular bills.</h2>
                <p>Keep subscriptions, rent and routine payments in one place. SpendWise does not automatically charge or pay bills.</p>
              </div><div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600">
  <ShieldCheck size={18} />
  <span>
    Automatic recording is enabled. Due bills are added to your expenses;
    no actual bank payments are made.
  </span>
</div>
              <Panel>
                <h3>Add a recurring bill</h3>
                <div className="form-grid">
                  <Field label="Bill or subscription name"><input className="control" value={recurringDraft.name} onChange={e=>setRecurringDraft(v=>({...v,name:e.target.value}))} placeholder="Rent, internet, streaming..."/></Field>
                  <Field label="Amount (₹)"><input className="control" type="number" min="0.01" value={recurringDraft.amount||""} onChange={e=>setRecurringDraft(v=>({...v,amount:Number(e.target.value)}))}/></Field>
                  <Field label="Kakeibo category"><select className="control" value={recurringDraft.category} onChange={e=>setRecurringDraft(v=>({...v,category:e.target.value}))}>{CATEGORIES.map(c=><option key={c.name}>{c.name}</option>)}</select></Field>
                  <Field label="Frequency"><select className="control" value={recurringDraft.frequency} onChange={e=>setRecurringDraft(v=>({...v,frequency:e.target.value as RecurringExpense["frequency"]}))}><option value="daily">Daily</option>
<option value="weekly">Weekly</option>
<option value="monthly">Monthly</option>
<option value="quarterly">Quarterly</option>
<option value="yearly">Yearly</option></select></Field>
                  <Field label="Next due date"><input className="control" type="date" value={recurringDraft.nextDate} onChange={e=>setRecurringDraft(v=>({...v,nextDate:e.target.value}))}/></Field>
                  <Field label="Reminder days before due"><input className="control" type="number" min="0" max="30" value={recurringDraft.reminderDays} onChange={e=>setRecurringDraft(v=>({...v,reminderDays:Number(e.target.value)}))}/></Field>
                </div>
                <button className="primary" onClick={()=>{if(!recurringDraft.name.trim()||recurringDraft.amount<=0||!recurringDraft.nextDate)return;setData(d=>({...d,recurringExpenses:[...d.recurringExpenses,{...recurringDraft,id:id(),name:recurringDraft.name.trim()}]}));setRecurringDraft({id:"",name:"",amount:0,category:"Needs",frequency:"monthly",nextDate:today(),reminderDays:3,active:true})}}><Plus size={16}/> Save recurring bill</button>
              </Panel>
              <Panel>
                <div className="panel-heading"><h3>Your recurring bills</h3><span className="pill">{data.recurringExpenses.filter(x=>x.active).length} active</span></div>
                {data.recurringExpenses.length===0?<p className="empty">No recurring bills added yet.</p>:<div className="tx-list">{data.recurringExpenses.slice().sort((a,b)=>a.nextDate.localeCompare(b.nextDate)).map(item=><div className="tx-row" key={item.id}><div><b>{item.name}</b><small>{item.category} · {item.frequency} · Due {item.nextDate} · Reminder {item.reminderDays} days before</small><small>{item.active?"Active":"Paused"}</small></div><div className="row-actions"><strong>{money(item.amount)}</strong><button className="soft" onClick={()=>setData(d=>({...d,recurringExpenses:d.recurringExpenses.map(x=>x.id===item.id?{...x,active:!x.active}:x)}))}>{item.active?"Pause":"Resume"}</button><button className="icon-button danger" aria-label="Delete recurring bill" onClick={()=>{if(confirm("Delete this recurring bill?"))setData(d=>({...d,recurringExpenses:d.recurringExpenses.filter(x=>x.id!==item.id)}))}}><Trash2 size={15}/></button></div></div>)}</div>}
              </Panel>
              <Panel><h3>Upcoming reminders</h3><div className="tx-list">{data.recurringExpenses.filter(x=>x.active).filter(x=>{const days=Math.ceil((new Date(x.nextDate+"T12:00:00").getTime()-new Date(today()+"T12:00:00").getTime())/86400000);return days>=0&&days<=x.reminderDays}).map(x=><div className="tx-row" key={x.id}><b>{x.name} · due {x.nextDate}</b><strong>{money(x.amount)}</strong></div>)}{data.recurringExpenses.filter(x=>x.active).every(x=>{const days=Math.ceil((new Date(x.nextDate+"T12:00:00").getTime()-new Date(today()+"T12:00:00").getTime())/86400000);return !(days>=0&&days<=x.reminderDays)})&&<p className="muted tiny">No bills are within their reminder window.</p>}</div></Panel>
            </div>
          )}


{page === "Subscription Tracker" && (
  <div className="stack">
    <div className="hero compact">
      <p className="eyebrow">SUBSCRIPTION MANAGEMENT</p>
      <h2>Know what your subscriptions cost.</h2>
      <p>Track renewals, manage active services and understand your recurring spending.</p>
    </div>

    <div className="grid three">
      <Stat
        label="Monthly subscription cost"
        value={money(monthlySubscriptionCost)}
        hint="Monthly equivalent of active subscriptions"
      />
      <Stat
        label="Annual subscription cost"
        value={money(annualSubscriptionCost)}
        hint="Estimated yearly spending"
        tone="red"
      />
      <Stat
        label="Active subscriptions"
        value={String(activeSubscriptions.length)}
        hint="Currently active services"
      />
    </div>

    <Panel>
      <h3>Add a subscription</h3>

      <div className="form-grid">
        <Field label="Subscription name">
          <input
            className="control"
            value={subscriptionDraft.name}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              name: e.target.value
            }))}
            placeholder="Netflix, Spotify, iCloud..."
          />
        </Field>

        <Field label="Amount (₹)">
          <input
            className="control"
            type="number"
            min="0.01"
            step="0.01"
            value={subscriptionDraft.amount || ""}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              amount: Number(e.target.value)
            }))}
          />
        </Field>

        <Field label="Category">
          <select
            className="control"
            value={subscriptionDraft.category}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              category: e.target.value
            }))}
          >
            {CATEGORIES.map(c => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Billing cycle">
          <select
            className="control"
            value={subscriptionDraft.billingCycle}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              billingCycle: e.target.value as Subscription["billingCycle"]
            }))}
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </Field>

        <Field label="Next renewal date">
          <input
            className="control"
            type="date"
            value={subscriptionDraft.nextRenewalDate}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              nextRenewalDate: e.target.value
            }))}
          />
        </Field>

        <Field label="Reminder days before renewal">
          <input
            className="control"
            type="number"
            min="0"
            max="30"
            value={subscriptionDraft.reminderDays}
            onChange={e => setSubscriptionDraft(v => ({
              ...v,
              reminderDays: Number(e.target.value)
            }))}
          />
        </Field>
      </div>

      <button
        className="primary"
        onClick={() => {
          if (
            !subscriptionDraft.name.trim() ||
            !Number.isFinite(subscriptionDraft.amount) ||
            subscriptionDraft.amount <= 0 ||
            !subscriptionDraft.nextRenewalDate
          ) return;

          setData(d => ({
            ...d,
            subscriptions: [
              ...d.subscriptions,
              {
                ...subscriptionDraft,
                id: id(),
                name: subscriptionDraft.name.trim()
              }
            ]
          }));

          setSubscriptionDraft({
            id: "",
            name: "",
            amount: 0,
            category: "Wants",
            billingCycle: "monthly",
            nextRenewalDate: today(),
            reminderDays: 3,
            status: "active"
          });
        }}
      >
        <Plus size={16} /> Add subscription
      </button>

    </Panel>


    <Panel>
      <h3>Upcoming renewal reminders</h3>
      {data.subscriptions.filter(subscription => {
        if (subscription.status !== "active") return false;

        const daysUntilRenewal = Math.ceil(
          (new Date(`${subscription.nextRenewalDate}T12:00:00`).getTime() -
            new Date(`${today()}T12:00:00`).getTime()) /
            (1000 * 60 * 60 * 24)
        );

        return (
          daysUntilRenewal >= 0 &&
          daysUntilRenewal <= subscription.reminderDays
        );
      }).length === 0 ? (
        <p className="muted">No upcoming renewals within your reminder windows.</p>
      ) : (
        <div className="tx-list">
          {data.subscriptions
            .filter(subscription => {
              if (subscription.status !== "active") return false;

              const daysUntilRenewal = Math.ceil(
                (new Date(`${subscription.nextRenewalDate}T12:00:00`).getTime() -
                  new Date(`${today()}T12:00:00`).getTime()) /
                  (1000 * 60 * 60 * 24)
              );

              return (
                daysUntilRenewal >= 0 &&
                daysUntilRenewal <= subscription.reminderDays
              );
            })
            .map(subscription => {
              const daysUntilRenewal = Math.ceil(
                (new Date(`${subscription.nextRenewalDate}T12:00:00`).getTime() -
                  new Date(`${today()}T12:00:00`).getTime()) /
                  (1000 * 60 * 60 * 24)
              );

              return (
                <div className="tx-row" key={subscription.id}>
                  <div className="tx-main">
                    <strong>{subscription.name}</strong>
                    <span>
                      {daysUntilRenewal === 0
                        ? "Renews today"
                        : `Renews in ${daysUntilRenewal} days`}
                    </span>
                  </div>
                  <strong>{money(subscription.amount)}</strong>
                </div>
              );
            })}
        </div>
      )}
    </Panel>
    <div className="grid three">
      <Stat
        label="Monthly income"
        value={money(calendarMonthIncome)}
        hint={calendarMonthName}
      />
      <Stat
        label="Monthly expenses"
        value={money(calendarMonthExpenses)}
        hint={calendarMonthName}
        tone="red"
      />
      <Stat
        label="Net balance"
        value={money(calendarMonthNet)}
        hint="Income minus expenses"
      />
    </div>

    <Panel>
      <div className="section-heading">
        <div>
          <h3>Your subscriptions</h3>
          <p>Manage your active and paused services.</p>
        </div>
        <span className="pill">{data.subscriptions.length} total</span>
      </div>

      {data.subscriptions.length === 0 ? (
        <div className="empty">
          <p>No subscriptions added yet.</p>
        </div>
      ) : (
        <div className="tx-list">
          {data.subscriptions.map(subscription => (
            <div className="tx-row" key={subscription.id}>
              <div className="tx-main">
                <strong>{subscription.name}</strong>
                <span>
                  {subscription.category} · {subscription.billingCycle} ·
                  Renews {subscription.nextRenewalDate}
                </span>
                <span>
                  Reminder: {subscription.reminderDays} days before renewal
                </span>
              </div>

              <div className="tx-side">
                <strong>{money(subscription.amount)}</strong>
                <span className="pill">
                  {subscription.status}
                </span>
              </div>

              <div className="row-actions">
                {subscription.status !== "cancelled" && (
                  <button
                    className="soft"
                    onClick={() => setData(d => ({
                      ...d,
                      subscriptions: d.subscriptions.map(s =>
                        s.id === subscription.id
                          ? {
                              ...s,
                              status: s.status === "active"
                                ? "paused"
                                : "active"
                            }
                          : s
                      )
                    }))}
                  >
                    {subscription.status === "active" ? "Pause" : "Resume"}
                  </button>
                )}

                {subscription.status !== "cancelled" && (
                  <button
                    className="soft"
                    onClick={() => setData(d => ({
                      ...d,
                      subscriptions: d.subscriptions.map(s =>
                        s.id === subscription.id
                          ? { ...s, status: "cancelled" }
                          : s
                      )
                    }))}
                  >
                    Cancel
                  </button>
                )}

                {subscription.status === "cancelled" && (
                  <button
                    className="soft"
                    onClick={() => setData(d => ({
                      ...d,
                      subscriptions: d.subscriptions.map(s =>
                        s.id === subscription.id
                          ? { ...s, status: "active" }
                          : s
                      )
                    }))}
                  >
                    Reactivate
                  </button>
                )}

                <button
                  className="icon-button danger"
                  title="Delete subscription"
                  onClick={() => setData(d => ({
                    ...d,
                    subscriptions: d.subscriptions.filter(
                      s => s.id !== subscription.id
                    )
                  }))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>

    <div className="hero compact">
      <p>
        <ShieldCheck size={16} /> Automatic renewal recording is enabled.
      </p>
      <p>
        Active subscriptions are added to expenses when their renewal dates
        arrive. This does not make actual payments or cancel subscriptions
        with providers.
      </p>
    </div>
  </div>
)}


{page === "Financial Calendar" && (
  <div className="stack">
    <div className="hero compact">
      <p className="eyebrow">FINANCIAL PLANNING</p>
      <h2>Your Financial Calendar</h2>
      <p>See your income, expenses and upcoming financial commitments.</p>
    </div>

    <Panel>
      <div className="section-heading">
        <button
          className="soft"
          onClick={() => changeCalendarMonth(-1)}
        >
          Previous
        </button>

        <h3>{calendarMonthName}</h3>

        <button
  className="soft"
  onClick={() => {
    const current = new Date();
    setCalendarMonth({
      year: current.getFullYear(),
      month: current.getMonth(),
    });
    setSelectedCalendarDate(today());
  }}
>
  Today
</button>

        <button
          className="soft"
          onClick={() => changeCalendarMonth(1)}
        >
          Next
        </button>
      </div>
<div className="flex flex-wrap gap-4 mb-4 text-xs">
  <span className="calendar-income">● Income</span>
  <span className="calendar-expense">● Expenses</span>
  <span className="calendar-event">● Bills & subscriptions</span>
</div>
      <div className="calendar-grid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
          <div className="calendar-day-heading" key={day}>
            {day}
          </div>
        ))}

        {Array.from({ length: calendarData.firstDay }).map((_, index) => (
          <div key={`empty-${index}`} />
        ))}

        {calendarData.days.map(day => {
          const date = [
            calendarMonth.year,
            String(calendarMonth.month + 1).padStart(2, "0"),
            String(day).padStart(2, "0"),
          ].join("-");

          const dayTransactions = data.transactions.filter(
            transaction => transaction.date === date
          );

          const income = dayTransactions
            .filter(transaction => transaction.type === "income")
            .reduce((sum, transaction) => sum + transaction.amount, 0);

          const expenses = dayTransactions
            .filter(transaction => transaction.type === "expense")
            .reduce((sum, transaction) => sum + transaction.amount, 0);

          const hasRenewal = data.subscriptions.some(
            subscription =>
              subscription.status === "active" &&
              subscription.nextRenewalDate === date
          );

          const hasBill = data.recurringExpenses.some(
            bill => bill.active && bill.nextDate === date
          );

          return (
            <button
  type="button"
  className={`calendar-date ${selectedCalendarDate === date ? "selected" : ""}`}
  key={date}
  onClick={() => setSelectedCalendarDate(date)}
>
              <strong>{day}</strong>

              {income > 0 && (
                <span className="calendar-income">
                  +{money(income)}
                </span>
              )}

              {expenses > 0 && (
                <span className="calendar-expense">
                  -{money(expenses)}
                </span>
              )}

              {hasRenewal && (
                <span className="calendar-event">Subscription</span>
              )}

              {hasBill && (
                <span className="calendar-event">Bill due</span>
              )}
            </button>
          );
        })}
      </div>
    </Panel>

    <Panel>
      <h3>
        {new Date(`${selectedCalendarDate}T12:00:00`).toLocaleDateString(
          "en-IN",
          {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }
        )}
      </h3>

      <div className="tx-list">
        {data.transactions
          .filter(transaction => transaction.date === selectedCalendarDate)
          .map(transaction => (
            <div className="tx-row" key={transaction.id}>
              <div className="tx-main">
                <strong>{transaction.description}</strong>
                <span>{transaction.category}</span>
              </div>
              <strong>
                {transaction.type === "income" ? "+" : "-"}
                {money(transaction.amount)}
              </strong>
            </div>
          ))}

        {data.subscriptions
          .filter(subscription =>
            subscription.status === "active" &&
            subscription.nextRenewalDate === selectedCalendarDate
          )
          .map(subscription => (
            <div className="tx-row" key={subscription.id}>
              <div className="tx-main">
                <strong>{subscription.name}</strong>
                <span>Subscription renewal</span>
              </div>
              <strong>{money(subscription.amount)}</strong>
            </div>
          ))}

        {data.recurringExpenses
          .filter(bill =>
            bill.active && bill.nextDate === selectedCalendarDate
          )
          .map(bill => (
            <div className="tx-row" key={bill.id}>
              <div className="tx-main">
                <strong>{bill.name}</strong>
                <span>Recurring bill due</span>
              </div>
              <strong>{money(bill.amount)}</strong>
            </div>
          ))}
      </div>

      {!data.transactions.some(t => t.date === selectedCalendarDate) &&
       !data.subscriptions.some(s =>
         s.status === "active" &&
         s.nextRenewalDate === selectedCalendarDate
       ) &&
       !data.recurringExpenses.some(b =>
         b.active && b.nextDate === selectedCalendarDate
       ) && (
        <p className="muted">No financial events for this date.</p>
      )}
    </Panel>

  </div>
)}


          {page === "Debt Planner" && (
            <div className="stack">
              <div className="hero compact"><p className="eyebrow">DEBT MANAGEMENT</p><h2>Make a clear repayment plan.</h2><p>Track balances, interest rates and monthly repayments. Estimates exclude changing rates and fees.</p></div>
              <Panel>
                <h3>Add a debt</h3>
                <div className="form-grid">
                  <Field label="Debt name"><input className="control" value={debtDraft.name} onChange={e=>setDebtDraft(v=>({...v,name:e.target.value}))} placeholder="Education loan, credit card..."/></Field>
                  <Field label="Debt type"><select className="control" value={debtDraft.debtType} onChange={e=>setDebtDraft(v=>({...v,debtType:e.target.value as Debt["debtType"]}))}><option value="loan">Loan</option><option value="credit-card">Credit card</option><option value="other">Other</option></select></Field>
                  <Field label="Original principal (₹)"><input className="control" type="number" min="0" value={debtDraft.principal||""} onChange={e=>setDebtDraft(v=>({...v,principal:Number(e.target.value)}))}/></Field>
                  <Field label="Current balance (₹)"><input className="control" type="number" min="0" value={debtDraft.balance||""} onChange={e=>setDebtDraft(v=>({...v,balance:Number(e.target.value)}))}/></Field>
                  <Field label="Annual interest rate (%)"><input className="control" type="number" min="0" step="0.01" value={debtDraft.interestRate||""} onChange={e=>setDebtDraft(v=>({...v,interestRate:Number(e.target.value)}))}/></Field>
                  <Field label="Planned monthly payment (₹)"><input className="control" type="number" min="0" value={debtDraft.monthlyPayment||""} onChange={e=>setDebtDraft(v=>({...v,monthlyPayment:Number(e.target.value)}))}/></Field>
                  <Field label="Start date"><input className="control" type="date" value={debtDraft.startDate} onChange={e=>setDebtDraft(v=>({...v,startDate:e.target.value}))}/></Field>
                </div>
                <button className="primary" onClick={()=>{if(!debtDraft.name.trim()||debtDraft.balance<=0||debtDraft.monthlyPayment<=0)return;setData(d=>({...d,debts:[...d.debts,{...debtDraft,id:id(),name:debtDraft.name.trim()}]}));setDebtDraft({id:"",name:"",debtType:"loan",principal:0,balance:0,interestRate:0,monthlyPayment:0,startDate:today()})}}><Plus size={16}/> Add debt</button>
              </Panel>
              <div className="grid three"><Stat
  label="Total outstanding debt"
  value={money(totalDebtBalance)}
  hint="Across all listed debts"
  tone="red"
/><Stat label="Monthly repayment plan" value={money(data.debts.reduce((s,d)=>s+d.monthlyPayment,0))} hint="Planned monthly payments"/><Stat label="Number of debts" value={String(data.debts.length)} hint="Tracked accounts"/></div>
              <Panel>
  <div className="panel-heading">
    <div>
      <h3>Debt Payoff Strategy</h3>
      <p className="muted tiny">
        Choose how you want to prioritise your debt repayments.
      </p>
    </div>
    <span className="pill">Smart planning</span>
  </div>

  <div className="grid two">
    <button
      className={debtStrategy === "snowball" ? "primary" : "soft"}
      onClick={() => setDebtStrategy("snowball")}
    >
      Snowball Method
    </button>

    <button
      className={debtStrategy === "avalanche" ? "primary" : "soft"}
      onClick={() => setDebtStrategy("avalanche")}
    >
      Avalanche Method
    </button>
  </div>

  <p className="muted tiny">
    {debtStrategy === "snowball"
      ? "Snowball prioritises your smallest outstanding balance first, helping you achieve quicker repayment milestones."
      : "Avalanche prioritises your highest interest rate first, helping reduce the interest burden over time."}
  </p>

  <div className="tx-list">
    {debtPayoffOrder.length === 0 ? (
      <p className="empty">Add a debt to see your repayment priority.</p>
    ) : (
      debtPayoffOrder.map(debt => (
        <div className="tx-row" key={debt.id}>
          <div>
            <b>
              {debt.priority}. {debt.name}
            </b>
            <small>
              {debt.interestRate}% annual interest · {money(debt.monthlyPayment)} monthly payment
            </small>
          </div>
          <strong>{money(debt.balance)}</strong>
        </div>
      ))
    )}
  </div>

  <p className="muted tiny">
    This is a repayment priority order, not an automatic payment instruction.
    Continue making required minimum payments on all debts.
  </p>
</Panel>
              {data.debts.map(debt=>{const monthlyRate=debt.interestRate/1200;const months=monthlyRate===0?Math.ceil(debt.balance/Math.max(debt.monthlyPayment,1)):debt.monthlyPayment>debt.balance*monthlyRate?Math.ceil(-Math.log(1-debt.balance*monthlyRate/debt.monthlyPayment)/Math.log(1+monthlyRate)):Infinity;return <Panel key={debt.id}><div className="panel-heading"><div><h3>{debt.name}</h3><p className="muted tiny">{debt.debtType.replace("-"," ")} · {debt.interestRate}% annual interest</p></div><button className="icon-button danger" onClick={()=>{if(confirm("Delete this debt record?"))setData(d=>({...d,debts:d.debts.filter(x=>x.id!==debt.id)}))}}><Trash2 size={16}/></button></div><div className="grid two"><Field label="Current balance (₹)"><input className="control" type="number" min="0" value={debt.balance} onChange={e=>setData(d=>({...d,debts:d.debts.map(x=>x.id===debt.id?{...x,balance:safeNumber(e.target.value)}:x)}))}/></Field><Field label="Monthly payment (₹)"><input className="control" type="number" min="0" value={debt.monthlyPayment} onChange={e=>setData(d=>({...d,debts:d.debts.map(x=>x.id===debt.id?{...x,monthlyPayment:safeNumber(e.target.value)}:x)}))}/></Field></div><p className="muted tiny">{debt.monthlyPayment<=debt.balance*monthlyRate&&monthlyRate>0?"Payment may not cover monthly interest. Increase the payment to reduce the balance.":Number.isFinite(months)?`Estimated payoff time: ${months} months (assuming fixed rate and payment).`:"Enter a payment greater than zero to estimate payoff."}</p></Panel>})}
              {data.debts.length===0&&<p className="empty">Add a debt to start planning repayments.</p>}
            </div>
          )}

          {page==="Reports" && <div className="stack"><div className="hero compact"><p className="eyebrow">YOUR FINANCIAL REPORT</p><h2>A clearer picture of your money.</h2><p>{monthName(month)} · {monthTx.length} transactions</p></div><div className="grid three"><Stat label="Total income" value={money(income)} hint={monthName(month)}/><Stat label="Total expenses" value={money(expenses)} hint={monthName(month)} tone="red"/><Stat label="Net difference" value={money(balance)} hint="Income minus expenses"/></div><Panel><div className="panel-heading"><h3>Monthly transactions</h3><button className="soft" onClick={()=>exportCsv(monthTx,`spendwise-report-${month}`)}><Download size={16}/> Export monthly CSV</button></div>{monthTx.length===0?<p className="empty">No transactions for this month.</p>:<div className="tx-list">{monthTx.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(t=><div className="tx-row" key={t.id}><div><b>{t.description}</b><small>{t.date} · {t.category}</small></div><strong className={t.type==="income"?"green":"red"}>{t.type==="income"?"+":"−"}{money(t.amount)}</strong></div>)}</div>}</Panel><Panel><div className="panel-heading"><div><h3>Yearly overview</h3><p className="muted tiny">Calendar-year totals from your saved transactions.</p></div><button className="soft" onClick={()=>{const year=month.slice(0,4);const items=data.transactions.filter(t=>t.date.startsWith(year));exportCsv(items,`spendwise-${year}-yearly-report`)}}><Download size={16}/> Export year</button></div><div className="tx-list">{Array.from({length:12},(_,i)=>{const key=`${month.slice(0,4)}-${String(i+1).padStart(2,"0")}`;const items=data.transactions.filter(t=>monthKey(t.date)===key);const inc=items.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);const exp=items.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);return <div className="tx-row" key={key}><div><b>{new Date(Number(key.slice(0,4)),i,1).toLocaleDateString("en-IN",{month:"long"})}</b><small>{items.length} transactions</small></div><div><strong className="green">{money(inc)}</strong><small className="red">Expenses {money(exp)}</small></div></div>})}</div></Panel></div>}


{page === "Premium" && (
  <div className="stack">
    <div className="hero">
      <p className="eyebrow">SPENDWISE PREMIUM</p>
      <h2>Make more of your money.</h2>
      <p>
        Unlock a more powerful money management experience and build better financial habits.
      </p>
    </div>

    <div className="grid three">
      <Panel>
        <h3>Free</h3>
        <p className="stat-value">₹0</p>
        <p className="muted tiny">Forever free</p>

        <h4>Take control of your everyday finances without paying anything.</h4>
        <p className="muted">
          Perfect for students, beginners and anyone who wants to understand where their money goes.
        </p>

        <h4>What you get</h4>
        <div className="category-list">
          <p>✓ Track daily income and expenses</p>
          <p>✓ Add and manage your transactions</p>
          <p>✓ Organise spending with expense categories</p>
          <p>✓ Create and manage monthly budgets</p>
          <p>✓ Monitor your budget spending</p>
          <p>✓ View your income versus expenses</p>
          <p>✓ See expense distribution charts</p>
          <p>✓ Monitor your financial activity from the dashboard</p>
          <p>✓ Manage your financial records</p>
          <p>✓ Access your account anytime</p>
        </div>

        <button
          className="soft wide"
          onClick={() => { window.location.href = "/dashboard"; }}
        >
          Start for free
        </button>
      </Panel>

      <Panel>
        <span className="pill">Popular choice</span>
        <h3>Premium Monthly</h3>
        <p className="stat-value">
          ₹99 <span className="muted tiny">Per month</span>
        </p>

        <h4>Get more control, deeper insights and smarter financial management.</h4>
        <p className="muted">
          For people who want to go beyond basic tracking and manage their money more efficiently.
        </p>

        <h4>What you get</h4>
        <div className="category-list">
          <p>✓ Everything included in the Free plan</p>
          <p>✓ Advanced financial analytics and insights</p>
          <p>✓ Detailed monthly and yearly reports</p>
          <p>✓ More powerful budget monitoring</p>
          <p>✓ Enhanced financial goal tracking</p>
          <p>✓ Smarter spending alerts and notifications</p>
          <p>✓ Recurring income and expense management</p>
          <p>✓ Advanced transaction organisation</p>
          <p>✓ Exportable financial reports</p>
          <p>✓ Premium features and future upgrades</p>
        </div>

        <button
          className="primary wide"
          onClick={() => { window.location.href = "/checkout?plan=monthly"; }}
        >
          Choose Monthly
        </button>
      </Panel>

      <Panel>
        <h3>Premium Yearly</h3>
        <p className="stat-value">
          ₹799 <span className="muted tiny">Per year</span>
        </p>

        <h4>Enjoy the full premium experience while saving more over the year.</h4>
        <p className="muted">
          Best for people who want to build long-term financial habits and keep their finances organised throughout the year.
        </p>

        <h4>What you get</h4>
        <div className="category-list">
          <p>✓ Everything included in the Free plan</p>
          <p>✓ All Premium Monthly features</p>
          <p>✓ 12 months of premium membership</p>
          <p>✓ Advanced financial analytics and insights</p>
          <p>✓ Detailed financial reports</p>
          <p>✓ Enhanced budget and goal management</p>
          <p>✓ Smarter spending alerts and notifications</p>
          <p>✓ Recurring transaction management</p>
          <p>✓ Exportable financial reports</p>
          <p>✓ Access to eligible future premium upgrades</p>
        </div>

        <button
          className="primary wide"
          onClick={() => { window.location.href = "/checkout?plan=yearly"; }}
        >
          Choose Yearly
        </button>
      </Panel>
    </div>

    <Panel>
      <h3>{premiumAccess ? "Your Premium membership is active" : "Your current membership"}</h3>
      {premiumAccess ? (
        <p className="muted">
          Active {premiumPlan === "yearly" ? "yearly" : "monthly"} plan
          {premiumPeriodEnd
            ? ` · Access until ${new Date(premiumPeriodEnd).toLocaleDateString("en-IN")}`
            : ""}.
        </p>
      ) : (
        <p className="muted">
          You are currently using the free plan. Choose a Premium plan above whenever you are ready.
        </p>
      )}
    </Panel>

    <Panel>
      <h3>Our Premium promise</h3>
      <p className="muted">
        SpendWise will always offer a useful free experience.
        Premium membership currently provides time-limited paid account status.
      </p>
      <p className="muted tiny">
        Premium payments are one-time payments and do not automatically renew.
      </p>
    </Panel>
  </div>
)}

          {page==="Settings" && <div className="stack narrow"><Panel><div className="panel-heading"><div><h3>Appearance</h3><p className="muted tiny">Choose how SpendWise looks.</p></div>{theme==="dark"?<Moon/>:<Sun/>}</div><button className="soft" onClick={()=>setTheme(t=>t==="light"?"dark":"light")}>{theme==="light"?"Switch to dark mode":"Switch to light mode"}</button></Panel><Panel><h3>Backup & restore</h3><p className="muted tiny">Download a copy of your data or restore a previous SpendWise backup.</p><div className="button-row"><button className="primary" onClick={backup}><Download size={16}/> Download JSON backup</button><button className="soft" onClick={()=>restoreRef.current?.click()}><Upload size={16}/> Restore backup</button><input ref={restoreRef} hidden type="file" accept="application/json,.json" onChange={e=>restore(e.target.files?.[0])}/></div></Panel><Panel><h3>PIN lock</h3><p className="muted tiny">A four-digit local privacy screen. It does not encrypt your browser data.</p>{pin?<div className="button-row"><span className="pill"><ShieldCheck size={15}/> PIN is enabled</span><button className="soft danger-text" onClick={removePin}>Remove PIN</button></div>:<div className="form-grid"><Field label="Create a four-digit PIN"><input className="control" type="password" inputMode="numeric" maxLength={4} value={pinDraft} onChange={e=>setPinDraft(e.target.value.replace(/\D/g,""))} placeholder="••••"/></Field><button className="primary align-end" onClick={setPinNow}><LockKeyhole size={16}/> Enable PIN</button></div>}{pinError&&<p className="error">{pinError}</p>}</Panel><Panel><h3>Data and privacy</h3>

<Panel>
  <h3>Account</h3>
  <p className="muted tiny">
    Manage your SpendWise account and cloud connection.
  </p>

  <div className="category-list">
    <div className="between">
      <span className="muted tiny">Account</span>
      <span className="pill">Supabase account</span>
    </div>

    <div className="between">
      <span className="muted tiny">Cloud backup</span>
      <b>
        {cloudSyncStatus === "syncing"
          ? "Syncing..."
          : cloudSyncStatus === "synced"
          ? "Synced"
          : cloudSyncStatus === "offline"
          ? "Offline"
          : cloudSyncStatus === "conflict"
          ? "Sync conflict"
          : cloudSyncStatus === "error"
          ? "Sync error"
          : cloudSyncEnabled
          ? "Connected"
          : "Not connected"}
      </b>
    </div>

    <div className="between">
      <span className="muted tiny">Last successful sync</span>
      <span className="muted tiny">
        {cloudUpdatedAt
          ? new Date(cloudUpdatedAt).toLocaleString("en-IN")
          : "No successful sync yet"}
      </span>
    </div>
  </div>

  {cloudSyncStatus === "conflict" && (
    <div className="stack">
      <p className="error tiny">
        Your local and cloud data differ. Automatic saving is paused to protect your backup.
      </p>
      <button
        className="soft"
        onClick={() => {
          if (!confirm("Keep the data on this device and replace the cloud backup with it?")) return;
          cloudCanSaveRef.current = true;
          cloudLastSavedDataRef.current = null;
          setCloudSyncStatus("idle");
          setCloudSaveRevision((revision) => revision + 1);
        }}
      >
        Keep this device's data and update cloud backup
      </button>
    </div>
  )}

  {cloudSyncStatus === "error" && (
    <p className="error tiny">
      Cloud synchronization encountered an error.
    </p>
  )}

 
<div className="button-row">
  <button
    className="soft danger-text"
    onClick={async () => {
      if (!confirm("Are you sure you want to sign out of SpendWise?")) {
        return;
      }

      try {
        const supabase = createSupabaseClient();
        const { error } = await supabase.auth.signOut();

        if (error) throw error;

        cloudUserIdRef.current = null;
        cloudCanSaveRef.current = false;
        cloudUpdatedAtRef.current = null;
        setCloudSyncEnabled(false);
        setCloudSyncStatus("idle");
        setCloudInitialLoadComplete(true);
        setCloudRemoteData(null);
        setCloudUpdatedAt(null);
        setPremiumAccess(false);
        setPremiumPlan(null);
        setPremiumPeriodEnd(null);

        window.location.href = "/login";
      } catch (error) {
        alert(
          error instanceof Error
            ? error.message
            : "Could not sign out. Please try again."
        );
      }
    }}
  >
    Sign Out
  </button>
</div>
</Panel>


<p className="muted tiny">SpendWise keeps a local browser copy and, when you are signed in, can synchronize your finance data with your private cloud backup. Export regular backups. Browser storage is not encrypted by the local PIN lock.</p><button className="soft danger-text" onClick={()=>{if(confirm("Permanently delete all SpendWise data from this browser? Download a backup first if needed.")){setData(emptyData);localStorage.removeItem(KEY);Object.values(OLD_KEYS).forEach(k=>localStorage.removeItem(k));}}}><RotateCcw size={16}/> Reset all app data</button></Panel></div>}
          <footer className="footer">SpendWise · Mindful money. Meaningful life. <CashMark size={14}/></footer>
        </section>
      </div>

      {showWelcome&&<div className="overlay"><div className="dialog welcome"><div className="brand-mark"><CashMark size={24}/></div><p className="eyebrow">WELCOME TO SPENDWISE</p><h2>Your money. Your choices. Your future.</h2><p className="muted">A mindful money journal inspired by Kakeibo. Track spending, plan intentionally and build better financial habits.</p><ul><li>Record income and expenses</li><li>Plan monthly budgets</li><li>Reflect on your spending habits</li></ul><button className="primary wide" onClick={finishWelcome}>Start using SpendWise</button></div></div>}

      {modal&&<div className="overlay"><form className="dialog" onSubmit={saveTx}><div className="panel-heading"><div><h2>{editing?"Edit transaction":"Add transaction"}</h2><p className="muted tiny">Record your money movement.</p></div><button type="button" className="icon-button" onClick={()=>setModal(false)}><X/></button></div><div className="segmented"><button type="button" className={tx.type==="income"?"selected":""} onClick={()=>setTx(t=>({...t,type:"income",category:INCOME_CATEGORIES.includes(t.category)?t.category:"Salary"}))}>+ Income</button><button type="button" className={tx.type==="expense"?"selected expense":""} onClick={()=>setTx(t=>({...t,type:"expense",category:CATEGORIES.some(c=>c.name===t.category)?t.category:"Needs"}))}>− Expense</button></div><Field label="Amount (₹)"><input className="control" type="number" min="0.01" step="0.01" required value={tx.amount||""} onChange={e=>setTx(t=>({...t,amount:Number(e.target.value)}))}/></Field><Field label="Category"><select className="control" value={tx.category} onChange={e=>setTx(t=>({...t,category:e.target.value}))}>{(tx.type==="income"?INCOME_CATEGORIES:CATEGORIES.map(c=>c.name)).map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Description"><input className="control" value={tx.description} onChange={e=>setTx(t=>({...t,description:e.target.value}))} placeholder="What was this transaction for?"/></Field><Field label="Date"><input className="control" type="date" required value={tx.date} onChange={e=>setTx(t=>({...t,date:e.target.value}))}/></Field><div className="button-row"><button type="button" className="soft" onClick={()=>setModal(false)}>Cancel</button><button className="primary" type="submit">{editing?"Update transaction":"Save transaction"}</button></div></form></div>}
    </main>
  );
}
