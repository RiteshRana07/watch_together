# WatchTogether

A private watch-party app: sign up, upload a movie you own (or paste a
direct video URL), create a room, and watch in sync with friends — with
live chat and reactions. Built to deploy cleanly on **Vercel**.

## Stack

- **Next.js 14** (App Router), plain serverless — no custom server
- **Postgres** for data (any provider — Vercel Postgres, Neon, Supabase...)
- **Vercel Blob** for uploaded video files
- **Pusher Channels** (free tier) for real-time sync, chat, and presence
  (who's in the room) — this replaces a traditional WebSocket server, since
  serverless functions can't hold a persistent connection open themselves
- **JWT in an httpOnly cookie** for auth (bcrypt-hashed passwords)

## Why this specific stack

Vercel deploys Next.js as serverless functions: no long-lived process, and
no writable local disk between requests. That rules out a local SQLite
file, local file uploads, and a custom Socket.io server — all three are
swapped here for hosted equivalents that work within that model.

## 1. Set up the three services (all have free tiers)

**Database — Postgres**
- Easiest: in your Vercel project dashboard, go to **Storage → Create
  Database → Postgres** (powered by Neon). It sets `DATABASE_URL`
  automatically once connected to the project.
- Or use any Postgres you already have (Neon, Supabase, Railway...) and set
  `DATABASE_URL` yourself.

**File uploads — Vercel Blob**
- In your Vercel project: **Storage → Create Database → Blob**. It sets
  `BLOB_READ_WRITE_TOKEN` automatically once connected.
- Uploads work without this being set up too — you'll just get an error
  message if someone tries to upload a file. Pasting a video URL still
  works fine either way.

**Real-time — Pusher Channels**
- Create a free account/app at https://dashboard.pusher.com → **Channels →
  Create app**.
- Under **App Keys**, copy: `app_id`, `key`, `secret`, `cluster`.
- Set these in Vercel (Project → Settings → Environment Variables):
  - `PUSHER_APP_ID`
  - `PUSHER_KEY`
  - `PUSHER_SECRET`
  - `PUSHER_CLUSTER`
  - `NEXT_PUBLIC_PUSHER_KEY` — same value as `PUSHER_KEY`
  - `NEXT_PUBLIC_PUSHER_CLUSTER` — same value as `PUSHER_CLUSTER`

  (The `NEXT_PUBLIC_` versions are what the browser uses to connect; the
  plain ones are used server-side to send events.)

Also set `JWT_SECRET` to any long random string.

After setting env vars in Vercel, **redeploy** — env var changes don't
apply to already-built deployments.

## 2. Local development

```bash
npm install
cp .env.example .env   # fill in the values from step 1
npm run dev
```

Open http://localhost:3000.

## How sync works

1. Whoever plays, pauses, or seeks calls the app's `/api/rooms/[code]/broadcast`
   route, which relays the event to everyone else in the room over Pusher.
2. Every few seconds, clients also send a heartbeat with their current time,
   so someone who joins mid-video (or drifts) catches up automatically —
   within a few seconds.
3. If a client's local time is more than ~0.75s off from what it receives,
   it snaps to the correct time instead of just letting playback continue.

This is a "best effort" sync model, not frame-accurate broadcast-grade sync
— good enough for a shared movie night. There's no single "host" holding
state, so a brand-new joiner syncs on the next heartbeat (≤4s) rather than
instantly.

## Production checklist

- Use a strong random `JWT_SECRET`
- Consider rate limiting `/api/auth/*` and `/api/upload`
- Only allow uploading/sharing video content you own or have rights to
- Vercel Blob's free tier and Pusher's free tier both have usage caps —
  check current limits if you expect real traffic

## Project structure

```
lib/
  db.js                 # Postgres schema + queries (users, movies, rooms)
  auth.js                # password hashing, JWT, cookies
  pusher.js               # server-side Pusher client
  pusher-client.js         # browser-side Pusher client
  use-current-user.js       # client hook: fetch /api/auth/me, redirect if signed out
app/
  page.js                # landing page
  login/, signup/         # auth pages
  dashboard/              # home: welcome + stats + quick actions
  library/                 # movie library: upload + list + delete
  rooms/                    # active rooms + join by code
  rooms/create/              # create a room from a library movie or a URL
  room/[code]/                # the live watch room (video + chat)
  api/
    auth/{signup,login,logout,me}/
    movies/  movies/[id]/
    rooms/  rooms/[code]/  rooms/[code]/broadcast/
    upload/
    pusher/auth/            # presence-channel authorization
components/
  Nav.js                  # shared top nav for signed-in pages
  VideoPlayer.js            # synced <video> element
  Chat.js                     # live chat + reactions
```

## How the movie library works

Uploading is a separate step from creating a room, matching the reference
flow: upload once to your library (stored via Vercel Blob + a `movies` row),
then create as many rooms from that movie as you like. Rooms can also be
created from a one-off direct video URL instead — YouTube links aren't
supported yet since that needs the YouTube IFrame Player API for sync
(rather than a plain `<video>` element); pasting a YouTube URL is rejected
with a clear error rather than silently not syncing.
