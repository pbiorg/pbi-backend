import { Router } from 'express';
import { all, run } from './db.js';
import { requireAuth } from './auth.js';
import { z } from 'zod';

const router = Router();

router.get('/', async (_req, res) => {
  const rows = await all('SELECT * FROM cases ORDER BY created_at DESC LIMIT 5');
  res.json(rows);
});

const CaseSchema = z.object({
  id: z.string().min(3),
  age_group: z.string(),
  incident: z.string(),
  region: z.string(),
  status: z.enum(['ok','ref','open']),
  status_label: z.string(),
  measures: z.string()
});

router.post('/', requireAuth, async (req, res) => {
  if (!['admin','staff'].includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
  const data = CaseSchema.parse(req.body);
  const sql = `INSERT INTO cases(id, age_group, incident, region, status, status_label, measures)
               VALUES (?,?,?,?,?,?,?)
               ON CONFLICT (id) DO UPDATE SET
                 age_group=excluded.age_group,
                 incident=excluded.incident,
                 region=excluded.region,
                 status=excluded.status,
                 status_label=excluded.status_label,
                 measures=excluded.measures`;
  await run(sql, [data.id, data.age_group, data.incident, data.region, data.status, data.status_label, data.measures]);
  res.json({ ok: true, id: data.id });
});

export default router;
