import { AIMessage } from "@langchain/core/messages";
import jwt from "jsonwebtoken";

import { ensureSeedData, getUserById } from "../data/account-repo";
import { AgentGraphState } from "../graph/state";

const AUTH_SECRET = process.env.AUTH_SECRET ?? "replace_me_auth_secret";

export async function authGatekeeperNode(state: AgentGraphState) {
  if (!state.userId || state.userRole === "guest") {
    return {
      isTransactionVerified: false,
      messages: [new AIMessage("AUTH_BLOCKED: Please log in.")],
    };
  }

  await ensureSeedData();

  const token = jwt.sign({ role: state.userRole, userId: state.userId }, AUTH_SECRET, {
    algorithm: "HS256",
    expiresIn: "10m",
  });

  const decoded = jwt.verify(token, AUTH_SECRET) as { role?: string; userId?: string };
  const user = decoded.userId ? await getUserById(decoded.userId) : null;

  const verified =
    !!user &&
    user.userId === decoded.userId &&
    user.role === decoded.role &&
    (decoded.role === "customer" || decoded.role === "admin");

  if (!verified) {
    return {
      isTransactionVerified: false,
      messages: [new AIMessage("AUTH_BLOCKED: Please log in.")],
    };
  }

  return {
    isTransactionVerified: true,
  };
}
