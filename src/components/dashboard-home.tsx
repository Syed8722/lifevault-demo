"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import Image from "next/image";
import { DocumentExpiryReminders } from "@/components/document-expiry-reminders";
import { FamilyProfileManager } from "@/components/family-profile-manager";
import { ExpenseManager } from "@/components/expense-manager";
import { getReminderStatus, ReminderManager } from "@/components/reminder-manager";
import { getDaysUntilExpiry, VaultDocumentManager } from "@/components/vault-document-manager";
import type {
  DemoDocumentSummary,
  DemoFamilyProfile,
  DemoReminder,
  MoneyEntry,
  MonthlyInsights,
} from "@/components/demo-types";

type DashboardUser = {
  id: string;
  email: string;
  displayName: string;
};

type DashboardWorkspace = {
  id: string;
  name: string;
  createdAt: string;
};

type Section = "Overview" | "Money" | "Vault" | "Reminders" | "Family";

const navigation: { name: Section; icon: string }[] = [
  { name: "Overview", icon: "⌂" },
  { name: "Money", icon: "↗" },
  { name: "Vault", icon: "▣" },
  { name: "Reminders", icon: "◷" },
  { name: "Family", icon: "◎" },
];

const primaryActions: Record<Section, { label: string; target: Section }> = {
  Overview: { label: "Add a transaction", target: "Money" },
  Money: { label: "Add a transaction", target: "Money" },
  Vault: { label: "Add a document", target: "Vault" },
  Reminders: { label: "Add a reminder", target: "Reminders" },
  Family: { label: "Add a family profile", target: "Family" },
};

