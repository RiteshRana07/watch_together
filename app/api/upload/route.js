import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { put } from "@vercel/blob";
const crypto = require("crypto");
const { verifyToken } = require("../../../lib/auth");

export const runtime = "nodejs";

// Uploads go straight to Vercel Blob storage instead of local disk — a
// serverless function's filesystem doesn't persist between requests, so
// writing to /public/uploads (as in local dev without Vercel) would just
// disappear. Requires a Blob store connected to the project, which sets
// BLOB_READ_WRITE_TOKEN automatically.
const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/ogg"];
const MAX_BYTES = 500 * 1024 * 1024; // 500MB — Vercel serverless functions
// have a request body size limit well under 2GB; for larger files, use
// @vercel/blob's client-side direct upload flow instead of this route.

export async function POST(req) {
  const token = cookies().get("wt_session")?.value;
  if (!token || !verifyToken(token)) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "File uploads aren't configured yet — connect Vercel Blob storage to this project." },
      { status: 500 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("file");

  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File too large (max 500MB)" }, { status: 400 });
  }

  const blob = await put(`uploads/${crypto.randomUUID()}-${file.name}`, file, {
    access: "public",
  });

  return NextResponse.json({ url: blob.url });
}
