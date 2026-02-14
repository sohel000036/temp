import { END, START, StateGraph } from "@langchain/langgraph";

import { accountSpecialistNode } from "../agents/account-agent";
import { authGatekeeperNode } from "../agents/auth-node";
import { policySpecialistNode } from "../agents/policy-agent";
import { AgentState, AgentGraphState } from "./state";

function latestContent(state: AgentGraphState): string {
  const last = state.messages[state.messages.length - 1];
  if (!last) return "";
  return typeof last.content === "string" ? last.content : JSON.stringify(last.content);
}

function routeFromSupervisor(state: AgentGraphState) {
  const lastUserMessage = [...state.messages]
    .reverse()
    .find((message) => message._getType() === "human");

  const text =
    typeof lastUserMessage?.content === "string"
      ? lastUserMessage.content
      : JSON.stringify(lastUserMessage?.content ?? "");

  const needsMoneyAgent =
    /account|bank|iban|routing|payment|pay|transfer|transaction|balance|money|refund|cost|price|status|invoice|bill/i.test(text);

  if (needsMoneyAgent && state.isTransactionVerified) {
    return "account_specialist";
  }

  return "policy_specialist";
}

function routeAfterPolicy(state: AgentGraphState) {
  const last = latestContent(state);
  if (last.toLowerCase().includes("request_handoff")) {
    console.log("Routing to auth_gatekeeper due to policy agent response");
    return "auth_gatekeeper";
  }
  return END;
}

function routeAfterAuth(state: AgentGraphState) {
  if (state.isTransactionVerified) {
    return "account_specialist";
  }
  return "policy_specialist";
}

async function supervisorNode() {
  return {};
}

const graphBuilder = new StateGraph(AgentState)
  .addNode("supervisor", supervisorNode)
  .addNode("policy_specialist", policySpecialistNode)
  .addNode("auth_gatekeeper", authGatekeeperNode)
  .addNode("account_specialist", accountSpecialistNode)
  .addEdge(START, "supervisor")
  .addConditionalEdges("supervisor", routeFromSupervisor, {
    policy_specialist: "policy_specialist",
    account_specialist: "account_specialist",
  })
  .addConditionalEdges("policy_specialist", routeAfterPolicy, {
    auth_gatekeeper: "auth_gatekeeper",
    [END]: END,
  })
  .addConditionalEdges("auth_gatekeeper", routeAfterAuth, {
    account_specialist: "account_specialist",
    policy_specialist: "policy_specialist",
  })
  .addEdge("account_specialist", END);

export const supervisorGraph = graphBuilder.compile();
