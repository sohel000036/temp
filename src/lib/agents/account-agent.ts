import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

import { AgentGraphState } from "../graph/state";
import { accountTool } from "../tools/account";

function getAccountLlm() {
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
    temperature: 0.1,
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

export async function accountSpecialistNode(state: AgentGraphState) {
  if (!state.isTransactionVerified) {
    return {
      messages: [
        new AIMessage(
          "**Account Specialist:**\nTransaction is not verified. I cannot reveal account or payment data.",
        ),
      ],
    };
  }

  if (!state.userId) {
    return {
      messages: [new AIMessage("**Account Specialist:**\nNo authenticated user found. Please log in.")],
    };
  }

  const query = latestUserText(state.messages);
  const accountData = await accountTool(
    state.userId,
    state.userRole,
    query,
    state.isTransactionVerified,
  );

  const response = await getAccountLlm().invoke([
    new SystemMessage(
      [
        "You are Account Specialist.",
        "Provide account/payment support only after verification.",
        "Use only provided data and do not invent fields.",
      ].join(" "),
    ),
    ...state.messages.filter((msg) => {
      // Filter out the internal handoff signal so the Account Agent doesn't repeat it
      return !(
        msg instanceof AIMessage && typeof msg.content === "string" && msg.content.includes("request_handoff")
      );
    }),
    new HumanMessage(
      `Verified account data:\n${accountData}\n\nAnswer the user's banking request.`,
    ),
  ]);

  // Prefix the agent name to the response content
  const content = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
  response.content = `**Account Specialist:**\n${content}`;

  return {
    messages: [response],
  };
}
