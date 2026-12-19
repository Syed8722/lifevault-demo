"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import type { DemoDocumentSummary } from "@/components/demo-types";

type VaultDocument = {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  activeFrom: string | null;
  expiryDate: string | null;
  reminderDaysBefore: number | null;
  effectiveReminderDaysBefore: number;
  isExpiryReminderDue: boolean;
  demoUrl?: string;
};

type VaultDocumentManagerProps = {
  isDemo: boolean;
  showForm: boolean;
  onCloseForm: () => void;
  onDocumentsChanged: (documents: DemoDocumentSummary[]) => void;
};

const maxFileSizeBytes = 10 * 1024 * 1024;

export function VaultDocumentManager({
  isDemo,
  showForm,
  onCloseForm,
  onDocumentsChanged,
}: VaultDocumentManagerProps) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(!isDemo);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [savingDocumentReminderId, setSavingDocumentReminderId] = useState("");
  const [reminderOverrideInputs, setReminderOverrideInputs] =
    useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [expiryFilter, setExpiryFilter] = useState("all");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const demoObjectUrls = useRef(new Set<string>());

  useEffect(() => {
    onDocumentsChanged(documents.map((document) => ({
      id: document.id,
      title: document.title,
      fileName: document.fileName,
      contentType: document.contentType,
      sizeBytes: document.sizeBytes,
      owner: "You",
      issueDate: document.activeFrom,
      expiryDate: document.expiryDate,
      createdAt: document.createdAt,
      isExpiryReminderDue: document.isExpiryReminderDue,
    })));
  }, [documents, onDocumentsChanged]);

  useEffect(() => () => {
    for (const url of demoObjectUrls.current) {
      URL.revokeObjectURL(url);
    }
    demoObjectUrls.current.clear();
  }, []);

  async function loadDocuments() {
    if (isDemo) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/vault/documents", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }
      setDocuments(await response.json() as VaultDocument[]);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load vault documents.");
    } finally {
      setLoading(false);
    }
  }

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
        return await response.json() as VaultDocument[];
      })
      .then((result) => {
        if (active) {
          setDocuments(result);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load vault documents.");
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

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    const activeFrom = data.get("activeFrom");
    const expiryDate = data.get("expiryDate");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a non-empty PDF, PNG, or JPEG file.");
      return;
    }
    if (file.size > maxFileSizeBytes) {
      setError("Documents must be 10 MiB or smaller.");
      return;
    }
    if (!isSupportedDocument(file)) {
      setError("Choose a PDF, PNG, or JPEG file.");
      return;
    }
    if (
      typeof activeFrom === "string" &&
      activeFrom &&
      typeof expiryDate === "string" &&
      expiryDate &&
      expiryDate < activeFrom
    ) {
      setError("Expiry date must be on or after the active-from date.");
      return;
    }
    const reminderDaysBefore = data.get("reminderDaysBefore");
    if (typeof reminderDaysBefore === "string" && reminderDaysBefore.trim()) {
      const days = Number(reminderDaysBefore);
      if (!Number.isInteger(days) || days < -1 || days > 365) {
        setError("Reminder override must be -1 or a number from 0 to 365.");
        return;
      }
    } else {
      data.delete("reminderDaysBefore");
    }

    setSaving(true);
    setError("");
    if (isDemo) {
      const id = crypto.randomUUID();
      const reminderValue = data.get("reminderDaysBefore");
      const reminderDaysBefore =
        typeof reminderValue === "string" && reminderValue.trim()
          ? Number(reminderValue)
          : null;
      const expiry = typeof expiryDate === "string" && expiryDate ? expiryDate : null;
      const effectiveReminderDaysBefore = reminderDaysBefore ?? 30;
      const demoUrl = URL.createObjectURL(file);
      demoObjectUrls.current.add(demoUrl);
      const document: VaultDocument = {
        id,
        title:
          (data.get("title") as string | null)?.trim() ||
          file.name.replace(/\.[^.]+$/, "") ||
          file.name,
        fileName: file.name,
        contentType: getSupportedContentType(file),
        sizeBytes: file.size,
        createdAt: new Date().toISOString(),
        activeFrom: typeof activeFrom === "string" && activeFrom ? activeFrom : null,
        expiryDate: expiry,
        reminderDaysBefore,
        effectiveReminderDaysBefore,
        isExpiryReminderDue:
          expiry !== null &&
          effectiveReminderDaysBefore >= 0 &&
          getDaysUntilExpiry(expiry) <= effectiveReminderDaysBefore,
        demoUrl,
      };
      setDocuments((current) => [document, ...current]);
      form.reset();
      onCloseForm();
      setSaving(false);
      return;
    }

    try {
      const response = await fetch("/api/vault/documents", {
        method: "POST",
        body: data,
      });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }
      form.reset();
      onCloseForm();
      await loadDocuments();
    } catch {
      setError("Could not upload the document. Check that the API is running, then try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteDocument(documentId: string) {
    if (isDemo) {
      const document = documents.find((item) => item.id === documentId);
      if (document?.demoUrl) {
        URL.revokeObjectURL(document.demoUrl);
        demoObjectUrls.current.delete(document.demoUrl);
      }
      setDocuments((current) => current.filter((item) => item.id !== documentId));
      return;
    }

    setDeletingId(documentId);
    setError("");
    try {
      const response = await fetch(`/api/vault/documents/${documentId}`, { method: "DELETE" });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }
      setDocuments((current) => current.filter((document) => document.id !== documentId));
    } catch {
      setError("Could not delete the document. Check that the API is running, then try again.");
    } finally {
      setDeletingId("");
    }
  }

  async function saveDocumentReminder(
    documentId: string,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const rawValue = new FormData(event.currentTarget).get("reminderDaysBefore");
    const raw = typeof rawValue === "string" ? rawValue.trim() : "";
    const reminderDaysBefore = raw ? Number(raw) : null;
    if (
      reminderDaysBefore !== null &&
      (!Number.isInteger(reminderDaysBefore) || reminderDaysBefore < -1 || reminderDaysBefore > 365)
    ) {
      setError("Reminder override must be blank to inherit, -1 to turn off, or 0 to 365.");
      return;
    }

    setSavingDocumentReminderId(documentId);
    setError("");
    if (isDemo) {
      setDocuments((current) =>
        current.map((document) => {
          if (document.id !== documentId) {
            return document;
          }
          const effectiveReminderDaysBefore = reminderDaysBefore ?? 30;
          return {
            ...document,
            reminderDaysBefore,
            effectiveReminderDaysBefore,
            isExpiryReminderDue:
              document.expiryDate !== null &&
              effectiveReminderDaysBefore >= 0 &&
              getDaysUntilExpiry(document.expiryDate) <= effectiveReminderDaysBefore,
          };
        }),
      );
      setSavingDocumentReminderId("");
      return;
    }

    try {
      const response = await fetch(`/api/vault/documents/${documentId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reminderDaysBefore }),
      });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }
      const updated = await response.json() as VaultDocument;
      setDocuments((current) =>
        current.map((document) => document.id === documentId ? updated : document),
      );
      setReminderOverrideInputs((current) => ({
        ...current,
        [documentId]: updated.reminderDaysBefore?.toString() ?? "",
      }));
    } catch {
      setError("Could not save this document's reminder setting. Please try again.");
    } finally {
      setSavingDocumentReminderId("");
    }
  }

  const filteredDocuments = documents.filter((document) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query ||
      document.title.toLocaleLowerCase().includes(query) ||
      document.fileName.toLocaleLowerCase().includes(query);
    const matchesType = typeFilter === "all" || document.contentType === typeFilter;
    const isExpired = document.expiryDate !== null && getDaysUntilExpiry(document.expiryDate) < 0;
    const matchesExpiry = expiryFilter === "all" ||
      (expiryFilter === "expired" && isExpired) ||
      (expiryFilter === "has-expiry" && document.expiryDate !== null) ||
      (expiryFilter === "no-expiry" && document.expiryDate === null);
    return matchesSearch && matchesType && matchesExpiry;
  });

  return (
    <div className="space-y-5">
      {isDemo ? (
        <p className="rounded-xl border border-[#e7d9b8] bg-[#fbf6e9] px-4 py-3 text-sm text-[#765f2f]">
          Demo only: files stay in this browser tab&apos;s memory. They are not sent to LifeVault or encrypted, and disappear when you refresh or close the tab. Use a sample, non-sensitive file only.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {showForm ? (
        <form
          onSubmit={uploadDocument}
          className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#26372c]">Add a vault document</h2>
              <p className="mt-1 text-xs text-[#87938a]">
                {isDemo
                  ? "PDF, PNG, or JPEG · up to 10 MiB · temporary browser-only preview"
                  : "PDF, PNG, or JPEG · up to 10 MiB · encrypted before storage"}
              </p>
            </div>
            <button type="button" onClick={onCloseForm} className="text-sm text-[#718077] hover:text-[#214d35]">
              Cancel
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Title (optional)
              <input
                name="title"
                maxLength={120}
                placeholder="e.g. Home insurance"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Active from (optional)
              <input
                name="activeFrom"
                type="date"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Expiry date (optional)
              <input
                name="expiryDate"
                type="date"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Reminder override (optional)
              <input
                name="reminderDaysBefore"
                type="number"
                min={-1}
                max={365}
                placeholder="Default: 30 days"
                className="h-11 rounded-xl border border-[#dfe7e1] px-3 text-[#26372c] outline-none focus:border-[#548265]"
              />
              <span className="text-xs text-[#87938a]">
                Blank uses the 30-day default · -1 off · 0 expiry · 1–365 days before
              </span>
            </label>
            <label className="grid gap-1.5 text-sm text-[#536158]">
              Document file
              <input
                required
                name="file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                className="min-h-11 rounded-xl border border-[#dfe7e1] px-3 py-2 text-sm text-[#26372c] file:mr-3 file:rounded-lg file:border-0 file:bg-[#edf3ef] file:px-3 file:py-1 file:text-[#214d35]"
              />
            </label>
          </div>
          {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={saving}
            className="mt-5 h-11 rounded-full bg-[#214d35] px-5 text-sm font-semibold text-white hover:bg-[#193d2a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (isDemo ? "Adding to demo vault…" : "Encrypting and uploading…") : (isDemo ? "Add to demo vault" : "Upload securely")}
          </button>
        </form>
      ) : null}

      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-[#26372c]">Your documents</h2>
            <p className="mt-1 text-xs text-[#87938a]">
              {isDemo ? "Temporary files in this tab only" : "Private to your workspace and encrypted before storage"}
            </p>
          </div>
          {!isDemo ? (
            <button
              type="button"
              onClick={() => void loadDocuments()}
              disabled={loading}
              className="text-xs font-semibold text-[#2e6644] hover:underline disabled:opacity-50"
            >
              Refresh
            </button>
          ) : null}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs text-[#718077]">
            Search documents
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or file name"
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            />
          </label>
          <label className="grid gap-1 text-xs text-[#718077]">
            File type
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            >
              <option value="all">All types</option>
              <option value="application/pdf">PDF</option>
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPEG</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs text-[#718077]">
            Expiry
            <select
              value={expiryFilter}
              onChange={(event) => setExpiryFilter(event.target.value)}
              className="h-10 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-sm text-[#26372c] outline-none focus:border-[#548265]"
            >
              <option value="all">All documents</option>
              <option value="has-expiry">Has expiry date</option>
              <option value="expired">Expired</option>
              <option value="no-expiry">No expiry date</option>
            </select>
          </label>
        </div>
        {loading ? (
          <p className="mt-5 text-sm text-[#87938a]">Loading documents…</p>
        ) : filteredDocuments.length ? (
          <div className="mt-4 divide-y divide-[#edf1ed]">
            {filteredDocuments.map((document) => (
              <article key={document.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf3ef] text-[#54705d]">▣</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#34443a]">
                    {document.title}
                    {isDemo ? <span className="ml-2 text-[10px] font-semibold uppercase text-[#9a6b27]">Demo</span> : null}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#87938a]">
                    {document.fileName} · {document.contentType.split("/")[1]?.toUpperCase()} · {formatBytes(document.sizeBytes)}
                  </p>
                  <p className="mt-1 text-xs text-[#718077]">
                    Owner: You · Added {formatDate(document.createdAt.slice(0, 10))}
                  </p>
                  {document.activeFrom || document.expiryDate ? (
                    <p className="mt-1 text-xs text-[#718077]">
                      {document.activeFrom ? `Issue date ${formatDate(document.activeFrom)}` : "Issue date not set"}
                      {document.expiryDate ? ` · Expires ${formatDate(document.expiryDate)}` : ""}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-[#718077]">Issue and expiry dates not set</p>
                  )}
                  {document.expiryDate ? (
                    <p className={`mt-1 text-xs font-semibold ${
                      getDaysUntilExpiry(document.expiryDate) < 0 || document.isExpiryReminderDue
                        ? "text-[#9a5c19]"
                        : "text-[#718077]"
                    }`}>
                      {formatExpiryStatus(document.expiryDate)}
                    </p>
                  ) : null}
                  {document.expiryDate ? (
                    <form
                      onSubmit={(event) => void saveDocumentReminder(document.id, event)}
                      className="mt-2 flex flex-wrap items-end gap-2"
                    >
                      <label className="grid gap-1 text-xs text-[#718077]">
                        Reminder days before
                        <input
                          name="reminderDaysBefore"
                          type="number"
                          min={-1}
                          max={365}
                          placeholder="Default: 30 days"
                          value={reminderOverrideInputs[document.id] ??
                            document.reminderDaysBefore?.toString() ?? ""}
                          onChange={(event) => setReminderOverrideInputs((current) => ({
                            ...current,
                            [document.id]: event.target.value,
                          }))}
                          className="h-9 w-36 rounded-lg border border-[#dfe7e1] px-2 text-sm text-[#26372c] outline-none focus:border-[#548265]"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={savingDocumentReminderId === document.id}
                        className="h-9 rounded-lg border border-[#dfe7e1] px-3 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2] disabled:opacity-50"
                      >
                        {savingDocumentReminderId === document.id ? "Saving…" : "Save reminder"}
                      </button>
                    </form>
                  ) : null}
                </div>
                <a
                  href={document.demoUrl ?? `/api/vault/documents/${document.id}/view`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
                >
                  View
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewId((current) => current === document.id ? null : document.id)}
                  aria-expanded={previewId === document.id}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
                >
                  {previewId === document.id ? "Close preview" : "Preview"}
                </button>
                <a
                  href={document.demoUrl ?? `/api/vault/documents/${document.id}/content`}
                  download={document.demoUrl ? document.fileName : undefined}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
                >
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => void deleteDocument(document.id)}
                  disabled={deletingId === document.id}
                  aria-label={`Delete ${document.title}`}
                  className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  {deletingId === document.id ? "Deleting…" : "Delete"}
                </button>
                {previewId === document.id ? (
                  <div className="basis-full overflow-hidden rounded-xl border border-[#e7ece8] bg-[#f7f9f7] p-2">
                    {document.contentType === "application/pdf" ? (
                      <iframe
                        title={`Preview of ${document.title}`}
                        src={document.demoUrl ?? `/api/vault/documents/${document.id}/view`}
                        className="h-[420px] w-full rounded-lg bg-white"
                      />
                    ) : document.demoUrl ? (
                      <Image
                        src={document.demoUrl}
                        alt={`Preview of ${document.title}`}
                        width={1000}
                        height={700}
                        unoptimized
                        className="mx-auto max-h-[420px] w-auto max-w-full object-contain"
                      />
                    ) : (
                      <p className="p-4 text-sm text-[#718077]">
                        Preview is not available here. Use View to open this document.
                      </p>
                    )}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            {documents.length
              ? "No documents match these search and filter settings."
              : isDemo
                ? "No demo files yet. Add a sample PDF, PNG, or JPEG to preview it temporarily in this tab."
                : "No documents yet. Upload a PDF, PNG, or JPEG to start building your private vault."}
          </p>
        )}
      </section>
    </div>
  );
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

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedDocument(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  return ["pdf", "png", "jpg", "jpeg"].includes(extension ?? "") ||
    ["application/pdf", "image/png", "image/jpeg"].includes(file.type);
}

function getSupportedContentType(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "pdf" || file.type === "application/pdf") {
    return "application/pdf";
  }
  if (extension === "png" || file.type === "image/png") {
    return "image/png";
  }
  return "image/jpeg";
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

function formatExpiryStatus(expiryDate: string | null) {
  if (!expiryDate) {
    return "Expiry reminder";
  }
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
  return daysUntilExpiry < 0
    ? "Expired"
    : daysUntilExpiry === 0
      ? "Expires today"
      : `Expires in ${daysUntilExpiry} ${daysUntilExpiry === 1 ? "day" : "days"}`;
}

export function getDaysUntilExpiry(expiryDate: string) {
  const [year, month, day] = expiryDate.split("-").map(Number);
  const expiryDayNumber = Date.UTC(year, month - 1, day) / 86_400_000;
  const today = new Date();
  const todayDayNumber = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  ) / 86_400_000;
  return expiryDayNumber - todayDayNumber;
}
