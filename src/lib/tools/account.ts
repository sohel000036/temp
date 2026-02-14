import { UserRole } from "../graph/state";
import {
  ensureSeedData,
  getLatestTransactionByUserId,
  getUserById,
} from "../data/account-repo";

export async function accountTool(
  userId: string,
  role: UserRole,
  query: string,
  isTransactionVerified: boolean,
): Promise<string> {
  await ensureSeedData();

  const account = await getUserById(userId);
  if (!account || account.role !== role) {
    return "No account record was found for this authenticated user.";
  }

  const latestTx = await getLatestTransactionByUserId(userId);

  if (!isTransactionVerified) {
    return [
      `Account found for ${userId}.`,
      "Sensitive details are blocked until transaction verification is complete.",
    ].join(" ");
  }

  if (/payment|transaction|transfer/i.test(query)) {
    return [
      `Latest transaction status: ${latestTx?.status ?? "No transaction found"}.`,
      latestTx
        ? `Amount: ${latestTx.amount} ${latestTx.currency}.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    `Account holder: ${account.accountHolder}`,
    `Bank: ${account.bankName}`,
    `IBAN: ${account.iban}`,
    `Balance: ${account.balance.toFixed(2)} USD`,
  ].join("\n");
}
