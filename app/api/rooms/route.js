import { NextResponse } from "next/server";
import { cookies } from "next/headers";
const { verifyToken } = require("../../../lib/auth");
const { createRoom, listRoomsForUser, getMovieById } = require("../../../lib/db");

function requireUser() {
  const token = cookies().get("wt_session")?.value;
  const payload = token && verifyToken(token);
  return payload;
}

export async function GET() {
  const payload = requireUser();
  if (!payload) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const rooms = await listRoomsForUser(payload.userId);
  return NextResponse.json({ rooms });
}

export async function POST(req) {
  const payload = requireUser();
  if (!payload) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { name, source, movieId, videoUrl } = await req.json();
  if (!name) {
    return NextResponse.json({ error: "Room name is required" }, { status: 400 });
  }

  let room;

  if (source === "library") {
    if (!movieId) {
      return NextResponse.json({ error: "Pick a movie from your library" }, { status: 400 });
    }
    // Look the movie up server-side (and confirm this user owns it) rather
    // than trusting a client-supplied URL for a "from library" room.
    const movie = await getMovieById(movieId, payload.userId);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found in your library" }, { status: 404 });
    }
    room = await createRoom({
      name,
      videoUrl: movie.video_url,
      videoTitle: movie.title,
      videoSource: "library",
      movieId: movie.id,
      hostId: payload.userId,
    });
  } else {
    if (!videoUrl) {
      return NextResponse.json({ error: "Paste a video URL" }, { status: 400 });
    }
    if (/youtube\.com|youtu\.be/i.test(videoUrl)) {
      return NextResponse.json(
        { error: "YouTube links aren't supported yet — paste a direct video file link (.mp4, .webm, .ogg) instead." },
        { status: 400 }
      );
    }
    room = await createRoom({
      name,
      videoUrl,
      videoSource: "url",
      hostId: payload.userId,
    });
  }

  return NextResponse.json({ room });
}
