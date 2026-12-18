import { HttpError } from './errors.js';

export const LOAN_PERIOD_DAYS = 14;
export const MAX_ACTIVE_LOANS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * All business rules live here so they are enforced no matter which client calls the API.
 * `now` is injectable so tests can control the clock.
 */
export function createLoanService(db, now = () => new Date()) {
  const getBook = db.prepare('SELECT * FROM books WHERE id = ?');
  const countActiveForBook = db.prepare(
    'SELECT COUNT(*) AS n FROM loans WHERE book_id = ? AND returned_at IS NULL'
  );
  const countActiveForUser = db.prepare(
    'SELECT COUNT(*) AS n FROM loans WHERE user_id = ? AND returned_at IS NULL'
  );
  const userHasBook = db.prepare(
    'SELECT 1 FROM loans WHERE user_id = ? AND book_id = ? AND returned_at IS NULL'
  );
  const insertLoan = db.prepare(
    'INSERT INTO loans (book_id, user_id, borrowed_at, due_at) VALUES (?, ?, ?, ?)'
  );
  const getLoan = db.prepare('SELECT * FROM loans WHERE id = ?');
  const markReturned = db.prepare('UPDATE loans SET returned_at = ? WHERE id = ?');

  const loanView = `
    SELECT l.id, l.book_id AS bookId, b.title, b.author,
           l.user_id AS userId, u.name AS memberName,
           l.borrowed_at AS borrowedAt, l.due_at AS dueAt
    FROM loans l
    JOIN books b ON b.id = l.book_id
    JOIN users u ON u.id = l.user_id
    WHERE l.returned_at IS NULL`;

  const withOverdue = (row) => ({ ...row, overdue: new Date(row.dueAt) < now() });

  function listBooks(q = '') {
    const like = `%${q.trim().toLowerCase()}%`;
    return db
      .prepare(
        `SELECT b.id, b.title, b.author, b.total_copies AS totalCopies,
                b.total_copies - (SELECT COUNT(*) FROM loans l
                                  WHERE l.book_id = b.id AND l.returned_at IS NULL) AS availableCopies
         FROM books b
         WHERE lower(b.title) LIKE ? OR lower(b.author) LIKE ?
         ORDER BY b.title`
      )
      .all(like, like);
  }

  // better-sqlite3 transactions are synchronous and SQLite allows one writer at a time,
  // so the availability check and the insert below cannot interleave with another borrow.
  // That is what guarantees exactly one winner for the last copy.
  const borrowTx = db.transaction((userId, bookId) => {
    const book = getBook.get(bookId);
    if (!book) throw new HttpError(404, 'BOOK_NOT_FOUND', 'Book not found.');

    if (userHasBook.get(userId, bookId)) {
      throw new HttpError(409, 'ALREADY_BORROWED', 'You already have this book on loan.');
    }
    if (countActiveForUser.get(userId).n >= MAX_ACTIVE_LOANS) {
      throw new HttpError(
        409,
        'LOAN_LIMIT_REACHED',
        `You can have at most ${MAX_ACTIVE_LOANS} active loans. Return a book first.`
      );
    }
    if (countActiveForBook.get(bookId).n >= book.total_copies) {
      throw new HttpError(409, 'BOOK_UNAVAILABLE', 'Sorry, this book is no longer available.');
    }

    const borrowed = now();
    const due = new Date(borrowed.getTime() + LOAN_PERIOD_DAYS * DAY_MS);
    const { lastInsertRowid } = insertLoan.run(
      bookId, userId, borrowed.toISOString(), due.toISOString()
    );
    return lastInsertRowid;
  });

  const returnTx = db.transaction((loanId, actor) => {
    const loan = getLoan.get(loanId);
    if (!loan) throw new HttpError(404, 'LOAN_NOT_FOUND', 'Loan not found.');
    if (actor.role !== 'librarian' && loan.user_id !== actor.id) {
      throw new HttpError(403, 'FORBIDDEN', 'You can only return your own loans.');
    }
    if (loan.returned_at) {
      throw new HttpError(409, 'ALREADY_RETURNED', 'This loan was already returned.');
    }
    markReturned.run(now().toISOString(), loanId);
  });

  return {
    listBooks,
    borrow(userId, bookId) {
      const loanId = borrowTx.immediate(userId, bookId);
      return withOverdue(db.prepare(`${loanView} AND l.id = ?`).get(loanId));
    },
    returnLoan(loanId, actor) {
      returnTx.immediate(loanId, actor);
    },
    listActiveLoans() {
      return db.prepare(`${loanView} ORDER BY l.due_at`).all().map(withOverdue);
    },
    listActiveLoansForUser(userId) {
      return db.prepare(`${loanView} AND l.user_id = ? ORDER BY l.due_at`).all(userId).map(withOverdue);
    },
  };
}
