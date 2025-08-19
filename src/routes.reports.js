import { Router } from 'express';
import { run } from './db.js';
import { z } from 'zod';

const router = Router();

const ReportSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.string().min(2),
  urgency: z.string().min(3),
  details: z.string().min(10)
});

router.post('/', async (req, res) => {
  const data = ReportSchema.parse(req.body);
  await run('INSERT INTO reports(name,email,role,urgency,details) VALUES (?,?,?,?,?)',
    [data.name, data.email, data.role, data.urgency, data.details]);
  res.json({ ok: true });
});

export default router;
