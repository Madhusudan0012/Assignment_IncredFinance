import express from 'express';
import cors from 'cors';
import { HttpError } from './errors.js';
import { createLoanService } from './loanService.js';

export function createApp(db, now) {
  const app = express();
  const loans = createLoanService(db, now);
  app.use(cors());
  app.use(express.json());

  // Mock auth: the client sends the chosen user's id in the X-User-Id header.
  // The role is always looked up from the DB, never trusted from the client.
  const getUser = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?');
  const requireUser = (req, _res, next) => {
    const user = getUser.get(Number(req.header('X-User-Id')));
    if (!user) return next(new HttpError(401, 'UNKNOWN_USER', 'Select a valid user.'));
    req.user = user;
    next();
  };
  const requireRole = (role) => (req, _res, next) =>
    req.user.role === role
      ? next()
      : next(new HttpError(403, 'FORBIDDEN', `This action is for ${role}s only.`));

  const wrap = (fn) => (req, res, next) => {
    try { fn(req, res); } catch (e) { next(e); }
  };
  const idParam = (req) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'BAD_ID', 'Invalid id.');
    return id;
  };

  app.get('/api/users', (_req, res) =>
    res.json(db.prepare('SELECT id, name, email, role FROM users ORDER BY role DESC, name').all())
  );

  app.get('/api/books', requireUser, wrap((req, res) => {
    res.json(loans.listBooks(String(req.query.q ?? '')));
  }));

  app.post('/api/books/:id/borrow', requireUser, requireRole('member'), wrap((req, res) => {
    res.status(201).json(loans.borrow(req.user.id, idParam(req)));
  }));

  app.get('/api/loans/mine', requireUser, requireRole('member'), wrap((req, res) => {
    res.json(loans.listActiveLoansForUser(req.user.id));
  }));

  app.get('/api/loans', requireUser, requireRole('librarian'), wrap((_req, res) => {
    res.json(loans.listActiveLoans());
  }));

  app.post('/api/loans/:id/return', requireUser, wrap((req, res) => {
    loans.returnLoan(idParam(req), req.user);
    res.status(204).end();
  }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ code: err.code, message: err.message });
    }
    console.error(err);
    res.status(500).json({ code: 'INTERNAL', message: 'Something went wrong.' });
  });

  return app;
}
