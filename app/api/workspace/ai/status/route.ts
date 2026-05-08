import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { ollamaConfig } from "@/lib/config";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ online: false, model: ollamaConfig.model });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${ollamaConfig.baseUrl}/api/tags`, {
      signal: controller.signal,
      cache: "no-store",
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) {
      return NextResponse.json({ online: false, model: ollamaConfig.model });
    }

    const data = (await res.json()) as { models?: Array<{ name?: string }> };
    const firstModel = data.models
      ?.find((m) => typeof m.name === "string" && m.name.trim())
      ?.name?.trim();

    return NextResponse.json({
      online: true,
      model: firstModel ?? ollamaConfig.model,
    });
  } catch {
    return NextResponse.json({ online: false, model: ollamaConfig.model });
  }
}
