import { openDb, inTransaction } from './db.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const db = openDb();

db.exec('DELETE FROM loans; DELETE FROM books; DELETE FROM users;');

const users = [
  [1, 'Lena Librarian', 'lena.librarian@example.com', 'librarian'],
  [2, 'Alice Member', 'alice@example.com', 'member'],
  [3, 'Bob Member', 'bob@example.com', 'member'],
  [4, 'Carol Member', 'carol@example.com', 'member'],
];

// [id, title, author, copies] - several have exactly one copy.
const books = [
  [1, 'The Pragmatic Programmer', 'Andrew Hunt', 3],
  [2, 'Clean Code', 'Robert C. Martin', 2],
  [3, 'Designing Data-Intensive Applications', 'Martin Kleppmann', 1],
  [4, 'Refactoring', 'Martin Fowler', 2],
  [5, 'Atomic Habits', 'James Clear', 4],
  [6, 'Sapiens', 'Yuval Noah Harari', 1],
  [7, 'Deep Work', 'Cal Newport', 2],
  [8, 'The Hobbit', 'J.R.R. Tolkien', 3],
  [9, '1984', 'George Orwell', 1],
  [10, 'Thinking, Fast and Slow', 'Daniel Kahneman', 2],
  [11, 'The Art of War', 'Sun Tzu', 1],
  [12, 'Zero to One', 'Peter Thiel', 2],
];

const now = Date.now();
const loan = (book, user, borrowedDaysAgo) => [
  book, user,
  new Date(now - borrowedDaysAgo * DAY_MS).toISOString(),
  new Date(now + (14 - borrowedDaysAgo) * DAY_MS).toISOString(),
];
// Bob has one overdue loan (borrowed 20 days ago); Alice has one normal loan.
const loans = [loan(3, 3, 20), loan(5, 2, 2), loan(6, 4, 5)];

inTransaction(db, () => {
  const u = db.prepare('INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)');
  const b = db.prepare('INSERT INTO books (id, title, author, total_copies) VALUES (?, ?, ?, ?)');
  const l = db.prepare('INSERT INTO loans (book_id, user_id, borrowed_at, due_at) VALUES (?, ?, ?, ?)');
  users.forEach((r) => u.run(...r));
  books.forEach((r) => b.run(...r));
  loans.forEach((r) => l.run(...r));
});

console.log(`Seeded ${users.length} users, ${books.length} books, ${loans.length} loans.`);
