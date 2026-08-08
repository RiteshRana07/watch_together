import { NextResponse } from "next/server";
const pusher = require("../../../../../lib/pusher");

const ALLOWED_EVENTS = [
  "player:action",
  "player:heartbeat",
  "chat:message",
  "reaction:show",
];

// Player sync events should skip the sender (they already know their own
// state) to avoid a feedback loop. Chat and reactions should reach everyone,
// including the sender, so their own message/reaction shows up too.
const EXCLUDE_SENDER_EVENTS = ["player:action", "player:heartbeat"];

export async function POST(req, { params }) {
  const code = params.code.toUpperCase();
  const { event, data, socketId } = await req.json();

  if (!ALLOWED_EVENTS.includes(event)) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }

  const payload =
    event === "chat:message"
      ? { ...data, message: String(data.message || "").slice(0, 500) }
      : data;

  const options =
    EXCLUDE_SENDER_EVENTS.includes(event) && socketId ? { socket_id: socketId } : undefined;

  await pusher.trigger(`presence-room-${code}`, event, payload, options);

  return NextResponse.json({ ok: true });
}

