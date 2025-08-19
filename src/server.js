import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import bcrypt from 'bcryptjs';
import hpp from 'hpp';
import rateLimit from 'express-rate-limit';
import csurf from 'csurf';

import { initDb, get } from './db.js';
import { signUser } from './auth.js';
import casesRouter from './routes.cases.js';
import reportsRouter from './routes.reports.js';
import meRouter from './routes.me.js';
import adminRouter from './routes.admin.js';

await initDb();

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(hpp());
app.use(morgan('combined'));
app.use(cookieParser());

const origins = (process.env.CORS_ORIGIN || '').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || origins.includes(origin)) return cb(null, true);
    return cb(new Error('CORS blocked'));
  },
  credentials: true
}));

const globalLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });
app.use(globalLimiter);
const loginLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'too_many_attempts' } });
const reportLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const adminLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false });

const csrfProtection = csurf({
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
});
function bypassCsrf(req) {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return true;
  if (req.path === '/api/health') return true;
  if (req.path === '/api/reports') return true; // публичная форма
  return false;
}
app.use((req,res,next)=> bypassCsrf(req)? next(): csrfProtection(req,res,next));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/auth/csrf', csrfProtection, (req, res) => res.json({ csrfToken: req.csrfToken() }));

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  const user = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const token = signUser(user);
  const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7*24*3600*1000 };
  if (process.env.COOKIE_DOMAIN) cookieOpts.domain = process.env.COOKIE_DOMAIN;
  res.cookie('token', token, cookieOpts);
  res.json({ ok: true, role: user.role, email: user.email });
});

app.post('/api/auth/logout', (req, res) => {
  const opts = { httpOnly: true, sameSite: 'lax' };
  if (process.env.COOKIE_DOMAIN) opts.domain = process.env.COOKIE_DOMAIN;
  res.clearCookie('token', opts);
  res.json({ ok: true });
});

app.use('/api/cases', casesRouter);
app.use('/api/reports', reportLimiter, reportsRouter);
app.use('/api/me', meRouter);
app.use('/api/admin', adminLimiter, adminRouter);

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`PBI API listening on port ${port}`));
