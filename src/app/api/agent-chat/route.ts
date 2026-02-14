import { HumanMessage } from "@langchain/core/messages";
import { NextRequest, NextResponse } from "next/server";

import { supervisorGraph } from "@/lib/graph/graph";
import { UserRole } from "@/lib/graph/state";

type ChatBody = {
  message?: string;
  userRole?: UserRole;
  userId?: string | null;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatBody;
    const message = body.message?.trim();
    const userRole: UserRole = body.userRole ?? "guest";
    const userId = body.userId?.trim() || null;

    if (!message) {
      return NextResponse.json({ error: "`message` is required" }, { status: 400 });
    }

    const result = await supervisorGraph.invoke({
      messages: [new HumanMessage(message)],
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
