import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { Poet, Poetry, Like, Comment, Visit, User, Setting } from '../models.js';
import { DEFAULT_FEATURED } from '../seed.js';
import { optionalAuth, requireAuth, wrap, esc, clean } from '../middleware.js';

const r = Router();
const okId = (id) => mongoose.isValidObjectId(id);

const LIVE = { pending: { $ne: true } }; // empty admin slots are never shown to visitors

// ?q= searches poets by English or Urdu name
r.get('/poets', wrap(async (req, res) => {
  const q = clean(String(req.query.q || ''), 60);
  const f = q ? { $or: [{ name: new RegExp(esc(q), 'i') }, { nameUrdu: new RegExp(esc(q), 'i') }] } : {};
  const poets = await Poet.find(f).sort({ order: 1, createdAt: 1 });
  const counts = await Poetry.aggregate([{ $match: LIVE }, { $group: { _id: '$poet', n: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(poets.map((p) => ({ ...p.toObject(), poetryCount: byId.get(String(p._id)) || 0 })));
}));

r.get('/featured', wrap(async (req, res) => {
  const s = await Setting.findOne({ key: 'featured' });
  const v = { ...DEFAULT_FEATURED, ...(s?.value || {}) };
  res.json(v.visible && v.text ? { text: v.text, attribution: v.attribution || '' } : null);
}));
r.get('/poets/:id', wrap(async (req, res) => {
  const p = okId(req.params.id) && (await Poet.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Poet not found.' });
  res.json(p);
}));

async function withLiked(list, user) {
  const ids = list.map((p) => p._id);
  const liked = user ? new Set((await Like.find({ user: user._id, poetry: { $in: ids } })).map((l) => String(l.poetry))) : new Set();
  return list.map((p) => ({ ...p.toObject(), likedByMe: liked.has(String(p._id)) }));
}
const POET_FIELDS = 'name nameUrdu image';

r.get('/poetry/liked', requireAuth, wrap(async (req, res) => {
  const likes = await Like.find({ user: req.user._id }).sort({ createdAt: -1 });
  const items = await Poetry.find({ _id: { $in: likes.map((l) => l.poetry) }, ...LIVE }).populate('poet', POET_FIELDS);
  res.json(await withLiked(items, req.user));
}));

r.get('/poetry', optionalAuth, wrap(async (req, res) => {
  const f = { ...LIVE };
  if (req.query.poet && okId(req.query.poet)) f.poet = req.query.poet;
  const q = clean(String(req.query.q || ''), 60);
  if (q) {
    const rx = new RegExp(esc(q), 'i');
    const poets = await Poet.find({ $or: [{ name: rx }, { nameUrdu: rx }] }).select('_id');
    f.$or = [{ text: rx }, { poet: { $in: poets.map((p) => p._id) } }];
  }
  const sort = req.query.sort === 'popular' ? { likeCount: -1, createdAt: -1 } : { createdAt: -1 };
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const items = await Poetry.find(f).sort(sort).limit(limit).populate('poet', POET_FIELDS);
  res.json(await withLiked(items, req.user));
}));

r.post('/poetry/:id/like', requireAuth, wrap(async (req, res) => {
  const id = req.params.id;
  if (!okId(id) || !(await Poetry.exists({ _id: id, ...LIVE }))) return res.status(404).json({ error: 'Poetry not found.' });
  const removed = await Like.findOneAndDelete({ user: req.user._id, poetry: id });
  let p;
  if (removed) {
    p = await Poetry.findOneAndUpdate({ _id: id, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } }, { new: true }) || await Poetry.findById(id);
    return res.json({ liked: false, likeCount: p.likeCount });
  }
  try { await Like.create({ user: req.user._id, poetry: id }); p = await Poetry.findByIdAndUpdate(id, { $inc: { likeCount: 1 } }, { new: true }); }
  catch (e) { if (e.code !== 11000) throw e; p = await Poetry.findById(id); }
  res.json({ liked: true, likeCount: p.likeCount });
}));

r.get('/poetry/:id/comments', optionalAuth, wrap(async (req, res) => {
  if (!okId(req.params.id)) return res.json([]);
  const list = await Comment.find({ poetry: req.params.id }).sort({ createdAt: -1 }).populate('user', 'fullName');
  res.json(list.map((c) => ({ _id: c._id, text: c.text, createdAt: c.createdAt, name: c.user?.fullName || 'Deleted user',
    mine: !!req.user && String(c.user?._id) === String(req.user._id) })));
}));

r.post('/poetry/:id/comments', requireAuth, wrap(async (req, res) => {
  const text = clean(req.body?.text, 500);
  if (!text) return res.status(400).json({ error: 'Write a comment first.' });
  if (!okId(req.params.id) || !(await Poetry.exists({ _id: req.params.id, ...LIVE }))) return res.status(404).json({ error: 'Poetry not found.' });
  const c = await Comment.create({ user: req.user._id, poetry: req.params.id, text });
  res.status(201).json({ _id: c._id, text: c.text, createdAt: c.createdAt, name: req.user.fullName, mine: true });
}));

r.delete('/comments/:id', requireAuth, wrap(async (req, res) => {
  const c = okId(req.params.id) && (await Comment.findOneAndDelete({ _id: req.params.id, user: req.user._id }));
  if (!c) return res.status(404).json({ error: 'Comment not found.' });
  res.json({ ok: true });
}));

// Visit tracking: anonymous visits store only the page path.
r.post('/track', rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false }), optionalAuth, wrap(async (req, res) => {
  const path = clean(req.body?.path, 200) || '/';
  await Visit.create({ user: req.user?._id || null, path });
  if (req.user) await User.updateOne({ _id: req.user._id }, { lastActive: new Date() });
  res.json({ ok: true });
}));

export default r;
