import { NextResponse } from "next/server";
import { cookies } from "next/headers";
const crypto = require("crypto");
const pusher = require("../../../../lib/pusher");
const { verifyToken } = require("../../../../lib/auth");

export async function POST(req) {
  const formData = await req.formData();
  const socketId = formData.get("socket_id");
  const channel = formData.get("channel_name");

  if (!socketId || !channel) {
    return NextResponse.json({ error: "Missing socket_id or channel_name" }, { status: 400 });
  }

  const token = cookies().get("wt_session")?.value;
  const payload = token && verifyToken(token);

  const username = payload?.username || `Guest-${crypto.randomBytes(2).toString("hex")}`;
  const userId = payload?.userId || `guest-${crypto.randomUUID()}`;

  const authResponse = pusher.authorizeChannel(socketId, channel, {
    user_id: userId,
    user_info: { username },
  });

  return NextResponse.json(authResponse);
}
