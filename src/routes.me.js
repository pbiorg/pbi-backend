import { Router } from 'express';
import { get, all } from './db.js';
import { requireAuth } from './auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const u = await get('SELECT id,email,role,created_at FROM users WHERE id=?', [req.user.uid]);
  res.json(u);
});

router.get('/cases', requireAuth, async (req, res) => {
  const roleRow = await get('SELECT role FROM users WHERE id=?', [req.user.uid]);
  if (roleRow?.role === 'admin') {
    const rows = await all('SELECT * FROM cases ORDER BY created_at DESC');
    return res.json(rows);
  }
  const rows = await all(`
    SELECT c.* FROM cases c
    JOIN case_permissions p ON p.case_id = c.id
    WHERE p.user_id = ?
    ORDER BY c.created_at DESC
  `, [req.user.uid]);
  res.json(rows);
});

export default router;
