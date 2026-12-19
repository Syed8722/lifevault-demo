"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { DashboardHome } from "@/components/dashboard-home";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            ux_mode?: "popup";
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type: "standard";
              theme: "outline";
              size: "large";
              shape: "pill";
              text: "signin_with";
              width: number;
            },
          ) => void;
        };
      };
    };
  }
}

type SessionStatus =
  | { state: "checking" }
  | { state: "signed-out" }
  | {
      state: "signed-in";
      user: { id: string; email: string; displayName: string };
      workspace: {
        id: string;
        name: string;
        createdAt: string;
      };
    }
  | { state: "error"; message: string };

export function LifeVaultLogin() {
  const [status, setStatus] = useState<SessionStatus>({ state: "checking" });
  const [signingIn, setSigningIn] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  async function refreshSession() {
    setStatus({ state: "checking" });
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      if (response.status === 401) {
        setStatus({ state: "signed-out" });
        return;
      }
      if (!response.ok) {
        setStatus({ state: "error", message: "LifeVault is temporarily unavailable." });
        return;
      }
      setStatus(await response.json());
    } catch {
      setStatus({ state: "error", message: "Could not connect to LifeVault." });
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          setStatus({ state: "signed-out" });
          return;
        }
        if (!response.ok) {
          setStatus({ state: "error", message: "LifeVault is temporarily unavailable." });
          return;
        }
        setStatus(await response.json());
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus({ state: "error", message: "Could not connect to LifeVault." });
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (status.state !== "signed-out") return;

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const mount = document.getElementById("google-sign-in");
    if (!mount) return;

    const initialize = () => {
      if (!window.google) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        callback: async (response) => {
          setSigningIn(true);
          try {
            const login = await fetch("/api/auth/google", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ idToken: response.credential }),
            });
            if (!login.ok) {
              setStatus({
                state: "error",
                message: "Google sign-in could not be verified.",
              });
              return;
            }
            await refreshSession();
          } catch {
            setStatus({ state: "error", message: "Could not sign in." });
          } finally {
            setSigningIn(false);
          }
        },
      });
      mount.replaceChildren();
      window.google.accounts.id.renderButton(mount, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "signin_with",
        width: 300,
      });
    };

    if (window.google) {
      initialize();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initialize;
    document.head.appendChild(script);
  }, [status.state]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setStatus({ state: "signed-out" });
  }

  async function loginToDemo() {
    setSigningIn(true);
    try {
      const response = await fetch("/api/auth/demo", { method: "POST" });
      if (!response.ok) {
        setStatus({ state: "error", message: "Demo sign-in is unavailable." });
        return;
      }
      await refreshSession();
    } catch {
      setStatus({ state: "error", message: "Could not start demo mode." });
    } finally {
      setSigningIn(false);
    }
  }

  async function submitPasswordAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSigningIn(true);
    setAuthMessage("");
    try {
      const response = await fetch(
        authMode === "register"
          ? "/api/auth/password/register"
          : "/api/auth/password/login",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            ...(authMode === "register" ? { displayName } : {}),
          }),
        },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setAuthMessage(body?.error ?? "Could not authenticate. Please try again.");
        return;
      }

      await refreshSession();
    } catch {
      setAuthMessage("Could not connect to LifeVault.");
    } finally {
      setSigningIn(false);
    }
  }

  async function requestPasswordReset() {
    if (!email) {
      setAuthMessage("Enter your email address first.");
      return;
    }
    setSigningIn(true);
    setAuthMessage("");
    try {
      const response = await fetch("/api/auth/password/reset/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null) as
        | { message?: string; error?: string }
        | null;
      setAuthMessage(
        body?.message ??
        body?.error ??
        (response.ok
          ? "If the account exists, a password reset email will be sent."
          : "Password reset could not be requested."),
      );
    } catch {
      setAuthMessage("Could not request password reset.");
    } finally {
      setSigningIn(false);
    }
  }

  if (status.state === "checking") {
    return (
      <main className="grid min-h-screen w-full place-items-center px-5">
        <StatusCard title="Checking workspace" description="Verifying your private session..." />
      </main>
    );
  }

  if (status.state === "signed-in") {
    return (
      <DashboardHome
        user={status.user}
        workspace={status.workspace}
        onSignOut={() => void logout()}
      />
    );
  }

  if (status.state === "error") {
    return (
      <main className="grid min-h-screen w-full place-items-center px-5">
        <div className="w-full max-w-sm">
        <StatusCard title="Setup required" description={status.message} />
        <button
          type="button"
          onClick={() => void refreshSession()}
          className="mt-5 h-12 w-full rounded-full border border-[#d8e1db] text-sm font-semibold"
        >
          Try again
        </button>
        </div>
      </main>
    );
  }

  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
  const isDevelopment = process.env.NODE_ENV === "development";

  if (!googleConfigured && !isDevelopment) {
    return (
      <main className="grid min-h-screen w-full place-items-center px-5">
        <StatusCard
          title="Setup required"
          description="Google sign-in is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID."
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full">
      <section className="grid min-h-screen w-full lg:grid-cols-[minmax(0,1fr)_minmax(420px,480px)]">
        <div className="flex flex-col justify-between bg-[#f4f7f5] px-7 py-8 sm:px-12 sm:py-10 lg:px-16 lg:py-14">
          <Link href="/" className="flex items-center gap-3" aria-label="LifeVault home">
            <span className="grid size-10 place-items-center rounded-xl bg-[#214d35] text-lg font-semibold text-white shadow-sm">
              L
            </span>
            <span className="text-xl font-semibold tracking-tight text-[#17211b]">LifeVault</span>
          </Link>
          <div className="my-12 max-w-3xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-[#607267]">
              Your private life, organized
            </p>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-[#17211b] sm:text-5xl xl:text-6xl">
              One secure place for everything that matters.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#667169]">
              Keep documents, household finances, reminders, and family details private to
              your workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#718077]">
            <span>Private workspace</span>
            <span>Google sign-in</span>
            <span>Encrypted at rest</span>
          </div>
        </div>
        <div className="flex items-center justify-center border-t border-[#edf1ed] bg-[#f8faf8] px-6 py-10 sm:px-10 lg:border-l lg:border-t-0">
          <div className="w-full max-w-sm text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#e8efe9] text-xl font-semibold text-[#214d35]">
        LV
      </div>
      <h2 className="mt-6 text-2xl font-semibold tracking-tight text-[#17211b]">Welcome to LifeVault</h2>
      <p className="mt-3 text-sm leading-6 text-[#718077]">
        Sign in or create an account to open your private workspace.
      </p>

      <div className="mt-7 grid grid-cols-2 rounded-full bg-[#edf2ee] p-1">
        {(["login", "register"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              setAuthMode(mode);
              setAuthMessage("");
            }}
            className={`h-10 rounded-full text-sm font-medium transition ${
              authMode === mode
                ? "bg-white text-[#214d35] shadow-sm"
                : "text-[#718077] hover:text-[#34443a]"
            }`}
          >
            {mode === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <form className="mt-5 space-y-3 text-left" onSubmit={submitPasswordAuth}>
        {authMode === "register" ? (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#536158]">Your name</span>
            <input
              autoComplete="name"
              maxLength={100}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              value={displayName}
              className="h-11 w-full rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#17211b] outline-none transition placeholder:text-[#69766d] focus:border-[#73917b] focus:ring-2 focus:ring-[#dce8df]"
              placeholder="Name"
            />
          </label>
        ) : null}
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#536158]">Email address</span>
          <input
            autoComplete="email"
            maxLength={320}
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
            className="h-11 w-full rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#17211b] outline-none transition placeholder:text-[#69766d] focus:border-[#73917b] focus:ring-2 focus:ring-[#dce8df]"
            placeholder="you@example.com"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#536158]">Password</span>
          <input
            autoComplete={authMode === "register" ? "new-password" : "current-password"}
            maxLength={128}
            minLength={authMode === "register" ? 12 : 1}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
            className="h-11 w-full rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#17211b] outline-none transition placeholder:text-[#69766d] focus:border-[#73917b] focus:ring-2 focus:ring-[#dce8df]"
            placeholder={authMode === "register" ? "At least 12 characters" : "Your password"}
          />
        </label>
        {authMessage ? (
          <p role="alert" className="text-left text-xs leading-5 text-[#a33d32]">
            {authMessage}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={signingIn}
          className="h-12 w-full rounded-full bg-[#214d35] text-sm font-semibold text-white transition hover:bg-[#193d2a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {signingIn
            ? "Please wait..."
            : authMode === "register"
              ? "Create your private workspace"
              : "Sign in with email"}
        </button>
      </form>

      {authMode === "login" ? (
        <button
          type="button"
          onClick={requestPasswordReset}
          disabled={signingIn}
          className="mt-4 text-xs font-medium text-[#55705f] hover:text-[#214d35]"
        >
          Forgot your password?
        </button>
      ) : null}

      {googleConfigured ? (
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-[#9aa49d]">
            <span className="h-px flex-1 bg-[#dfe7e1]" />
            or continue with
            <span className="h-px flex-1 bg-[#dfe7e1]" />
          </div>
          <div
            id="google-sign-in"
            className="flex min-h-11 justify-center"
            aria-busy={signingIn}
          />
        </>
      ) : null}
      {isDevelopment ? (
        <>
          {!googleConfigured ? (
            <div className="my-4 flex items-center gap-3 text-xs text-[#9aa49d]">
              <span className="h-px flex-1 bg-[#dfe7e1]" />
              demo
              <span className="h-px flex-1 bg-[#dfe7e1]" />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void loginToDemo()}
            disabled={signingIn}
            className="h-12 w-full rounded-full border border-[#d8e1db] bg-white text-sm font-semibold text-[#536158] transition hover:border-[#bdcbc1] hover:bg-[#f8faf8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Continue with demo account
          </button>
        </>
      ) : null}
      <p className="mt-5 text-xs leading-5 text-[#8a958d]">
        Password reset and email verification are not available yet. Keep your password safe.
      </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatusCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-[#dfe7e1] bg-white p-6 text-center">
      <div className="mx-auto size-8 animate-pulse rounded-full bg-[#dce8df]" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-[#718077]">{description}</p>
    </div>
  );
}
