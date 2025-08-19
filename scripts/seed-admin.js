import 'dotenv/config';
import { initDb, get, run } from '../src/db.js';
import bcrypt from 'bcryptjs';

await initDb();

const email = process.env.ADMIN_EMAIL;
const pass = process.env.ADMIN_PASSWORD || 'ChangeMe_2025';
if (!email) throw new Error('ADMIN_EMAIL is required');

const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
if (existing) {
  console.log('Admin already exists:', email);
  process.exit(0);
}
const hash = bcrypt.hashSync(pass, 10);
await run('INSERT INTO users(email,password_hash,role) VALUES (?,?,?)', [email, hash, 'admin']);
console.log('Admin created:', email);
