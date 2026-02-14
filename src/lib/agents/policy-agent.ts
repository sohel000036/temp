import { ChatGroq } from "@langchain/groq"; // Import the correct class

import {
  AIMessage,
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

import { AgentGraphState } from "../graph/state";
import { policyTool } from "../tools/policy";

const MONEY_INTENT_RE =
  /account|bank|iban|routing|payment|pay|transfer|transaction|balance|money|refund|cost|price|status|invoice|bill/i;

function getPolicyLlm() {
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
    temperature: 0.2,
    apiKey: process.env.GOOGLE_API_KEY,
  });
}

// function getPolicyLlm() {
//   // Use this for Groq
//   return new ChatGroq({
//     // model: "llama3-70b-8192",
//     model: "llama-3.3-70b-versatile",

//     temperature: 0.2,
//     apiKey: process.env.GROQ_API_KEY,
//   });
// }
function latestUserText(messages: AgentGraphState["messages"]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg._getType() === "human") {
      const content = msg.content;
      return typeof content === "string" ? content : JSON.stringify(content);
    }
  }
  return "";
}

export async function policySpecialistNode(state: AgentGraphState) {
  const lastMessage = state.messages[state.messages.length - 1];
  if (
    lastMessage?._getType() === "ai" &&
    typeof lastMessage.content === "string" &&
    lastMessage.content.startsWith("AUTH_BLOCKED")
  ) {
    return {
      messages: [new AIMessage("**Policy Specialist:**\nPlease log in.")],
    };
  }

  const userQuery = latestUserText(state.messages);

  if (MONEY_INTENT_RE.test(userQuery)) {
    return {
      messages: [new AIMessage("request_handoff")],
    };
  }

  const policyContext = await policyTool(userQuery);
  console.log(`[PolicySpecialistNode] Retrieved policy context:\n${policyContext}`);
  console.log("here is the state.message : ",state.messages);
  const response = await getPolicyLlm().invoke([
    new SystemMessage(
      [
        "You are Policy Specialist.",
        "You explain company policies only.",
        "You cannot handle money, payments, or bank/account details.",
        "If asked about account details or payment, respond with exactly: request_handoff",
      ].join(" "),
    ),
    ...state.messages,
    new HumanMessage(
      `Policy context:\n${policyContext}\n\nAnswer only policy-related parts clearly.`,
    ),
  ]);

  // Prefix the agent name to the response content
  const content = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
  response.content = `**Policy Specialist:**\n${content}`;

  return {
    messages: [response],
  };
}
