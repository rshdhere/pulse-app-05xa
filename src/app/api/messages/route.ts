import { NextRequest, NextResponse } from "next/server";
import { createMessage, getRoom, listMessages } from "@/lib/chat-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const roomId = request.nextUrl.searchParams.get("roomId") || "general";
  const since = request.nextUrl.searchParams.get("since") || undefined;

  if (!getRoom(roomId)) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json({ messages: listMessages(roomId, since) });
}

export async function POST(request: NextRequest) {
  let payload: { roomId?: string; author?: string; body?: string };

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const roomId = payload.roomId || "general";
  const author = payload.author || "";
  const body = payload.body || "";

  if (!getRoom(roomId)) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const message = createMessage(roomId, author, body);
  if (!message) {
    return NextResponse.json(
      { error: "Author and body are required" },
      { status: 400 }
    );
  }

  return NextResponse.json({ message }, { status: 201 });
}
