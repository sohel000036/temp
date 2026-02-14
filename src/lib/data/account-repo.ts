import { Collection } from "mongodb";

import { UserRole } from "../graph/state";
import { getDb } from "./mongodb";

export type AccountDocument = {
  userId: string;
  role: UserRole;
  accountHolder: string;
  bankName: string;
  iban: string;
  balance: number;
  lastPaymentStatus: string;
};

export type TransactionDocument = {
  userId: string;
  status: string;
  amount: number;
  currency: string;
  type: "transfer" | "payment";
  createdAt: Date;
};

let seeded = false;

async function getCollections(): Promise<{
  accounts: Collection<AccountDocument>;
  transactions: Collection<TransactionDocument>;
}> {
  const db = await getDb();
  return {
    accounts: db.collection<AccountDocument>("accounts"),
    transactions: db.collection<TransactionDocument>("transactions"),
  };
}

export async function ensureSeedData(): Promise<void> {
  if (seeded) return;

  const { accounts, transactions } = await getCollections();

  const existing = await accounts.countDocuments();
  if (existing > 0) {
    seeded = true;
    return;
  }

  await accounts.insertMany([
    {
      userId: "customer-001",
      role: "customer",
      accountHolder: "Jane Customer",
      bankName: "Acme National Bank",
      iban: "US00-ACME-0011223344",
      balance: 18420.55,
      lastPaymentStatus: "Completed",
    },
    {
      userId: "admin-001",
      role: "admin",
      accountHolder: "Ops Admin",
      bankName: "Acme Treasury",
      iban: "US00-ACME-9988776655",
      balance: 950000,
      lastPaymentStatus: "Settled",
    },
  ]);

  await transactions.insertMany([
    {
      userId: "customer-001",
      status: "Completed",
      amount: 120,
      currency: "USD",
      type: "payment",
      createdAt: new Date(),
    },
    {
      userId: "admin-001",
      status: "Settled",
      amount: 25000,
      currency: "USD",
      type: "transfer",
      createdAt: new Date(),
    },
  ]);

  seeded = true;
}

export async function getAccountByRole(role: UserRole): Promise<AccountDocument | null> {
  const { accounts } = await getCollections();
  return accounts.findOne({ role });
}

export async function getUserById(userId: string): Promise<AccountDocument | null> {
  const { accounts } = await getCollections();
  return accounts.findOne({ userId });
}

export async function getLatestTransactionByUserId(
  userId: string,
): Promise<TransactionDocument | null> {
  const { transactions } = await getCollections();
  return transactions.find({ userId }).sort({ createdAt: -1 }).limit(1).next();
}
