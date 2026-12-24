import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { InsufficientCreditsError } from "@/lib/credits";
import { executeToolWithEngine, ToolExecutionError } from "@/lib/tools/registry";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const user = await getCurrentUser();
    const body = await req.json();

    const result = await executeToolWithEngine({
      toolId: id,
      rawInput: body,
      userId: user?.id ?? null,
      userRole: user?.role ?? "GUEST",
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    if (err instanceof ToolExecutionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("Tool execution error:", err);
    return NextResponse.json({ error: "Internal tool engine error." }, { status: 500 });
  }
}
