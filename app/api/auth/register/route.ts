import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readJsonRecordFromRequest } from "@/lib/http/json";
import { isValidEmail } from "@/lib/auth/validators";
import { toEmailAddress, toTrimmedString } from "@/lib/strings/coerce";

export async function POST(request: Request) {
  const parsed = await readJsonRecordFromRequest(request);
  if (!parsed.ok) {
    return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
  }

  const name = toTrimmedString(parsed.body.name);
  const email = toEmailAddress(parsed.body.email);
  const message = toTrimmedString(parsed.body.message) || null;

  if (!name || !email) {
    return NextResponse.json(
      { success: false, message: "Name and email are required." },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ success: false, message: "Invalid email address." }, { status: 400 });
  }

  const existingUser = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) {
    return NextResponse.json(
      { success: false, message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const existingRequest = await db.accessRequest.findFirst({
    where: { email, status: "PENDING" },
    select: { id: true },
  });
  if (existingRequest) {
    return NextResponse.json(
      { success: false, message: "A pending request for this email already exists." },
      { status: 409 }
    );
  }

  await db.accessRequest.create({
    data: { name, email, message },
  });

  return NextResponse.json(
    { success: true, message: "Access request submitted. An admin will review it shortly." },
    { status: 201 }
  );
}
