"use client";

import { useState } from "react";
import { DashboardHome } from "@/components/dashboard-home";

const demoUser = {
  id: "demo-user",
  email: "demo@lifevault.local",
  displayName: "Demo User",
};

const demoWorkspace = {
  id: "demo-workspace",
  name: "Personal",
  createdAt: "2026-12-17T00:00:00Z",
};

export function DemoApp() {
  const [entered, setEntered] = useState(false);

  if (entered) {
    return (
      <DashboardHome
        user={demoUser}
        workspace={demoWorkspace}
        onSignOut={() => setEntered(false)}
      />
    );
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="w-full max-w-xl rounded-3xl border border-[#e7ece8] bg-white p-7 shadow-sm sm:p-10">
        <div className="grid size-14 place-items-center rounded-2xl bg-[#214d35] text-xl font-semibold text-white">
          LV
        </div>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-[#688071]">
          Interactive demo
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#1d2b22]">
          Welcome to LifeVault
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#718077]">
          Explore the Money Manager, family profiles, and document vault using temporary data stored only in this browser tab.
        </p>
        <div className="mt-6 rounded-2xl border border-[#e7d9b8] bg-[#fbf6e9] p-4 text-sm leading-6 text-[#765f2f]">
          Demo data is not saved or sent to a server. Files are not encrypted in demo mode. Use sample,
          non-sensitive documents only; everything disappears when you refresh or close the tab.
        </div>
        <button
          type="button"
          onClick={() => setEntered(true)}
          className="mt-7 h-12 w-full rounded-full bg-[#214d35] px-5 text-sm font-semibold text-white transition hover:bg-[#193d2a]"
        >
          Enter demo workspace
        </button>
        <p className="mt-4 text-center text-xs text-[#9aa49d]">
          Demo only · no account or real data required
        </p>
      </section>
    </main>
  );
}
