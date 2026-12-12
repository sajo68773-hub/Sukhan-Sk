import jwt from 'jsonwebtoken';
import { User } from './models.js';

export const sign = (payload) => jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });
const read = (req) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try { return jwt.verify(h.slice(7), process.env.JWT_SECRET); } catch { return null; }
};
export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const clean = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export const optionalAuth = async (req, res, next) => {
  try {
    const t = read(req);
    if (t && t.role === 'user') {
      const u = await User.findById(t.id);
      if (u && u.active) req.user = u;
    }
  } catch { /* ignore */ }
  next();
};
export const requireAuth = async (req, res, next) => {
  await optionalAuth(req, res, () => {});
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  User.updateOne({ _id: req.user._id }, { lastActive: new Date() }).catch(() => {});
  next();
};
export const requireAdmin = (req, res, next) => {
  const t = read(req);
  if (!t || t.role !== 'admin') return res.status(403).json({ error: 'Admin access only.' });
  req.admin = t;
  next();
};
