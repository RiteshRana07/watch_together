"use client";
import { useEffect, useRef, useState } from "react";

// Drift tolerance: if the player is more than this many seconds away from
// the group's playback position, snap to it instead of just letting it play on.
const DRIFT_TOLERANCE = 0.75;

export default function VideoPlayer({ videoUrl, channel, broadcast }) {
  const videoRef = useRef(null);
  const applyingRemote = useRef(false);
  const [reactions, setReactions] = useState([]);

  useEffect(() => {
    if (!channel) return;
    const video = videoRef.current;

    function applySync({ time, playing }) {
      if (!video) return;
      applyingRemote.current = true;
      if (Math.abs(video.currentTime - time) > DRIFT_TOLERANCE) {
        video.currentTime = time;
      }
      if (playing && video.paused) video.play().catch(() => {});
      if (!playing && !video.paused) video.pause();
      setTimeout(() => (applyingRemote.current = false), 150);
    }

    function onAction({ action, time }) {
      applyingRemote.current = true;
      if (video) video.currentTime = time;
      if (action === "play") video?.play().catch(() => {});
      if (action === "pause") video?.pause();
      setTimeout(() => (applyingRemote.current = false), 150);
    }

    function onHeartbeat({ time, playing }) {
      applySync({ time, playing });
    }

    function onReaction({ emoji }) {
      const id = Math.random().toString(36).slice(2);
      setReactions((r) => [...r, { id, emoji, left: 10 + Math.random() * 80 }]);
      setTimeout(() => setReactions((r) => r.filter((x) => x.id !== id)), 2000);
    }

    channel.bind("player:action", onAction);
    channel.bind("player:heartbeat", onHeartbeat);
    channel.bind("reaction:show", onReaction);

    return () => {
      channel.unbind("player:action", onAction);
      channel.unbind("player:heartbeat", onHeartbeat);
      channel.unbind("reaction:show", onReaction);
    };
  }, [channel]);

  // Send a lightweight heartbeat every few seconds so latecomers / drifted
  // clients catch up, even if nobody explicitly pauses or seeks.
  useEffect(() => {
    if (!broadcast) return;
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video || applyingRemote.current) return;
      broadcast("player:heartbeat", { time: video.currentTime, playing: !video.paused });
    }, 4000);
    return () => clearInterval(interval);
  }, [broadcast]);

  function emit(action) {
    if (applyingRemote.current) return;
    const video = videoRef.current;
    if (!video || !broadcast) return;
    broadcast("player:action", { action, time: video.currentTime });
  }

  return (
    <div className="relative rounded-xl overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={videoUrl}
        controls
        className="w-full aspect-video"
        onPlay={() => emit("play")}
        onPause={() => emit("pause")}
        onSeeked={() => emit("seek")}
      />
      {reactions.map((r) => (
        <span
          key={r.id}
          className="absolute bottom-10 text-3xl animate-bounce pointer-events-none"
          style={{ left: `${r.left}%` }}
        >
          {r.emoji}
        </span>
      ))}
    </div>
  );
}
