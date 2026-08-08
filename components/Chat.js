"use client";
import { useEffect, useRef, useState } from "react";

const EMOJIS = ["❤️", "😂", "😮", "👏", "🔥"];

export default function Chat({ channel, broadcast, username, users }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    if (!channel) return;

    function onMessage(m) {
      setMessages((prev) => [...prev, { type: "message", ...m }]);
    }
    function onMemberAdded(member) {
      setMessages((prev) => [
        ...prev,
        { type: "system", text: `${member.info.username} joined the room`, at: Date.now() },
      ]);
    }
    function onMemberRemoved(member) {
      setMessages((prev) => [
        ...prev,
        { type: "system", text: `${member.info.username} left the room`, at: Date.now() },
      ]);
    }

    channel.bind("chat:message", onMessage);
    channel.bind("pusher:member_added", onMemberAdded);
    channel.bind("pusher:member_removed", onMemberRemoved);

    return () => {
      channel.unbind("chat:message", onMessage);
      channel.unbind("pusher:member_added", onMemberAdded);
      channel.unbind("pusher:member_removed", onMemberRemoved);
    };
  }, [channel]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || !broadcast) return;
    broadcast("chat:message", { message: input, username });
    setInput("");
  }

  return (
    <div className="flex flex-col h-full bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-neutral-800 text-sm text-neutral-400">
        {users.length} watching · {users.join(", ")}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 text-sm">
        {messages.map((m, i) =>
          m.type === "system" ? (
            <p key={i} className="text-xs text-neutral-500 italic">
              {m.text}
            </p>
          ) : (
            <p key={i}>
              <span className="text-accent font-medium">{m.username}: </span>
              <span className="text-neutral-200">{m.message}</span>
            </p>
          )
        )}
        <div ref={endRef} />
      </div>

      <div className="px-4 py-2 flex gap-2 border-t border-neutral-800">
        {EMOJIS.map((e) => (
          <button
            key={e}
            onClick={() => broadcast?.("reaction:show", { emoji: e })}
            className="text-lg hover:scale-125 transition-transform"
          >
            {e}
          </button>
        ))}
      </div>

      <form onSubmit={sendMessage} className="p-3 border-t border-neutral-800 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Say something..."
          className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-sm"
        />
        <button className="px-3 py-1.5 bg-accent rounded-lg text-sm">Send</button>
      </form>
    </div>
  );
}
