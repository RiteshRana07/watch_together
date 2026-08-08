"use client";
import { useEffect, useState } from "react";
import Nav from "../../components/Nav";
import { useCurrentUser } from "../../lib/use-current-user";

export default function LibraryPage() {
  const user = useCurrentUser();
  const [movies, setMovies] = useState(undefined);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function loadMovies() {
    fetch("/api/movies")
      .then((r) => r.json())
      .then((d) => setMovies(d.movies || []));
  }

  useEffect(() => {
    if (user) loadMovies();
  }, [user]);

  async function handleUpload(e) {
    e.preventDefault();
    setError("");
    if (!title.trim()) return setError("Give the movie a title");
    if (!file) return setError("Choose a video file");

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error);

      const res = await fetch("/api/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, videoUrl: uploadData.url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setTitle("");
      setFile(null);
      setShowForm(false);
      loadMovies();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Remove this movie from your library?")) return;
    await fetch(`/api/movies/${id}`, { method: "DELETE" });
    loadMovies();
  }

  if (!user) return null;

  return (
    <main>
      <Nav username={user.username} />
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex items-start justify-between mb-8">
          <div>
            <p className="text-xs uppercase tracking-wide text-accent mb-1">Your collection</p>
            <h1 className="text-2xl font-bold mb-1">Movie library</h1>
            <p className="text-sm text-neutral-500">
              Everything you've uploaded — ready to stream privately or share in a watch room.
            </p>
          </div>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="px-5 py-2.5 bg-accent rounded-lg font-medium hover:opacity-90 whitespace-nowrap"
          >
            + Upload movie
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleUpload}
            className="mb-8 p-6 rounded-xl bg-neutral-900 border border-neutral-800 space-y-4"
          >
            <input
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-4 py-2"
              placeholder="Movie title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              type="file"
              accept="video/mp4,video/webm,video/ogg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-sm text-neutral-400"
            />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              disabled={busy}
              className="bg-accent px-5 py-2 rounded-lg font-medium hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Uploading..." : "Add to library"}
            </button>
          </form>
        )}

        {movies === undefined && null}

        {movies && movies.length === 0 && (
          <div className="text-center py-20 border border-dashed border-neutral-800 rounded-xl">
            <p className="text-lg font-semibold mb-2">Your library is empty</p>
            <p className="text-sm text-neutral-500 mb-6">
              Upload a legally owned movie file to start your first private watch party.
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="px-5 py-2.5 bg-accent rounded-lg font-medium hover:opacity-90"
            >
              + Upload movie
            </button>
          </div>
        )}

        {movies && movies.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {movies.map((m) => (
              <div
                key={m.id}
                className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col gap-3"
              >
                <div className="aspect-video rounded-lg bg-neutral-950 flex items-center justify-center text-neutral-700 text-3xl">
                  🎬
                </div>
                <p className="font-medium truncate">{m.title}</p>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="text-xs text-neutral-500 hover:text-red-400 text-left"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
