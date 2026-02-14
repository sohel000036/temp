import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { NextRequest, NextResponse } from "next/server";

import { supervisorGraph } from "@/lib/graph/graph";
import { UserRole } from "@/lib/graph/state";

type ChatBody = {
  message?: string;
  history?: Array<{ role: "user" | "ai"; content: string }>;
  userRole?: UserRole;
  userId?: string | null;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatBody;
    const message = body.message?.trim();
    const history = Array.isArray(body.history) ? body.history : [];
    const userRole: UserRole = body.userRole ?? "guest";
    const userId = body.userId?.trim() || null;

    if (!message) {
      return NextResponse.json({ error: "`message` is required" }, { status: 400 });
    }

    const graphMessages =
      history.length > 0
        ? history.slice(-20).map((item) => {
            const text = item.content ?? "";
            return item.role === "ai"
              ? new AIMessage(text)
              : new HumanMessage(text);
          })
        : [new HumanMessage(message)];

    const result = await supervisorGraph.invoke({
      messages: graphMessages,
      userRole,
      userId,
      isTransactionVerified: false,
    });

    const finalMessage = result.messages[result.messages.length - 1];

    return NextResponse.json({
      reply: finalMessage?.content ?? "",
      state: {
        userRole: result.userRole,
        userId: result.userId,
        isTransactionVerified: result.isTransactionVerified,
      },
    });
  } catch (error) {
    console.error("agent-chat route error", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 },
    );
  }
}
