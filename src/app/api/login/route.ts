import { NextRequest, NextResponse } from "next/server";

import { ensureSeedData, getUserById } from "@/lib/data/account-repo";

type LoginBody = {
  userId?: string;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as LoginBody;
    const userId = body.userId?.trim();

    if (!userId) {
      return NextResponse.json({ error: "`userId` is required" }, { status: 400 });
    }

    await ensureSeedData();
    const user = await getUserById(userId);

    if (!user) {
      return NextResponse.json({ error: "Wrong credentials" }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        userId: user.userId,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("login route error", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
