export type EntryType = "expense" | "income";

export type MoneyEntry = {
  id: string;
  date: string;
  amountPaise: number;
  category: string;
  note: string | null;
  paymentMode: string;
  type: EntryType;
  createdAt?: string;
};

export type MonthlyInsights = {
  month: string;
  totalAmountPaise: number;
  expenseCount: number;
  byCategory: { category: string; amountPaise: number }[];
  incomeAmountPaise?: number;
  incomeCount?: number;
  netAmountPaise?: number;
};

export type DemoDocumentSummary = {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  owner: string;
  issueDate: string | null;
  expiryDate: string | null;
  createdAt: string;
  isExpiryReminderDue: boolean;
};

export type DemoFamilyProfile = {
  id: string;
  name: string;
  relationship: string;
  photoUrl: string | null;
};

export type DemoReminder = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  category: string;
  completed: boolean;
};

export type ReminderStatus = "Upcoming" | "Due" | "Overdue" | "Completed";
