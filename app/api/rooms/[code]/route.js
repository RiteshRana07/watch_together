import { NextResponse } from "next/server";
const { getRoomByCode } = require("../../../../lib/db");

export async function GET(req, { params }) {
  const room = await getRoomByCode(params.code.toUpperCase());
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  return NextResponse.json({ room });
}
