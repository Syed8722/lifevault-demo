"use client";

import { useEffect, useState } from "react";
import { getDaysUntilExpiry } from "@/components/vault-document-manager";
import type { DemoDocumentSummary } from "@/components/demo-types";

type ExpiringDocument = {
  id: string;
  title: string;
  fileName: string;
  expiryDate: string | null;
  effectiveReminderDaysBefore: number;
  isExpiryReminderDue: boolean;
};

export function DocumentExpiryReminders({
  isDemo,
  demoDocuments = [],
}: {
  isDemo: boolean;
  demoDocuments?: DemoDocumentSummary[];
}) {
  const [documents, setDocuments] = useState<ExpiringDocument[]>([]);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState("");
  const demoReminders = demoDocuments
    .filter((document) => document.isExpiryReminderDue && document.expiryDate)
    .sort((left, right) => (left.expiryDate ?? "").localeCompare(right.expiryDate ?? ""));

  useEffect(() => {
    if (isDemo) {
      return;
    }

    let active = true;
    fetch("/api/vault/documents", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await responseError(response));
        }
        return await response.json() as ExpiringDocument[];
      })
      .then((result) => {
        if (active) {
          setDocuments(result.filter((document) => document.isExpiryReminderDue));
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load expiry reminders.");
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
  }, [isDemo]);

  return (
    <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
      <div>
        <h2 className="font-semibold text-[#26372c]">Document expiry reminders</h2>
        <p className="mt-1 text-xs text-[#87938a]">
          Alerts appear here from each document&apos;s reminder date through its expiry date.
        </p>
      </div>
      {isDemo ? (
        demoReminders.length ? (
          <div className="mt-4 divide-y divide-[#edf1ed]">
            {demoReminders.map((document) => (
              <article key={document.id} className="flex items-center gap-3 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fbf2e7] text-[#9a5c19]" aria-hidden="true">
                  ◷
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#34443a]">{document.title}</p>
                  <p className="mt-1 truncate text-xs text-[#87938a]">
                    {document.fileName} · {expiryStatus(document.expiryDate)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            No documents need an expiry reminder right now. Reminders are temporary and do not send notifications.
          </p>
        )
      ) : error ? (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : loading ? (
        <p className="mt-5 text-sm text-[#87938a]">Checking document expiry dates…</p>
      ) : documents.length ? (
        <div className="mt-4 divide-y divide-[#edf1ed]">
          {documents.map((document) => (
            <article key={document.id} className="flex flex-wrap items-center gap-3 py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fbf2e7] text-[#9a5c19]">
                ◷
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#34443a]">{document.title}</p>
                <p className="mt-1 truncate text-xs text-[#87938a]">
                  {document.fileName} · {expiryStatus(document.expiryDate)}
                </p>
              </div>
              <a
                href={`/api/vault/documents/${document.id}/view`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
              >
                View document
              </a>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
          No documents need an expiry reminder right now.
        </p>
      )}
    </section>
  );
}

function expiryStatus(expiryDate: string | null) {
  if (!expiryDate) {
    return "Expiry date reached";
  }
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
  return daysUntilExpiry < 0
    ? `Expired ${Math.abs(daysUntilExpiry)} ${Math.abs(daysUntilExpiry) === 1 ? "day" : "days"} ago`
    : daysUntilExpiry === 0
      ? "Expires today"
      : `Expires in ${daysUntilExpiry} ${daysUntilExpiry === 1 ? "day" : "days"}`;
}

async function responseError(response: Response) {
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
