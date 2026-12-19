"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { DemoReminder, ReminderStatus } from "@/components/demo-types";

const reminderCategories = ["Personal", "Family", "Finance", "Document", "Health", "Other"];

export function getReminderStatus(reminder: DemoReminder, today = formatLocalDate(new Date())): ReminderStatus {
  if (reminder.completed) {
    return "Completed";
  }
  if (reminder.dueDate < today) {
    return "Overdue";
  }
  return reminder.dueDate === today ? "Due" : "Upcoming";
}

export function ReminderManager({
  isDemo,
  showForm,
  onOpenForm,
  onCloseForm,
  onRemindersChanged,
}: {
  isDemo: boolean;
  showForm: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
  onRemindersChanged: (reminders: DemoReminder[]) => void;
}) {
  const [reminders, setReminders] = useState<DemoReminder[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(() => formatLocalDate(new Date()));
  const [category, setCategory] = useState("Personal");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    onRemindersChanged(reminders);
  }, [onRemindersChanged, reminders]);

  function resetForm() {
    setTitle("");
    setDescription("");
    setDueDate(formatLocalDate(new Date()));
    setCategory("Personal");
    setEditingId(null);
    setError("");
    onCloseForm();
  }

  function beginEdit(reminder: DemoReminder) {
    setTitle(reminder.title);
    setDescription(reminder.description);
    setDueDate(reminder.dueDate);
    setCategory(reminder.category);
    setEditingId(reminder.id);
    setConfirmDeleteId(null);
    setError("");
    setMessage("");
    onOpenForm();
  }

  function saveReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Enter a reminder title.");
      return;
    }
    if (!dueDate) {
      setError("Choose a due date.");
      return;
    }

    const existing = reminders.find((reminder) => reminder.id === editingId);
    const updatedReminder: DemoReminder = {
      id: existing?.id ?? crypto.randomUUID(),
      title: cleanTitle,
      description: description.trim(),
      dueDate,
      category,
      completed: existing?.completed ?? false,
    };
    const updatedReminders = existing
      ? reminders.map((reminder) => reminder.id === existing.id ? updatedReminder : reminder)
      : [...reminders, updatedReminder];

    setReminders(updatedReminders);
    setMessage(existing ? "Reminder updated." : "Reminder added.");
    resetForm();
  }

  function toggleCompleted(reminder: DemoReminder) {
    setReminders((current) => current.map((item) =>
      item.id === reminder.id ? { ...item, completed: !item.completed } : item,
    ));
    setConfirmDeleteId(null);
    setMessage(reminder.completed ? "Reminder reopened." : "Reminder completed.");
  }

  function deleteReminder(reminder: DemoReminder) {
    setReminders((current) => current.filter((item) => item.id !== reminder.id));
    setConfirmDeleteId(null);
    setMessage("Reminder deleted.");
  }

  const sortedReminders = [...reminders].sort((left, right) =>
    left.dueDate.localeCompare(right.dueDate) ||
    left.title.localeCompare(right.title),
  );

  return (
    <div className="space-y-5">
      {isDemo ? (
        <p className="rounded-xl border border-[#e7d9b8] bg-[#fbf6e9] px-4 py-3 text-sm text-[#765f2f]">
          Demo reminders stay in browser memory. No push notifications or background reminders are sent.
        </p>
      ) : null}
      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#718077]">Reminders</p>
            <h2 className="mt-2 text-xl font-semibold text-[#26372c]">Keep important dates in view</h2>
            <p className="mt-1 text-sm text-[#78857c]">Sorted by due date. Status is based on today&apos;s date.</p>
          </div>
          {isDemo ? (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setMessage("");
                onOpenForm();
              }}
              className="h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
            >
              + Add reminder
            </button>
          ) : null}
        </div>
        {message ? <p role="status" className="mt-4 text-sm text-[#2e6644]">{message}</p> : null}

        {showForm && isDemo ? (
          <form onSubmit={saveReminder} className="mt-5 rounded-xl border border-[#e8ede9] bg-[#fbfcfb] p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-[#26372c]">{editingId ? "Edit reminder" : "Add reminder"}</h3>
              <button type="button" onClick={resetForm} className="text-sm text-[#718077] hover:text-[#214d35]">
                Cancel
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Title
                <input
                  required
                  maxLength={100}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Renew insurance"
                  className="h-11 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Due date
                <input
                  required
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="h-11 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Category
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="h-11 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                >
                  {reminderCategories.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158] sm:col-span-2 xl:col-span-3">
                Description (optional)
                <textarea
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Add helpful details"
                  className="min-w-0 resize-y rounded-xl border border-[#dfe7e1] bg-white px-3 py-2 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
            </div>
            {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
            <button
              type="submit"
              className="mt-4 h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
            >
              {editingId ? "Save changes" : "Save reminder"}
            </button>
          </form>
        ) : null}

        {sortedReminders.length ? (
          <div className="mt-5 space-y-3">
            {sortedReminders.map((reminder) => {
              const status = getReminderStatus(reminder);
              const overdue = status === "Overdue";
              return (
                <article
                  key={reminder.id}
                  className={`rounded-xl border p-4 ${
                    overdue
                      ? "border-red-200 bg-red-50/60"
                      : "border-[#edf1ed] bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                      overdue ? "bg-red-100 text-red-700" : "bg-[#edf3ef] text-[#54705d]"
                    }`} aria-hidden="true">
                      ◷
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#34443a]">{reminder.title}</h3>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          status === "Overdue"
                            ? "bg-red-100 text-red-700"
                            : status === "Due"
                              ? "bg-[#fbf2e7] text-[#9a5c19]"
                              : status === "Completed"
                                ? "bg-[#f1f3f1] text-[#718077]"
                                : "bg-[#eaf4ed] text-[#2e6644]"
                        }`}>
                          {status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#87938a]">
                        {reminder.category} · Due {formatDate(reminder.dueDate)}
                      </p>
                      {reminder.description ? (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#536158]">
                          {reminder.description}
                        </p>
                      ) : null}
                    </div>
                    {confirmDeleteId === reminder.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#536158]">Delete reminder?</span>
                        <button
                          type="button"
                          onClick={() => deleteReminder(reminder)}
                          className="rounded-lg bg-red-100 px-2 py-1 text-xs font-semibold text-red-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2 py-1 text-xs text-[#718077]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => toggleCompleted(reminder)}
                          aria-label={reminder.completed ? `Reopen ${reminder.title}` : `Complete ${reminder.title}`}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#edf3ef]"
                        >
                          {reminder.completed ? "Reopen" : "Complete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => beginEdit(reminder)}
                          aria-label={`Edit ${reminder.title}`}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#edf3ef]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(reminder.id)}
                          aria-label={`Delete ${reminder.title}`}
                          className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : !showForm ? (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            No reminders yet. Add one to keep a due date in view.
          </p>
        ) : null}
      </section>
    </div>
  );
}

function formatLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}
