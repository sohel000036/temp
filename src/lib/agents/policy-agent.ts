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

// export async function policySpecialistNode(state: AgentGraphState) {
//   const lastMessage = state.messages[state.messages.length - 1];
//   if (
//     lastMessage?._getType() === "ai" &&
//     typeof lastMessage.content === "string" &&
//     lastMessage.content.startsWith("AUTH_BLOCKED")
//   ) {
//     return {
//       messages: [new AIMessage("**Policy Specialist:**\nPlease log in.")],
//     };
//   }

//   const userQuery = latestUserText(state.messages);

//   if (MONEY_INTENT_RE.test(userQuery)) {
//     return {
//       messages: [new AIMessage("request_handoff")],
//     };
//   }

//   const policyContext = await policyTool(userQuery);
//   console.log(`[PolicySpecialistNode] Retrieved policy context:\n${policyContext}`);

//   const historyTranscript = state.messages
//     .slice(0, -1)
//     .map((m) => {
//       const role = m._getType() === "human" ? "User" : "Assistant";
//       const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
//       return `${role}: ${content}`;
//     })
//     .join("\n");
// console.log(historyTranscript);
//   const response = await getPolicyLlm().invoke([
//     new SystemMessage(
//       `You are the Slnko Energy Corporate Assistant (keep your answer humanise).
// Use BOTH sources together:
// 1) Previous conversation context (for continuity and follow-up references)
// 2) Official company knowledge context, which is provided in the official conversation below, if someone asked about any other company tell them you do not have information about others (for factual grounding)

// Rules:
// - Prefer official context for facts.
// - Use previous chat to resolve pronouns and follow-ups.
// - If answer is missing from official context, say you don't know.
// - Do not invent facts.
// - If asked about account details or payment, respond with exactly: request_handoff`
//     ),
//     new HumanMessage(
//       `PREVIOUS CONVERSATION:
// ${historyTranscript || "No previous conversation."}

// OFFICIAL CONTEXT:
// ${policyContext || "No context found in knowledge base."}

// CURRENT USER QUESTION:
// ${userQuery}`
//     ),
//   ]);

//   // Prefix the agent name to the response content
//   const content = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
//   response.content = `**Policy Specialist:**\n${content}`;

//   return {
//     messages: [response],
//   };
// }

export async function policySpecialistNode(state: AgentGraphState) {
  const lastMessage = state.messages[state.messages.length - 1];
  
  // 1. Auth Blocked Check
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

  // 2. Money Intent Check (Triggers handoff)
  if (MONEY_INTENT_RE.test(userQuery)) {
    return {
      messages: [new AIMessage("request_handoff")],
    };
  }

  // 3. Get RAG Context
  const policyContext = await policyTool(userQuery);
  console.log(`[PolicySpecialistNode] Retrieved policy context:\n${policyContext}`);

  // 4. Invoke LLM with Full History + Explicit Context
  // We use the full state.messages to provide history, 
  // but we append a final HumanMessage to specify the current context/query.
  const response = await getPolicyLlm().invoke([
    new SystemMessage(
      `You are the Slnko Energy Corporate Assistant (keep your answer humanise).
Use BOTH sources together:
1) Previous conversation context (for continuity and follow-up references)
2) Official company knowledge context (for factual grounding)

Rules:
- Prefer official context for facts.
- Use previous chat to resolve pronouns and follow-ups.
- If answer is missing from official context, say you don't know.
- If asked about account details or payment, respond with exactly: request_handoff`
    ),
    ...state.messages, // This provides the "Past History" naturally
    new HumanMessage(
      `ADDITIONAL CONTEXT (Official Knowledge):
${policyContext || "No context found in knowledge base."}

CURRENT USER QUESTION:
${userQuery}`
    ),
  ]);

  // 5. Format Output
  const content = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
  
  // Important: We must create a NEW message or modify content properly
  const formattedMessage = new AIMessage({
    content: `**Policy Specialist:**\n${content}`,
  });

  return {
    messages: [formattedMessage],
  };
}
