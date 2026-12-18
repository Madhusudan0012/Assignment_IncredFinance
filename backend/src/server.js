import { openDb } from './db.js';
import { createApp } from './app.js';

const db = openDb();
const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get();
if (n === 0) console.warn('Database is empty. Run `npm run seed` first.');

const port = process.env.PORT || 3000;
createApp(db).listen(port, () => console.log(`API listening on http://localhost:${port}`));
