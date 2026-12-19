"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import { DocumentExpiryReminders } from "@/components/document-expiry-reminders";
import { ExpenseManager } from "@/components/expense-manager";
import { VaultDocumentManager } from "@/components/vault-document-manager";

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

type MonthlyInsights = {
  month: string;
  totalAmountPaise: number;
  expenseCount: number;
  byCategory: { category: string; amountPaise: number }[];
};

type FamilyProfile = {
  id: string;
  name: string;
  relationship: string;
  photoUrl: string | null;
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
  Reminders: { label: "Review expiry reminders", target: "Reminders" },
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
  const [familyCount, setFamilyCount] = useState(0);
  const [insights, setInsights] = useState<MonthlyInsights | null>(
    () => isDemo ? createEmptyMonthlyInsights() : null,
  );
  const [insightsError, setInsightsError] = useState("");
  const firstName = user.displayName.trim().split(/\s+/)[0] || "there";
  const primaryAction = primaryActions[activeSection];
  const onExpenseDataChanged = useCallback((monthlyInsights: MonthlyInsights) => {
    setInsights(monthlyInsights);
    setInsightsError("");
  }, []);
  const onFamilyCountChanged = useCallback((count: number) => {
    setFamilyCount(count);
  }, []);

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
    <div className="flex min-h-screen w-full max-w-none overflow-hidden bg-[#f7f9f7]">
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
        <header className="flex h-[76px] items-center justify-between border-b border-[#e8ede9] bg-white/80 px-5 sm:px-8">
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
              insights={insights}
              insightsError={
                isDemo
                  ? "Demo money activity is temporary and resets when you refresh."
                  : insightsError
              }
              familyCount={familyCount}
              isDemo={isDemo}
            />
          ) : null}
          <div className={activeSection === "Money" ? "" : "hidden"}>
            <ExpenseManager
              showForm={showExpenseForm}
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
              />
            </div>
          ) : null}
          {activeSection === "Reminders" ? (
            <DocumentExpiryReminders isDemo={isDemo} />
          ) : null}
          {isDemo || activeSection === "Family" ? (
            <div className={activeSection === "Family" ? "" : "hidden"}>
              <FamilyProfiles
                isDemo={isDemo}
                showForm={showFamilyForm}
                onOpenForm={() => setShowFamilyForm(true)}
                onCloseForm={() => setShowFamilyForm(false)}
                onCountChanged={onFamilyCountChanged}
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
  insights,
  insightsError,
  familyCount,
  isDemo,
}: {
  onNavigate: (section: Section) => void;
  onAddTransaction: () => void;
  insights: MonthlyInsights | null;
  insightsError: string;
  familyCount: number;
  isDemo: boolean;
}) {
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Overview metrics">
        <MetricCard
          label="Total expenses"
          value={insights ? formatMoney(insights.totalAmountPaise) : "—"}
          detail={insights ? `${insights.expenseCount} this month` : insightsError || "Loading insights"}
          icon="↘"
        />
        <MetricCard label="Upcoming payments" value="0" detail="Nothing due soon" icon="◷" />
        <MetricCard
          label="Vault documents"
          value="Open"
          detail={isDemo ? "Temporary file preview; not encrypted" : "Private, encrypted file storage"}
          icon="▣"
        />
        <MetricCard
          label="Family profiles"
          value={isDemo ? String(familyCount) : "0"}
          detail="Profiles in your workspace"
          icon="◎"
        />
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#26372c]">Spending overview</h2>
              <p className="mt-1 text-xs text-[#87938a]">Your monthly expense activity</p>
            </div>
            <span className="rounded-lg border border-[#e8ede9] px-3 py-1.5 text-xs text-[#68766d]">
              This month⌄
            </span>
          </div>
          {insights?.byCategory.length ? (
            <div className="mt-6 space-y-3">
              {insights.byCategory.slice(0, 5).map((item) => {
                const share = Math.round(item.amountPaise * 100 / insights.totalAmountPaise);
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
                {insightsError || "Your spending story starts here"}
              </p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-[#87938a]">
                Add a transaction to see current-month totals and category insights.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("Money")}
                className="mt-3 text-xs font-semibold text-[#2e6644] hover:underline"
              >
                Go to Money Manager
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
            <QuickAction icon="▣" title="Add a document" detail="Keep a file in your vault" onClick={() => onNavigate("Vault")} />
            <QuickAction icon="◷" title="Create a reminder" detail="Remember an important date" onClick={() => onNavigate("Reminders")} />
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#26372c]">Recent activity</h2>
              <p className="mt-1 text-xs text-[#87938a]">Latest updates in your workspace</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("Money")}
              className="text-xs font-semibold text-[#2e6644] hover:underline"
            >
              View all
            </button>
          </div>
          <EmptyState icon="⌁" title="No activity yet" detail="Your recent expenses and updates will show here." />
        </div>
        <div className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
          <div>
            <h2 className="font-semibold text-[#26372c]">Coming up</h2>
            <p className="mt-1 text-xs text-[#87938a]">Upcoming reminders and payments</p>
          </div>
          <EmptyState icon="◷" title="You’re all clear" detail="New reminders will appear here when you add them." />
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

function FamilyProfiles({
  isDemo,
  showForm,
  onOpenForm,
  onCloseForm,
  onCountChanged,
}: {
  isDemo: boolean;
  showForm: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
  onCountChanged: (count: number) => void;
}) {
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [draftPhotoUrl, setDraftPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const photoUrls = useRef(new Set<string>());

  useEffect(() => () => {
    for (const url of photoUrls.current) {
      URL.revokeObjectURL(url);
    }
    photoUrls.current.clear();
  }, []);

  function revokePhoto(url: string) {
    if (photoUrls.current.delete(url)) {
      URL.revokeObjectURL(url);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (draftPhotoUrl) {
      revokePhoto(draftPhotoUrl);
      setDraftPhotoUrl(null);
    }
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Choose a PNG or JPEG photo.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose a photo smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    photoUrls.current.add(url);
    setDraftPhotoUrl(url);
    setError("");
  }

  function cancelForm() {
    if (draftPhotoUrl) {
      revokePhoto(draftPhotoUrl);
      setDraftPhotoUrl(null);
    }
    setName("");
    setRelationship("");
    setError("");
    onCloseForm();
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const profileName = name.trim();
    if (!profileName) {
      setError("Enter a name for this profile.");
      return;
    }

    const updatedProfiles = [{
      id: crypto.randomUUID(),
      name: profileName,
      relationship: relationship.trim() || "Family member",
      photoUrl: draftPhotoUrl,
    }, ...profiles];
    setProfiles(updatedProfiles);
    onCountChanged(updatedProfiles.length);
    setName("");
    setRelationship("");
    setDraftPhotoUrl(null);
    setError("");
    onCloseForm();
  }

  function deleteProfile(profile: FamilyProfile) {
    const updatedProfiles = profiles.filter((item) => item.id !== profile.id);
    setProfiles(updatedProfiles);
    onCountChanged(updatedProfiles.length);
    if (profile.photoUrl) {
      revokePhoto(profile.photoUrl);
    }
  }

  return (
    <section className="space-y-5">
      {isDemo ? (
        <p className="rounded-xl border border-[#e7d9b8] bg-[#fbf6e9] px-4 py-3 text-sm text-[#765f2f]">
          Family profiles and photos stay in browser memory and disappear when you refresh. Use sample photos only.
        </p>
      ) : null}
      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#718077]">Family profiles</p>
            <h2 className="mt-2 text-xl font-semibold text-[#26372c]">Your household, all in one place</h2>
            <p className="mt-1 text-sm text-[#78857c]">
              {isDemo
                ? "Add a name, relationship, and optional profile photo."
                : "Family profile management is not available in this prototype."}
            </p>
          </div>
          {isDemo ? (
            <button
              type="button"
              onClick={onOpenForm}
              className="h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
            >
              + Add a family profile
            </button>
          ) : null}
        </div>

        {showForm && isDemo ? (
          <form onSubmit={saveProfile} className="mt-5 rounded-xl border border-[#e8ede9] bg-[#fbfcfb] p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Name
                <input
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Alex Smith"
                  className="h-11 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Relationship
                <input
                  maxLength={50}
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value)}
                  placeholder="e.g. Partner, child, parent"
                  className="h-11 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158] sm:col-span-2">
                Profile photo (PNG or JPEG, up to 5 MB)
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handlePhotoChange}
                  className="rounded-xl border border-[#dfe7e1] bg-white px-3 py-2 text-sm text-[#536158] file:mr-3 file:rounded-full file:border-0 file:bg-[#edf3ef] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#214d35]"
                />
              </label>
            </div>
            {draftPhotoUrl ? (
              <div className="mt-4 flex items-center gap-3">
                <Image
                  src={draftPhotoUrl}
                  alt="Selected family profile preview"
                  width={56}
                  height={56}
                  unoptimized
                  className="size-14 rounded-full object-cover"
                />
                <span className="text-xs text-[#718077]">Photo preview</span>
              </div>
            ) : null}
            {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
            <div className="mt-4 flex gap-3">
              <button
                type="submit"
                className="h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
              >
                Save profile
              </button>
              <button
                type="button"
                onClick={cancelForm}
                className="h-10 rounded-full border border-[#dfe7e1] px-4 text-sm font-medium text-[#536158] hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {profiles.length ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {profiles.map((profile) => (
              <article key={profile.id} className="flex items-center gap-3 rounded-xl border border-[#edf1ed] p-4">
                {profile.photoUrl ? (
                  <Image
                    src={profile.photoUrl}
                    alt={`${profile.name} profile`}
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-[#edf3ef] font-semibold text-[#214d35]">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#34443a]">{profile.name}</p>
                  <p className="mt-1 text-xs text-[#87938a]">{profile.relationship}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteProfile(profile)}
                  aria-label={`Delete ${profile.name} profile`}
                  className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700"
                >
                  Delete
                </button>
              </article>
            ))}
          </div>
        ) : !showForm ? (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            {isDemo ? "No family profiles yet. Add one to get started." : "No profiles have been added."}
          </p>
        ) : null}
      </section>
    </section>
  );
}

function formatMoney(amountPaise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);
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
  const month = new Date().toISOString().slice(0, 7);
  return {
    month: `${month}-01`,
    totalAmountPaise: 0,
    expenseCount: 0,
    byCategory: [],
  };
}