export function DashboardHome({
  user,
  workspace,
  onSignOut,
}: {
  user: DashboardUser;
  workspace: DashboardWorkspace;
  onSignOut: () => void;
}) {
  const isDemo = user.id === "demo-user";
  const [activeSection, setActiveSection] = useState<Section>("Overview");
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showDocumentForm, setShowDocumentForm] = useState(false);
  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [transactions, setTransactions] = useState<MoneyEntry[]>([]);
  const [documents, setDocuments] = useState<DemoDocumentSummary[]>([]);
  const [profiles, setProfiles] = useState<DemoFamilyProfile[]>([]);
  const [reminders, setReminders] = useState<DemoReminder[]>([]);
  const [insights, setInsights] = useState<MonthlyInsights | null>(
    () => isDemo ? createEmptyMonthlyInsights() : null,
  );
  const [insightsError, setInsightsError] = useState("");
  const firstName = user.displayName.trim().split(/\s+/)[0] || "there";
  const primaryAction = primaryActions[activeSection];
  const onExpenseDataChanged = useCallback((monthlyInsights: MonthlyInsights, entries: MoneyEntry[]) => {
    setInsights(monthlyInsights);
    setTransactions(entries);
    setInsightsError("");
  }, []);
  const onDocumentsChanged = useCallback((items: DemoDocumentSummary[]) => setDocuments(items), []);
  const onProfilesChanged = useCallback((items: DemoFamilyProfile[]) => setProfiles(items), []);
  const onRemindersChanged = useCallback((items: DemoReminder[]) => setReminders(items), []);

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let active = true;
    fetchMonthlyInsights()
      .then((monthlyInsights) => {
        if (active) {
          setInsights(monthlyInsights);
          setInsightsError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setInsights(null);
          setInsightsError(
            error instanceof Error ? error.message : "Monthly insights could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isDemo]);

  return (
    <div className="flex min-h-screen w-full max-w-none overflow-x-clip bg-[#f7f9f7]">
      <aside className="hidden w-[244px] shrink-0 flex-col border-r border-[#e8ede9] bg-white px-5 py-6 lg:flex">
        <div className="flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-xl bg-[#214d35] text-lg font-semibold text-white">
            L
          </span>
          <span className="text-lg font-semibold tracking-tight">LifeVault</span>
        </div>

        <div className="mt-10 px-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa49d]">
            Workspace
          </p>
          <button
            type="button"
            className="mt-3 flex w-full items-center gap-3 rounded-xl border border-[#e8ede9] p-3 text-left hover:bg-[#f8faf8]"
          >
            <span className="grid size-9 place-items-center rounded-lg bg-[#edf3ef] text-sm font-semibold text-[#214d35]">
              {workspace.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{workspace.name}</span>
              <span className="mt-0.5 block text-xs text-[#87938a]">
                {isDemo ? "Temporary demo workspace" : "Private workspace"}
              </span>
            </span>
            <span className="text-xs text-[#87938a]">⌄</span>
          </button>
        </div>

        <nav className="mt-9 flex-1" aria-label="Main navigation">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa49d]">
            Manage
          </p>
          <div className="space-y-1">
            {navigation.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setActiveSection(item.name)}
                aria-current={activeSection === item.name ? "page" : undefined}
                className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition ${
                  activeSection === item.name
                    ? "bg-[#edf3ef] font-semibold text-[#214d35]"
                    : "text-[#68766d] hover:bg-[#f7f9f7] hover:text-[#26372c]"
                }`}
              >
                <span className="grid size-6 place-items-center text-base" aria-hidden="true">
                  {item.icon}
                </span>
                {item.name}
              </button>
            ))}
          </div>
        </nav>

        <div className="rounded-2xl bg-[#f5f8f5] p-4">
          <div className="grid size-8 place-items-center rounded-lg bg-white text-[#54705d]">✳</div>
          <p className="mt-3 text-sm font-semibold">
            {isDemo ? "Temporary demo data" : "Your data stays yours"}
          </p>
          <p className="mt-1 text-xs leading-5 text-[#7b887f]">
            {isDemo
              ? "Data stays in this tab and clears when you refresh or close it."
              : "Your workspace is private to your account."}
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-4 flex h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-[#68766d] hover:bg-[#f7f9f7]"
        >
          <span aria-hidden="true">↪</span>
          Sign out
        </button>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#e8ede9] bg-white/95 px-5 sm:px-8 backdrop-blur">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-[#214d35] font-semibold text-white">
              L
            </span>
            <span className="font-semibold">LifeVault</span>
          </div>
          <div className="hidden text-sm text-[#87938a] lg:block">
            {workspace.name} <span className="mx-2 text-[#c2cbc4]">/</span>
            <span className="font-medium text-[#34443a]">{activeSection}</span>
          </div>
          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            {isDemo ? (
              <span className="rounded-full border border-[#e7d9b8] bg-[#fbf6e9] px-3 py-1 text-[11px] font-semibold text-[#876d37]">
                DEMO
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setActiveSection("Reminders")}
              aria-label="Notifications"
              className="grid size-10 place-items-center rounded-full text-lg text-[#68766d] hover:bg-[#f1f5f2]"
            >
              ♧
            </button>
            <div className="flex items-center gap-2.5 border-l border-[#e8ede9] pl-3 sm:pl-4">
              <span className="grid size-9 place-items-center rounded-full bg-[#dce8df] text-sm font-semibold text-[#214d35]">
                {(user.displayName || user.email).slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-[140px] truncate text-sm font-medium text-[#34443a] sm:block">
                {user.displayName}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="ml-1 text-xs font-medium text-[#718077] hover:text-[#214d35] lg:hidden"
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="px-5 py-7 pb-24 sm:px-8 sm:py-9 lg:pb-9 xl:px-10">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-[#7c8980]">
                {isDemo ? "Interactive demo" : "Your private workspace"}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-[#1d2b22] sm:text-[34px]">
                {activeSection === "Overview" ? `Good evening, ${firstName}` : activeSection}
              </h1>
              <p className="mt-2 text-sm text-[#78857c]">
                {activeSection === "Overview"
                  ? "Here’s your personal overview."
                  : isDemo
                    ? demoSectionDescriptions[activeSection]
                    : sectionDescriptions[activeSection]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSection(primaryAction.target);
                if (primaryAction.target === "Money") {
                  setShowExpenseForm(true);
                }
                if (primaryAction.target === "Vault") {
                  setShowDocumentForm(true);
                }
                if (primaryAction.target === "Family") {
                  setShowFamilyForm(true);
                }
                if (primaryAction.target === "Reminders") {
                  setShowReminderForm(true);
                }
              }}
              className="flex h-11 items-center gap-2 rounded-full bg-[#214d35] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#193d2a]"
            >
              <span className="text-lg leading-none">+</span>
              {primaryAction.label}
            </button>
          </div>

          {activeSection === "Overview" ? (
            <OverviewContent
              onNavigate={setActiveSection}
              onAddTransaction={() => {
                setActiveSection("Money");
                setShowExpenseForm(true);
              }}
              onAddDocument={() => {
                setActiveSection("Vault");
                setShowDocumentForm(true);
              }}
              onAddReminder={() => {
                setActiveSection("Reminders");
                setShowReminderForm(true);
              }}
              insights={insights}
              insightsError={isDemo ? "" : insightsError}
              transactions={transactions}
              documents={documents}
              profiles={profiles}
              reminders={reminders}
              isDemo={isDemo}
            />
          ) : null}
          <div className={activeSection === "Money" ? "" : "hidden"}>
            <ExpenseManager
              showForm={showExpenseForm}
              onOpenForm={() => setShowExpenseForm(true)}
              onCloseForm={() => setShowExpenseForm(false)}
              onDataChanged={onExpenseDataChanged}
              isDemo={isDemo}
            />
          </div>
          {activeSection === "Vault" || isDemo ? (
            <div className={activeSection === "Vault" ? "" : "hidden"}>
              <VaultDocumentManager
                isDemo={isDemo}
                showForm={showDocumentForm}
                onCloseForm={() => setShowDocumentForm(false)}
                onDocumentsChanged={onDocumentsChanged}
              />
            </div>
          ) : null}
          {activeSection === "Reminders" || isDemo ? (
            <div className={activeSection === "Reminders" ? "" : "hidden"}>
              {isDemo ? (
                <ReminderManager
                  isDemo={isDemo}
                  showForm={showReminderForm}
                  onOpenForm={() => setShowReminderForm(true)}
                  onCloseForm={() => setShowReminderForm(false)}
                  onRemindersChanged={onRemindersChanged}
                />
              ) : null}
              <div className={isDemo ? "mt-5" : ""}>
                <DocumentExpiryReminders isDemo={isDemo} demoDocuments={documents} />
              </div>
            </div>
          ) : null}
          {isDemo || activeSection === "Family" ? (
            <div className={activeSection === "Family" ? "" : "hidden"}>
              <FamilyProfileManager
                isDemo={isDemo}
                showForm={showFamilyForm}
                onOpenForm={() => setShowFamilyForm(true)}
                onCloseForm={() => setShowFamilyForm(false)}
                onProfilesChanged={onProfilesChanged}
              />
            </div>
          ) : null}

          <p className="mt-8 text-center text-xs text-[#9aa49d]">
            {isDemo
              ? "Demo data stays in browser memory and is cleared when you refresh or close the tab."
              : "Your LifeVault workspace is private and only accessible to you."}
          </p>
        </div>

        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#e8ede9] bg-white px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden"
          aria-label="Mobile navigation"
        >
          {navigation.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setActiveSection(item.name)}
              aria-current={activeSection === item.name ? "page" : undefined}
              className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] ${
                activeSection === item.name
                  ? "font-semibold text-[#214d35]"
                  : "text-[#87938a]"
              }`}
            >
              <span className="text-lg" aria-hidden="true">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
}

const sectionDescriptions: Record<Exclude<Section, "Overview">, string> = {
  Money: "Keep track of spending and household budgets.",
  Vault: "Store private documents with encryption at rest.",
  Reminders: "Review documents that need attention before they expire.",
  Family: "Organize family profiles in your private workspace.",
};

const demoSectionDescriptions: Record<Exclude<Section, "Overview">, string> = {
  Money: "Track temporary income and expenses and explore the money summary.",
  Vault: "Add sample files for a browser-only preview; nothing is uploaded.",
  Reminders: "Reminder delivery is not enabled in the demo.",
  Family: "Create temporary family profiles with optional sample photos.",
};

function OverviewContent({
  onNavigate,
  onAddTransaction,
  onAddDocument,
  onAddReminder,
  insights,
  insightsError,
  transactions,
  documents,
  profiles,
  reminders,
  isDemo,
}: {
  onNavigate: (section: Section) => void;
  onAddTransaction: () => void;
  onAddDocument: () => void;
  onAddReminder: () => void;
  insights: MonthlyInsights | null;
  insightsError: string;
  transactions: MoneyEntry[];
  documents: DemoDocumentSummary[];
  profiles: DemoFamilyProfile[];
  reminders: DemoReminder[];
  isDemo: boolean;
}) {
  const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  const monthlyTransactions = transactions.filter((entry) => entry.date.startsWith(month));
  const income = insights?.incomeAmountPaise
    ?? monthlyTransactions.filter((entry) => entry.type === "income").reduce((sum, entry) => sum + entry.amountPaise, 0);
  const expenses = insights?.totalAmountPaise
    ?? monthlyTransactions.filter((entry) => entry.type === "expense").reduce((sum, entry) => sum + entry.amountPaise, 0);
  const net = insights?.netAmountPaise ?? income - expenses;
  const monthlyCategories = insights?.byCategory ?? [];
  const recentTransactions = [...transactions]
    .sort((left, right) => right.date.localeCompare(left.date) ||
      (right.createdAt ?? "").localeCompare(left.createdAt ?? ""))
    .slice(0, 5);
  const pendingReminders = reminders
    .filter((reminder) => {
      const status = getReminderStatus(reminder);
      return status === "Upcoming" || status === "Due";
    })
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  const upcomingReminders = pendingReminders.slice(0, 4);
  const expiryReminderDocuments = documents
    .filter((document) => document.isExpiryReminderDue && document.expiryDate)
    .sort((left, right) => (left.expiryDate ?? "").localeCompare(right.expiryDate ?? ""));
  const expiringDocuments = expiryReminderDocuments
    .slice(0, 4);
  const recentDocuments = [...documents]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 4);

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Overview metrics">
        <MetricCard
          label="Income this month"
          value={insights || isDemo ? formatMoney(income) : "—"}
          detail={insights ? `${insights.incomeCount ?? 0} transactions` : isDemo ? "No income recorded yet" : insightsError || "Loading insights"}
          icon="↗"
        />
        <MetricCard
          label="Expenses this month"
          value={insights || isDemo ? formatMoney(expenses) : "—"}
          detail={insights ? `${insights.expenseCount} transactions` : isDemo ? "No expenses recorded yet" : insightsError || "Loading insights"}
          icon="↘"
        />
        <MetricCard
          label="Net cash flow"
          value={insights || isDemo ? formatMoney(net) : "—"}
          detail={net >= 0 ? "Income is higher than expenses" : "Expenses are higher than income"}
          icon="₹"
        />
        <MetricCard
          label="Upcoming reminders"
          value={String(pendingReminders.length + expiryReminderDocuments.length)}
          detail={pendingReminders.length + expiryReminderDocuments.length
            ? "Manual reminders and document expiry"
            : "No reminders added"}
          icon="◷"
        />
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#26372c]">Spending overview</h2>
              <p className="mt-1 text-xs text-[#87938a]">Category breakdown for this month</p>
            </div>
            <span className="rounded-lg border border-[#e8ede9] px-3 py-1.5 text-xs text-[#68766d]">
              This month
            </span>
          </div>
          {monthlyCategories.length ? (
            <div className="mt-6 space-y-3">
              {monthlyCategories.slice(0, 5).map((item) => {
                const share = expenses > 0 ? Math.round(item.amountPaise * 100 / expenses) : 0;
                return (
                  <div key={item.category}>
                    <div className="mb-1.5 flex justify-between gap-3 text-xs">
                      <span className="text-[#536158]">{item.category}</span>
                      <span className="font-medium text-[#34443a]">{formatMoney(item.amountPaise)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#edf3ef]">
                      <div className="h-full rounded-full bg-[#548265]" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 flex h-[150px] flex-col items-center justify-center rounded-xl border border-dashed border-[#dfe7e1] bg-[#fbfcfb] px-5 text-center">
              <p className="text-sm font-medium text-[#536158]">
                {insightsError || "No expense categories yet"}
              </p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-[#87938a]">
                Add an expense to see the current-month category breakdown.
              </p>
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-3 text-xs font-semibold text-[#2e6644] hover:underline"
              >
                Add a transaction
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-semibold text-[#26372c]">Quick actions</h2>
              <p className="mt-1 text-xs text-[#87938a]">A shortcut to get started</p>
            </div>
            <span className="text-lg text-[#a2ada5]">↗</span>
          </div>
          <div className="mt-5 space-y-2.5">
            <QuickAction
              icon="+"
              title="Add income or expense"
              detail="Track money coming in or going out"
              onClick={onAddTransaction}
            />
            <QuickAction icon="▣" title="Add a document" detail="Keep a temporary sample in your vault" onClick={onAddDocument} />
            <QuickAction icon="◷" title="Create a reminder" detail="Remember an important date" onClick={onAddReminder} />
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#26372c]">Recent activity</h2>
              <p className="mt-1 text-xs text-[#87938a]">Your latest income and expenses</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("Money")}
              className="text-xs font-semibold text-[#2e6644] hover:underline"
            >
              View all
            </button>
          </div>
          {recentTransactions.length ? (
            <div className="mt-5 divide-y divide-[#edf1ed]">
              {recentTransactions.map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                    entry.type === "income" ? "bg-[#eaf4ed] text-[#2e6644]" : "bg-[#fbefec] text-[#a44e3d]"
                  }`} aria-hidden="true">
                    {entry.type === "income" ? "+" : "−"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#34443a]">{entry.note || entry.category}</p>
                    <p className="mt-1 text-xs text-[#87938a]">{entry.category} · {formatDate(entry.date)}</p>
                  </div>
                  <p className={`shrink-0 text-sm font-semibold ${
                    entry.type === "income" ? "text-[#2e6644]" : "text-[#34443a]"
                  }`}>
                    {entry.type === "income" ? "+" : "−"}{formatMoney(entry.amountPaise)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon="⌁" title="No activity yet" detail="Your recent income and expenses will appear here." />
          )}
        </div>
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div>
            <h2 className="font-semibold text-[#26372c]">Coming up</h2>
            <p className="mt-1 text-xs text-[#87938a]">Upcoming reminders and payments</p>
          </div>
          {upcomingReminders.length || expiringDocuments.length ? (
            <div className="mt-5 space-y-3">
              {upcomingReminders.map((reminder) => {
                const status = getReminderStatus(reminder);
                return (
                  <div key={reminder.id} className="flex items-start gap-3 rounded-xl bg-[#fafbfa] p-3">
                    <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                      status === "Due" ? "bg-[#fbf2e7] text-[#9a5c19]" : "bg-[#edf3ef] text-[#54705d]"
                    }`} aria-hidden="true">◷</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#34443a]">{reminder.title}</p>
                      <p className="mt-1 text-xs text-[#87938a]">{reminder.category} · {status} {formatDate(reminder.dueDate)}</p>
                    </div>
                  </div>
                );
              })}
              {expiringDocuments.map((document) => (
                <div key={document.id} className="flex items-start gap-3 rounded-xl bg-[#fafbfa] p-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#fbf2e7] text-[#9a5c19]" aria-hidden="true">▣</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#34443a]">{document.title}</p>
                    <p className="mt-1 text-xs text-[#87938a]">
                      Document expiry · {formatExpiryDateStatus(document.expiryDate ?? "")}
                    </p>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => onNavigate("Reminders")} className="text-xs font-semibold text-[#2e6644] hover:underline">
                View all reminders
              </button>
            </div>
          ) : (
            <EmptyState icon="◷" title="You’re all clear" detail="New reminders will appear here when you add them." />
          )}
        </div>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#26372c]">Recent documents</h2>
              <p className="mt-1 text-xs text-[#87938a]">
                {isDemo ? "Temporary files in this tab only" : "Latest documents in your vault"}
              </p>
            </div>
            <button type="button" onClick={() => onNavigate("Vault")} className="text-xs font-semibold text-[#2e6644] hover:underline">
              View vault
            </button>
          </div>
          {recentDocuments.length ? (
            <div className="mt-5 space-y-3">
              {recentDocuments.map((document) => (
                <div key={document.id} className="flex items-center gap-3 rounded-xl bg-[#fafbfa] p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf3ef] text-sm text-[#54705d]" aria-hidden="true">▣</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#34443a]">{document.title}</p>
                    <p className="mt-1 text-xs text-[#87938a]">
                      {document.owner} · {formatFileSize(document.sizeBytes)}
                      {document.expiryDate ? ` · Expires ${formatDate(document.expiryDate)}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon="▣" title="No documents yet" detail="Add a PDF or image to see it listed here." />
          )}
        </div>

        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#26372c]">Family</h2>
              <p className="mt-1 text-xs text-[#87938a]">{profiles.length} {profiles.length === 1 ? "profile" : "profiles"}</p>
            </div>
            <button type="button" onClick={() => onNavigate("Family")} className="text-xs font-semibold text-[#2e6644] hover:underline">
              Manage family
            </button>
          </div>
          {profiles.length ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {profiles.slice(0, 3).map((profile) => (
                <div key={profile.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-[#fafbfa] p-3">
                  {profile.photoUrl ? (
                    <Image
                      src={profile.photoUrl}
                      alt=""
                      width={36}
                      height={36}
                      unoptimized
                      className="size-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#dce8df] text-sm font-semibold text-[#214d35]">
                      {profile.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-[#34443a]">{profile.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-[#87938a]">{profile.relationship}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon="◎" title="No family profiles" detail="Add a profile to see your household summary here." />
          )}
        </div>
      </section>
    </>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: string;
}) {
  return (
    <article className="rounded-2xl border border-[#e7ece8] bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#728077]">{label}</p>
        <span className="grid size-9 place-items-center rounded-xl bg-[#edf3ef] text-base text-[#54705d]">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-[28px] font-semibold tracking-tight text-[#233329]">{value}</p>
      <p className="mt-1 text-xs text-[#87938a]">{detail}</p>
    </article>
  );
}

function QuickAction({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: string;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-[#edf1ed] p-3 text-left transition hover:border-[#d3dfd6] hover:bg-[#fbfcfb]"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-[#edf3ef] text-[#54705d]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-[#34443a]">{title}</span>
        <span className="mt-0.5 block text-xs text-[#87938a]">{detail}</span>
      </span>
      <span className="text-[#a2ada5]">›</span>
    </button>
  );
}

function EmptyState({ icon, title, detail }: { icon: string; title: string; detail: string }) {
  return (
    <div className="mt-5 flex min-h-28 items-center gap-4 rounded-xl bg-[#fafbfa] px-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-lg text-[#839087] shadow-sm">
        {icon}
      </span>
      <span>
        <span className="block text-sm font-medium text-[#536158]">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-[#87938a]">{detail}</span>
      </span>
    </div>
  );
}

function formatMoney(amountPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);
}

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatExpiryDateStatus(expiryDate: string) {
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
  return daysUntilExpiry < 0
    ? `Expired ${Math.abs(daysUntilExpiry)} ${Math.abs(daysUntilExpiry) === 1 ? "day" : "days"} ago`
    : daysUntilExpiry === 0
      ? "Expires today"
      : `Expires in ${daysUntilExpiry} ${daysUntilExpiry === 1 ? "day" : "days"}`;
}

async function fetchMonthlyInsights(): Promise<MonthlyInsights> {
  const response = await fetch("/api/insights/monthly", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? "Sign in with an account to load saved insights."
        : "Monthly insights could not be loaded.",
    );
  }
  return response.json() as Promise<MonthlyInsights>;
}

function createEmptyMonthlyInsights(): MonthlyInsights {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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
