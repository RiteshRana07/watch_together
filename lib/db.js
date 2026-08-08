// Uses Postgres instead of a local SQLite file, because serverless hosts
// like Vercel have a read-only filesystem (aside from /tmp, which is wiped
// between invocations) — a file-based DB simply won't persist there.
// Works with any Postgres: Vercel Postgres, Neon, Supabase, Railway, etc.
// Just set DATABASE_URL.
const { Pool } = require("pg");
const crypto = require("crypto");

if (!process.env.DATABASE_URL) {
  console.warn(
    "[db] DATABASE_URL is not set. Set it in your environment (see .env.example)."
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
});

let schemaReady;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS movies (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL REFERENCES users(id),
        title TEXT NOT NULL,
        video_url TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        video_url TEXT NOT NULL,
        video_title TEXT,
        video_source TEXT NOT NULL,
        movie_id TEXT REFERENCES movies(id),
        host_id TEXT NOT NULL REFERENCES users(id),
        created_at BIGINT NOT NULL
      );
    `);
  }
  return schemaReady;
}

function id() {
  return crypto.randomUUID();
}
function shortCode(length = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no confusing chars
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

async function createUser({ username, email, passwordHash }) {
  await ensureSchema();
  const userId = id();
  await pool.query(
    `INSERT INTO users (id, username, email, password_hash, created_at) VALUES ($1, $2, $3, $4, $5)`,
    [userId, username, email, passwordHash, Date.now()]
  );
  return { id: userId, username, email };
}

async function getUserByEmail(email) {
  await ensureSchema();
  const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return rows[0] || null;
}

async function getUserById(userId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT id, username, email FROM users WHERE id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function createRoom({ name, videoUrl, videoTitle, videoSource, movieId, hostId }) {
  await ensureSchema();
  const roomId = id();
  let code;
  do {
    code = shortCode(6);
  } while (await getRoomByCode(code));

  await pool.query(
    `INSERT INTO rooms (id, code, name, video_url, video_title, video_source, movie_id, host_id, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [roomId, code, name, videoUrl, videoTitle || null, videoSource, movieId || null, hostId, Date.now()]
  );

  return getRoomByCode(code);
}

async function getRoomByCode(code) {
  await ensureSchema();
  const { rows } = await pool.query(`SELECT * FROM rooms WHERE code = $1`, [code]);
  return rows[0] || null;
}

async function listRoomsForUser(hostId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT * FROM rooms WHERE host_id = $1 ORDER BY created_at DESC`,
    [hostId]
  );
  return rows;
}

async function createMovie({ title, videoUrl, ownerId }) {
  await ensureSchema();
  const movieId = id();
  await pool.query(
    `INSERT INTO movies (id, owner_id, title, video_url, created_at) VALUES ($1, $2, $3, $4, $5)`,
    [movieId, ownerId, title, videoUrl, Date.now()]
  );
  return getMovieById(movieId, ownerId);
}

async function listMoviesForUser(ownerId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT * FROM movies WHERE owner_id = $1 ORDER BY created_at DESC`,
    [ownerId]
  );
  return rows;
}

async function getMovieById(movieId, ownerId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT * FROM movies WHERE id = $1 AND owner_id = $2`,
    [movieId, ownerId]
  );
  return rows[0] || null;
}

async function deleteMovie(movieId, ownerId) {
  await ensureSchema();
  await pool.query(`DELETE FROM movies WHERE id = $1 AND owner_id = $2`, [movieId, ownerId]);
}

module.exports = {
  pool,
  createUser,
  getUserByEmail,
  getUserById,
  createRoom,
  getRoomByCode,
  listRoomsForUser,
  createMovie,
  listMoviesForUser,
  getMovieById,
  deleteMovie,
};
