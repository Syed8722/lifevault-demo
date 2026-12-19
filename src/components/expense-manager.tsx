"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type EntryType = "expense" | "income";

type MoneyEntry = {
  id: string;
  date: string;
  amountPaise: number;
  category: string;
  note: string | null;
  paymentMode: string;
  type: EntryType;
};

type MonthlyInsights = {
  month: string;
  totalAmountPaise: number;
  expenseCount: number;
  byCategory: { category: string; amountPaise: number }[];
  incomeAmountPaise?: number;
  incomeCount?: number;
  netAmountPaise?: number;
};

type ExpenseManagerProps = {
  showForm: boolean;
  onCloseForm: () => void;
  onDataChanged: (summary: MonthlyInsights) => void;
  isDemo: boolean;
};

const paymentModes = ["UPI", "CARD", "BANK", "CASH", "OTHER"];

export function ExpenseManager({
  showForm,
  onCloseForm,
  onDataChanged,
  isDemo,
}: ExpenseManagerProps) {
  const [entries, setEntries] = useState<MoneyEntry[]>([]);
  const [insights, setInsights] = useState<MonthlyInsights>(() => createEmptyMonthlyInsights());
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Groceries");
  const [entryType, setEntryType] = useState<EntryType>("expense");
  const [note, setNote] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [loading, setLoading] = useState(!isDemo);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadExpenses = useCallback(async () => {
    if (isDemo) {
      const summary = calculateMonthlyInsights(entries);
      setInsights(summary);
      onDataChanged(summary);
      setLoading(false);
      return;
    }
    try {
      const { expenseRows, monthlySummary } = await fetchExpenseData();
      setError("");
      setEntries(expenseRows);
      setInsights(monthlySummary);
      onDataChanged(monthlySummary);
    } catch (loadError) {
      setError(loadError instanceof Error
        ? loadError.message
        : "Could not reach LifeVault. Check that the API and database are running.");
    } finally {
      setLoading(false);
    }
  }, [entries, isDemo, onDataChanged]);

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let active = true;
    fetchExpenseData()
      .then(({ expenseRows, monthlySummary }) => {
        if (active) {
          setEntries(expenseRows);
          setInsights(monthlySummary);
          setError("");
          onDataChanged(monthlySummary);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error
            ? loadError.message
            : "Could not reach LifeVault. Check that the API and database are running.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isDemo, onDataChanged]);

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountPaise = parseAmountToPaise(amount);
    if (amountPaise === null) {
      setError("Enter a valid amount with no more than two decimal places.");
      return;
    }

    if (isDemo) {
      const updatedEntries = [
        {
          id: crypto.randomUUID(),
          date,
          amountPaise,
          category: category.trim(),
          note: note.trim() || null,
          paymentMode,
          type: entryType,
        },
        ...entries,
      ];
      const summary = calculateMonthlyInsights(updatedEntries);
      setEntries(updatedEntries);
      setInsights(summary);
      onDataChanged(summary);
      setAmount("");
      setNote("");
      onCloseForm();
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date,
          amountPaise,
          category: category.trim(),
          note: note.trim() || null,
          paymentMode,
        }),
      });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }

      setAmount("");
      setNote("");
      onCloseForm();
      await loadExpenses();
    } catch {
      setError("Could not save the expense. Check that the API is running, then try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(id: string) {
    if (isDemo) {
      const updatedEntries = entries.filter((entry) => entry.id !== id);
      const summary = calculateMonthlyInsights(updatedEntries);
      setEntries(updatedEntries);
      setInsights(summary);
      onDataChanged(summary);
      return;
    }

    setError("");
    try {
      const response = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }
      await loadExpenses();
    } catch {
      setError("Could not delete the expense. Check that the API is running, then try again.");
    }
  }

  return (
    <div className="space-y-5">
      {isDemo ? (
        <p className="rounded-xl border border-[#e7d9b8] bg-[#fbf6e9] px-4 py-3 text-sm text-[#765f2f]">
          Demo income and expenses are temporary and reset when you refresh. Don&apos;t enter real financial information here.
        </p>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-[#26372c]">Money this month</h2>
            <p className="mt-1 text-xs text-[#87938a]">
              {insights
                ? `${insights.incomeCount ?? 0} income · ${insights.expenseCount} ${insights.expenseCount === 1 ? "expense" : "expenses"}`
                : "Monthly income and expense totals"}
            </p>
          </div>
          <div className="grid gap-3 text-right sm:grid-cols-3">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#87938a]">Income</p>
              <p className="mt-1 font-semibold text-[#2e6644]">
                {insights ? formatMoney(insights.incomeAmountPaise ?? 0) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#87938a]">Expenses</p>
              <p className="mt-1 font-semibold text-[#26372c]">
                {insights ? formatMoney(insights.totalAmountPaise) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#87938a]">Net</p>
              <p className="mt-1 font-semibold text-[#26372c]">
                {insights ? formatMoney(insights.netAmountPaise ?? -insights.totalAmountPaise) : "—"}
              </p>
            </div>
          </div>
        </div>
        {insights?.byCategory.length ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.byCategory.map((item) => (
              <div key={item.category} className="flex items-center justify-between rounded-xl bg-[#f7f9f7] px-4 py-3">
                <span className="text-sm text-[#536158]">{item.category}</span>
                <span className="text-sm font-semibold text-[#34443a]">{formatMoney(item.amountPaise)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-3 text-sm text-[#87938a]">
            Add expenses this month to see category insights.
          </p>
        )}
      </section>

      {showForm ? (
        <form onSubmit={submitEntry} className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-[#26372c]">
              {entryType === "income" ? "Record income" : "Record an expense"}
            </h2>
            <button type="button" onClick={onCloseForm} className="text-sm text-[#718077] hover:text-[#214d35]">
              Cancel
            </button>
          </div>
          {isDemo ? (
            <div className="mb-4 inline-flex rounded-xl bg-[#f5f8f5] p-1" aria-label="Transaction type">
              {(["expense", "income"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={entryType === type}
                  onClick={() => {
                    setEntryType(type);
                    setCategory(type === "income" ? "Salary" : "Groceries");
                  }}
                  className={`rounded-lg px-4 py-2 text-sm font-medium ${
                    entryType === type ? "bg-white text-[#214d35] shadow-sm" : "text-[#718077]"
                  }`}
                >
                  {type === "income" ? "Income" : "Expense"}
                </button>
              ))}
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Amount (INR)
              <input
                required
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Date
              <input
                required
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Category
              <input
                required
                maxLength={50}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Groceries"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Payment method
              <select
                value={paymentMode}
                onChange={(event) => setPaymentMode(event.target.value)}
                className="h-11 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
              >
                {paymentModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158] sm:col-span-2">
              Note (optional)
              <input
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={entryType === "income" ? "What was this income for?" : "What was this expense for?"}
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-5 h-11 rounded-full bg-[#214d35] px-5 text-sm font-semibold text-white hover:bg-[#193d2a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving…" : entryType === "income" ? "Save income" : "Save expense"}
          </button>
        </form>
      ) : null}

      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-[#26372c]">Money history</h2>
            <p className="mt-1 text-xs text-[#87938a]">Your latest income and expenses</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadExpenses();
            }}
            disabled={loading}
            className="text-xs font-semibold text-[#2e6644] hover:underline disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
        {loading ? (
          <p className="mt-5 text-sm text-[#87938a]">Loading money activity…</p>
        ) : entries.length ? (
          <div className="mt-4 divide-y divide-[#edf1ed]">
            {entries.map((entry) => (
              <article key={entry.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  entry.type === "income" ? "bg-[#eaf4ed] text-[#2e6644]" : "bg-[#edf3ef] text-[#54705d]"
                }`}>
                  {entry.type === "income" ? "↗" : "↘"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#34443a]">{entry.category}</p>
                  <p className="mt-1 text-xs text-[#87938a]">
                    {entry.date} · {entry.type === "income" ? "Income" : "Expense"} · {entry.paymentMode}{entry.note ? ` · ${entry.note}` : ""}
                  </p>
                </div>
                <p className={`text-sm font-semibold ${
                  entry.type === "income" ? "text-[#2e6644]" : "text-[#26372c]"
                }`}>
                  {entry.type === "income" ? "+" : "−"}{formatMoney(entry.amountPaise)}
                </p>
                <button
                  type="button"
                  onClick={() => void deleteExpense(entry.id)}
                  aria-label={`Delete ${entry.category} ${entry.type}`}
                  className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700"
                >
                  Delete
                </button>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            No money activity yet. Record income or an expense to start tracking your finances.
          </p>
        )}
      </section>
    </div>
  );
}

async function responseError(response: Response) {
  if (response.status === 401) {
    return "Sign in with an account to save and view private expenses. Demo mode is not persistent.";
  }
  try {
    const body: { detail?: unknown; error?: unknown; title?: unknown } = await response.json();
    const detail = body.detail ?? body.error ?? body.title;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  } catch {
    return `The request failed (${response.status}).`;
  }
  return `The request failed (${response.status}).`;
}

async function fetchExpenseData() {
  const [expensesResponse, insightsResponse] = await Promise.all([
    fetch("/api/expenses", { cache: "no-store" }),
    fetch("/api/insights/monthly", { cache: "no-store" }),
  ]);
  if (!expensesResponse.ok) {
    throw new Error(await responseError(expensesResponse));
  }
  if (!insightsResponse.ok) {
    throw new Error(await responseError(insightsResponse));
  }

  const [expenseRows, monthlySummary] = await Promise.all([
    expensesResponse.json() as Promise<Omit<MoneyEntry, "type">[]>,
    insightsResponse.json() as Promise<MonthlyInsights>,
  ]);
  return {
    expenseRows: expenseRows.map((expense) => ({ ...expense, type: "expense" as const })),
    monthlySummary,
  };
}

function parseAmountToPaise(value: string) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const paise = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(paise) && paise > 0 && paise <= 100_000_000_000
    ? paise
    : null;
}

function formatMoney(amountPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);
}

function createEmptyMonthlyInsights(): MonthlyInsights {
  const month = new Date().toISOString().slice(0, 7);
  return {
    month: `${month}-01`,
    totalAmountPaise: 0,
    expenseCount: 0,
    byCategory: [],
    incomeAmountPaise: 0,
    incomeCount: 0,
    netAmountPaise: 0,
  };
}

function calculateMonthlyInsights(entries: MoneyEntry[]): MonthlyInsights {
  const month = new Date().toISOString().slice(0, 7);
  const currentMonthEntries = entries.filter((entry) => entry.date.startsWith(month));
  const currentMonthExpenses = currentMonthEntries.filter((entry) => entry.type === "expense");
  const currentMonthIncome = currentMonthEntries.filter((entry) => entry.type === "income");
  const categoryTotals = new Map<string, number>();
  for (const expense of currentMonthExpenses) {
    categoryTotals.set(
      expense.category,
      (categoryTotals.get(expense.category) ?? 0) + expense.amountPaise,
    );
  }

  return {
    month: `${month}-01`,
    totalAmountPaise: currentMonthExpenses.reduce(
      (total, expense) => total + expense.amountPaise,
      0,
    ),
    expenseCount: currentMonthExpenses.length,
    incomeAmountPaise: currentMonthIncome.reduce((total, entry) => total + entry.amountPaise, 0),
    incomeCount: currentMonthIncome.length,
    netAmountPaise: currentMonthIncome.reduce((total, entry) => total + entry.amountPaise, 0)
      - currentMonthExpenses.reduce((total, entry) => total + entry.amountPaise, 0),
    byCategory: [...categoryTotals]
      .map(([category, amountPaise]) => ({ category, amountPaise }))
      .sort((left, right) => right.amountPaise - left.amountPaise),
  };
}
