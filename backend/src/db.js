import Database from 'better-sqlite3';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role  TEXT NOT NULL CHECK (role IN ('member', 'librarian'))
);
CREATE TABLE IF NOT EXISTS books (
  id           INTEGER PRIMARY KEY,
  title        TEXT NOT NULL,
  author       TEXT NOT NULL,
  total_copies INTEGER NOT NULL CHECK (total_copies > 0)
);
CREATE TABLE IF NOT EXISTS loans (
  id          INTEGER PRIMARY KEY,
  book_id     INTEGER NOT NULL REFERENCES books(id),
  user_id     INTEGER NOT NULL REFERENCES users(id),
  borrowed_at TEXT NOT NULL,
  due_at      TEXT NOT NULL,
  returned_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_loans_active ON loans(returned_at, user_id, book_id);
`;

export function openDb(file = process.env.DB_FILE || 'library.db') {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}
