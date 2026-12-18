# Library Management System

Angular frontend + Node.js (Express) backend with SQLite. No real auth: pick a mock user from a dropdown.

## Run it

Requires Node.js 22.13 or newer (uses the built-in `node:sqlite`, so there are no native modules to compile). It prints an "ExperimentalWarning" about SQLite on start; that is expected.

```bash
# Terminal 1 - backend (http://localhost:3000)
cd backend
npm install
npm run seed      # creates library.db and loads seed data (safe to re-run; resets data)
npm start

# Terminal 2 - frontend (http://localhost:4200, proxies /api to the backend)
cd frontend
npm install
npm start
```

Backend tests: `cd backend && npm test`

### Mock users

| Name | Role |
|---|---|
| Lena Librarian | librarian |
| Alice Member | member |
| Bob Member | member (starts with an **overdue** loan) |
| Carol Member | member |

Seed data: 12 books (several with 1 copy, others with 2-4), 1 librarian, 3 members, 3 sample loans. All data is fake.

## Business rules (enforced in `backend/src/loanService.js`)

1. Loan period is 14 days from borrowing.
2. A member can have at most 3 active loans.
3. Overdue is computed on read (`dueAt < now` and not returned) and returned as `overdue: true`; the UI highlights these rows with an OVERDUE badge.
4. Last copy: the availability check and the insert run inside one SQLite write transaction (`BEGIN IMMEDIATE`, see `inTransaction` in `db.js`), so two simultaneous borrowers cannot both succeed. The loser gets `409 BOOK_UNAVAILABLE`. A test covers this.

Extra rules I added: a member cannot borrow a second copy of a book they already hold; members can only return their own loans; librarians can return any loan.

## Data model

- `users(id, name, email, role['member'|'librarian'])`
- `books(id, title, author, total_copies)`
- `loans(id, book_id -> books, user_id -> users, borrowed_at, due_at, returned_at NULL)`

Available copies are derived: `total_copies - count(active loans)`, so there is no counter to drift out of sync. An active loan is one with `returned_at IS NULL`.

## API

The client sends `X-User-Id: <id>` on every call. The backend loads the user and role from the DB and checks permissions itself. Errors look like `{ "code": "...", "message": "..." }`.

| Method & path | Who | Purpose |
|---|---|---|
| `GET /api/users` | anyone | Users for the dropdown |
| `GET /api/books?q=` | any user | Search title/author, includes `availableCopies` |
| `POST /api/books/:id/borrow` | member | Borrow; 409 `BOOK_UNAVAILABLE` / `LOAN_LIMIT_REACHED` / `ALREADY_BORROWED` |
| `GET /api/loans/mine` | member | My active loans with `dueAt`, `overdue` |
| `GET /api/loans` | librarian | All active loans |
| `POST /api/loans/:id/return` | owner or librarian | Return a loan (204) |

## Design notes

- Rules live in one service, separate from the HTTP layer, with an injectable clock so overdue logic is testable.
- SQLite via Node's built-in `node:sqlite` (synchronous), which makes the transaction-based concurrency guarantee simple and avoids native build steps.
- Frontend uses standalone components and signals. `loan-table` is shared between the member and librarian views.

## AI usage note

<!-- FILL THIS IN HONESTLY before submitting. -->
- **Tools used:** _e.g. Claude_
- **Used for:** _e.g. initial scaffolding, tests, README draft_
- **One suggestion I changed or rejected, and why:** _write a real example from your own review of the code_
