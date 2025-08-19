import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

export function signUser(u) {
  return jwt.sign({ uid: u.id, role: u.role, email: u.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
}
export function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}
