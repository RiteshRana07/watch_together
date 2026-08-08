"use client";
import { useEffect, useState, useCallback } from "react";
import { getPusherClient } from "../../../lib/pusher-client";
import VideoPlayer from "../../../components/VideoPlayer";
import Chat from "../../../components/Chat";

export default function RoomPage({ params }) {
  const code = params.code.toUpperCase();
  const [room, setRoom] = useState(undefined);
  const [channel, setChannel] = useState(null);
  const [socketId, setSocketId] = useState(null);
  const [users, setUsers] = useState([]);
  const [username, setUsername] = useState("Guest");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/rooms/${code}`)
      .then((r) => r.json())
      .then((d) => setRoom(d.room || null));
  }, [code]);

  useEffect(() => {
    if (room === undefined || room === null) return;
    let ch;
    const pusher = getPusherClient();

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setUsername(d.user.username);

        const onConnected = () => setSocketId(pusher.connection.socket_id);
        pusher.connection.bind("connected", onConnected);
        if (pusher.connection.state === "connected") onConnected();

        ch = pusher.subscribe(`presence-room-${code}`);
        ch.bind("pusher:subscription_succeeded", (members) => {
          const names = [];
          members.each((m) => names.push(m.info.username));
          setUsers(names);
        });
        ch.bind("pusher:member_added", (member) => {
          setUsers((u) => [...u, member.info.username]);
        });
        ch.bind("pusher:member_removed", (member) => {
          setUsers((u) => u.filter((n) => n !== member.info.username));
        });

        setChannel(ch);
      });

    return () => {
      pusher.unsubscribe(`presence-room-${code}`);
    };
  }, [room, code]);

  const broadcast = useCallback(
    (event, data) => {
      fetch(`/api/rooms/${code}/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, data, socketId }),
      }).catch(() => {});
    },
    [code, socketId]
  );

  function copyInviteLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (room === undefined) return null;
  if (room === null) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center">
        <h1 className="text-xl font-semibold mb-2">Room not found</h1>
        <p className="text-neutral-500 text-sm">Double-check the room code and try again.</p>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">{room.name}</h1>
          <p className="text-xs text-neutral-500">
            {room.video_title ? `${room.video_title} · ` : ""}Room code: {room.code}
          </p>
        </div>
        <button
          onClick={copyInviteLink}
          className="text-sm px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700"
        >
          {copied ? "Link copied!" : "Copy invite link"}
        </button>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <VideoPlayer videoUrl={room.video_url} channel={channel} broadcast={broadcast} />
        <div className="h-[520px]">
          <Chat channel={channel} broadcast={broadcast} username={username} users={users} />
        </div>
      </div>
    </main>
  );
}
