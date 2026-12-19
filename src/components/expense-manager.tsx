"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { EntryType, MoneyEntry, MonthlyInsights } from "@/components/demo-types";

type ExpenseManagerProps = {
  showForm: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
  onDataChanged: (summary: MonthlyInsights, entries: MoneyEntry[]) => void;
  isDemo: boolean;
};

const paymentModes = ["UPI", "CARD", "BANK", "CASH", "OTHER"];

export function ExpenseManager({
  showForm,
  onOpenForm,
  onCloseForm,
  onDataChanged,
  isDemo,
}: ExpenseManagerProps) {
  const [entries, setEntries] = useState<MoneyEntry[]>([]);
  const [insights, setInsights] = useState<MonthlyInsights>(() => createEmptyMonthlyInsights());
  const [date, setDate] = useState(() => formatLocalDate(new Date()));
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Groceries");
  const [entryType, setEntryType] = useState<EntryType>("expense");
  const [note, setNote] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | EntryType>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [noteSearch, setNoteSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isDemo);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadExpenses = useCallback(async () => {
    if (isDemo) {
      const summary = calculateMonthlyInsights(entries);
      setInsights(summary);
      onDataChanged(summary, entries);
      setLoading(false);
      return;
    }
    try {
      const { expenseRows, monthlySummary } = await fetchExpenseData();
      setError("");
      setEntries(expenseRows);
      setInsights(monthlySummary);
      onDataChanged(monthlySummary, expenseRows);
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
          onDataChanged(monthlySummary, expenseRows);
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
    if (!category.trim()) {
      setError("Enter a category.");
      return;
    }

    if (isDemo) {
      const existingEntry = editingId
        ? entries.find((entry) => entry.id === editingId)
        : undefined;
      const updatedEntry: MoneyEntry = {
        id: existingEntry?.id ?? crypto.randomUUID(),
        date,
        amountPaise,
        category: category.trim(),
        note: note.trim() || null,
        paymentMode,
        type: entryType,
        createdAt: existingEntry?.createdAt ?? new Date().toISOString(),
      };
      const updatedEntries = editingId
        ? entries.map((entry) => entry.id === editingId ? updatedEntry : entry)
        : [updatedEntry, ...entries];
      const summary = calculateMonthlyInsights(updatedEntries);
      setEntries(updatedEntries);
      setInsights(summary);
      onDataChanged(summary, updatedEntries);
      resetForm();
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
      setEditingId(null);
      onCloseForm();
      await loadExpenses();
    } catch {
      setError("Could not save the expense. Check that the API is running, then try again.");
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setEntryType("expense");
    setDate(formatLocalDate(new Date()));
    setAmount("");
    setCategory("Groceries");
    setNote("");
    setPaymentMode("UPI");
    setError("");
    onCloseForm();
  }

  function editEntry(entry: MoneyEntry) {
    setEditingId(entry.id);
    setEntryType(entry.type);
    setDate(entry.date);
    setAmount((entry.amountPaise / 100).toFixed(2));
    setCategory(entry.category);
    setNote(entry.note ?? "");
    setPaymentMode(entry.paymentMode);
    setError("");
    setConfirmDeleteId(null);
    onOpenForm();
  }

  async function deleteExpense(id: string) {
    if (isDemo) {
      const updatedEntries = entries.filter((entry) => entry.id !== id);
      const summary = calculateMonthlyInsights(updatedEntries);
      setEntries(updatedEntries);
      setInsights(summary);
      onDataChanged(summary, updatedEntries);
      setConfirmDeleteId(null);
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

  const categories = [...new Set(entries.map((entry) => entry.category))].sort((a, b) => a.localeCompare(b));
  const invalidDateRange = Boolean(startDate && endDate && endDate < startDate);
  const filteredEntries = entries
    .filter((entry) =>
      (typeFilter === "all" || entry.type === typeFilter) &&
      (categoryFilter === "all" || entry.category === categoryFilter) &&
      (!startDate || entry.date >= startDate) &&
      (!endDate || entry.date <= endDate) &&
      (!noteSearch.trim() || (entry.note ?? "").toLowerCase().includes(noteSearch.trim().toLowerCase())),
    )
    .sort((left, right) =>
      right.date.localeCompare(left.date) ||
      (right.createdAt ?? "").localeCompare(left.createdAt ?? ""),
    );
  const hasFilters = Boolean(
    typeFilter !== "all" || categoryFilter !== "all" || startDate || endDate || noteSearch.trim(),
  );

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
              {editingId
                ? `Edit ${entryType}`
                : entryType === "income" ? "Record income" : "Record an expense"}
            </h2>
            <button type="button" onClick={resetForm} className="text-sm text-[#718077] hover:text-[#214d35]">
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
          {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={saving}
            className="mt-5 h-11 rounded-full bg-[#214d35] px-5 text-sm font-semibold text-white hover:bg-[#193d2a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving
              ? "Saving…"
              : editingId
                ? "Save changes"
                : entryType === "income" ? "Save income" : "Save expense"}
          </button>
        </form>
      ) : null}

      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-semibold text-[#26372c]">Find transactions</h2>
          <p className="mt-1 text-xs text-[#87938a]">Filter by date, type, category, or note.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="grid gap-1.5 text-xs text-[#536158]">
            From
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            />
          </label>
          <label className="grid gap-1.5 text-xs text-[#536158]">
            To
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            />
          </label>
          <label className="grid gap-1.5 text-xs text-[#536158]">
            Type
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as "all" | EntryType)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            >
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-xs text-[#536158]">
            Category
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            >
              <option value="all">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-xs text-[#536158]">
            Search notes
            <input
              type="search"
              value={noteSearch}
              onChange={(event) => setNoteSearch(event.target.value)}
              placeholder="Search notes"
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {invalidDateRange ? (
            <p role="alert" className="text-sm text-red-700">The end date must be on or after the start date.</p>
          ) : (
            <p className="text-xs text-[#87938a]">
              Showing {filteredEntries.length} of {entries.length} transactions.
            </p>
          )}
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setTypeFilter("all");
                setCategoryFilter("all");
                setStartDate("");
                setEndDate("");
                setNoteSearch("");
              }}
              className="text-xs font-semibold text-[#2e6644] hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-[#26372c]">Transaction history</h2>
            <p className="mt-1 text-xs text-[#87938a]">Your income and expenses, newest first</p>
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
        ) : filteredEntries.length ? (
          <div className="mt-4 divide-y divide-[#edf1ed]">
            {filteredEntries.map((entry) => (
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
                {confirmDeleteId === entry.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#536158]">Delete this transaction?</span>
                    <button
                      type="button"
                      onClick={() => void deleteExpense(entry.id)}
                      className="rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg px-2 py-1 text-xs text-[#718077] hover:bg-[#f5f8f5]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    {isDemo ? (
                      <button
                        type="button"
                        onClick={() => editEntry(entry)}
                        aria-label={`Edit ${entry.category} ${entry.type}`}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
                      >
                        Edit
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label={`Delete ${entry.category} ${entry.type}`}
                      className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            {hasFilters
              ? "No transactions match these filters. Try broadening your search."
              : "No money activity yet. Record income or an expense to start tracking your finances."}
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
  const month = currentMonthKey();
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

export function calculateMonthlyInsights(entries: MoneyEntry[]): MonthlyInsights {
  const month = currentMonthKey();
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

function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
