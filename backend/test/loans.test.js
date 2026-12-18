import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';

const DAY = 24 * 60 * 60 * 1000;
let db, server, base, clock;

const LIBRARIAN = 1, ALICE = 2, BOB = 3;

beforeEach(async () => {
  clock = new Date('2026-01-01T10:00:00Z');
  db = openDb(':memory:');
  db.exec(`
    INSERT INTO users VALUES (1,'Lena','l@example.com','librarian'),(2,'Alice','a@example.com','member'),(3,'Bob','b@example.com','member');
    INSERT INTO books VALUES (1,'Book A','Auth A',1),(2,'Book B','Auth B',2),(3,'Book C','Auth C',2),(4,'Book D','Auth D',2),(5,'Book E','Auth E',2);
  `);
  server = createApp(db, () => clock).listen(0);
  base = `http://localhost:${server.address().port}`;
});
afterEach(() => server.close());

const call = (method, path, userId) =>
  fetch(base + path, { method, headers: { 'X-User-Id': String(userId) } });
const borrow = (user, book) => call('POST', `/api/books/${book}/borrow`, user);

test('loan is due 14 days after borrowing', async () => {
  const res = await borrow(ALICE, 1);
  assert.equal(res.status, 201);
  const loan = await res.json();
  assert.equal(new Date(loan.dueAt) - new Date(loan.borrowedAt), 14 * DAY);
});

test('member cannot hold more than 3 active loans', async () => {
  for (const b of [2, 3, 4]) assert.equal((await borrow(ALICE, b)).status, 201);
  const res = await borrow(ALICE, 5);
  assert.equal(res.status, 409);
  assert.equal((await res.json()).code, 'LOAN_LIMIT_REACHED');
});

test('returning a book frees a slot under the limit', async () => {
  const ids = [];
  for (const b of [2, 3, 4]) ids.push((await (await borrow(ALICE, b)).json()).id);
  await call('POST', `/api/loans/${ids[0]}/return`, ALICE);
  assert.equal((await borrow(ALICE, 5)).status, 201);
});

test('last copy: exactly one of two simultaneous borrowers wins', async () => {
  const [a, b] = await Promise.all([borrow(ALICE, 1), borrow(BOB, 1)]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409]);
  const loser = a.status === 409 ? a : b;
  assert.equal((await loser.json()).code, 'BOOK_UNAVAILABLE');
});

test('available copies are reported and drop after borrowing', async () => {
  await borrow(ALICE, 2);
  const books = await (await call('GET', '/api/books', BOB)).json();
  assert.equal(books.find((x) => x.id === 2).availableCopies, 1);
});

test('search matches title or author, case-insensitive', async () => {
  const res = await (await call('GET', '/api/books?q=auth%20c', ALICE)).json();
  assert.deepEqual(res.map((b) => b.title), ['Book C']);
});

test('overdue loans are flagged once past the due date', async () => {
  await borrow(ALICE, 1);
  let mine = await (await call('GET', '/api/loans/mine', ALICE)).json();
  assert.equal(mine[0].overdue, false);
  clock = new Date(clock.getTime() + 15 * DAY);
  mine = await (await call('GET', '/api/loans/mine', ALICE)).json();
  assert.equal(mine[0].overdue, true);
});

test('role enforcement happens in the backend', async () => {
  assert.equal((await borrow(LIBRARIAN, 1)).status, 403);
  assert.equal((await call('GET', '/api/loans', ALICE)).status, 403);
  assert.equal((await call('GET', '/api/loans/mine', LIBRARIAN)).status, 403);
  assert.equal((await borrow(999, 1)).status, 401);
});

test('members cannot return others\' loans; librarians can', async () => {
  const loan = await (await borrow(ALICE, 1)).json();
  assert.equal((await call('POST', `/api/loans/${loan.id}/return`, BOB)).status, 403);
  assert.equal((await call('POST', `/api/loans/${loan.id}/return`, LIBRARIAN)).status, 204);
  assert.equal((await call('POST', `/api/loans/${loan.id}/return`, LIBRARIAN)).status, 409);
  const all = await (await call('GET', '/api/loans', LIBRARIAN)).json();
  assert.equal(all.length, 0);
});

test('same member cannot borrow two copies of the same book', async () => {
  await borrow(ALICE, 2);
  const res = await borrow(ALICE, 2);
  assert.equal(res.status, 409);
  assert.equal((await res.json()).code, 'ALREADY_BORROWED');
});
