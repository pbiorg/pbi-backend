import { Router } from 'express';
import { all, get, run } from './db.js';
import { requireAuth } from './auth.js';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const router = Router();

const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['admin','staff']).default('staff'),
  allowed_cases: z.array(z.string()).default([])
});

async function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'unauthorized' });
  const u = await get('SELECT role FROM users WHERE id=?', [req.user.uid]);
  if (u?.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  next();
}

router.post('/users', requireAuth, requireAdmin, async (req, res) => {
  const data = CreateUserSchema.parse(req.body);
  const exist = await get('SELECT id FROM users WHERE email=?', [data.email]);
  if (exist) return res.status(409).json({ error: 'email_exists' });
  const hash = bcrypt.hashSync(data.password, 10);
  await run('INSERT INTO users(email,password_hash,role) VALUES (?,?,?)', [data.email, hash, data.role]);
  const user = await get('SELECT id FROM users WHERE email=?', [data.email]);
  for (const cid of data.allowed_cases) {
    await run('INSERT OR IGNORE INTO case_permissions(user_id,case_id) VALUES (?,?)', [user.id, cid]);
  }
  res.json({ ok: true, user_id: user.id });
});

router.get('/users', requireAuth, requireAdmin, async (_req, res) => {
  const rows = await all('SELECT id,email,role,created_at FROM users ORDER BY id DESC');
  res.json(rows);
});

router.post('/users/:uid/cases', requireAuth, requireAdmin, async (req, res) => {
  const uid = Number(req.params.uid);
  const ids = (req.body?.case_ids ?? []).filter(Boolean);
  await run('DELETE FROM case_permissions WHERE user_id=?', [uid]);
  for (const id of ids) {
    await run('INSERT OR IGNORE INTO case_permissions(user_id,case_id) VALUES (?,?)', [uid, id]);
  }
  res.json({ ok: true, user_id: uid, count: ids.length });
});

router.get('/users/:uid/cases', requireAuth, requireAdmin, async (req, res) => {
  const uid = Number(req.params.uid);
  const rows = await all(`
    SELECT c.* FROM cases c
    JOIN case_permissions p ON p.case_id = c.id
    WHERE p.user_id = ?
    ORDER BY c.created_at DESC
  `, [uid]);
  res.json(rows);
});

export default router;
