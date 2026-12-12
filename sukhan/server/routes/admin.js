import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { Admin, User, Poet, Poetry, Like, Comment, Visit, Setting } from '../models.js';
import { DEFAULT_FEATURED, removeUpload } from '../seed.js';
import { sign, requireAdmin, wrap, esc, clean } from '../middleware.js';

const r = Router();
const uploads = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
fs.mkdirSync(uploads, { recursive: true });
const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({ destination: uploads, filename: (req, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + EXT[f.mimetype]) }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(null, !!EXT[f.mimetype]),
});
const okId = (id) => mongoose.isValidObjectId(id);

r.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }), wrap(async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase(), pw = req.body?.password;
  const a = await Admin.findOne({ email });
  if (!a || typeof pw !== 'string' || !(await bcrypt.compare(pw, a.passwordHash))) return res.status(401).json({ error: 'Incorrect admin email or password.' });
  res.json({ token: sign({ id: a._id, role: 'admin' }) });
}));

r.use(requireAdmin);

r.get('/stats', wrap(async (req, res) => {
  const [users, visits, registeredVisits, poets, poetry, likes, comments, topPages, topPoetry] = await Promise.all([
    User.countDocuments(), Visit.countDocuments(), Visit.countDocuments({ user: { $ne: null } }),
    Poet.countDocuments(), Poetry.countDocuments({ pending: { $ne: true } }), Like.countDocuments(), Comment.countDocuments(),
    Visit.aggregate([{ $group: { _id: '$path', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    Poetry.find({ pending: { $ne: true } }).sort({ likeCount: -1 }).limit(5).populate('poet', 'name'),
  ]);
  const emptySlots = await Poetry.countDocuments({ pending: true });
  res.json({ emptySlots, users, visits, registeredVisits, anonymousVisits: visits - registeredVisits, poets, poetry, likes, comments, topPages, topPoetry });
}));

const HIDE = '-passwordHash -verifyToken -resetToken -resetExpires';
r.get('/users', wrap(async (req, res) => {
  const q = clean(String(req.query.q || ''), 60), rx = q && new RegExp(esc(q), 'i');
  const f = q ? { $or: [{ fullName: rx }, { email: rx }, { department: rx }, { education: rx }] } : {};
  res.json(await User.find(f).select(HIDE).sort({ createdAt: -1 }).limit(500));
}));
r.get('/users/:id', wrap(async (req, res) => {
  const user = okId(req.params.id) && (await User.findById(req.params.id).select(HIDE));
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const [visitCount, visits, likes, comments] = await Promise.all([
    Visit.countDocuments({ user: user._id }),
    Visit.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
    Like.find({ user: user._id }).sort({ createdAt: -1 }).populate({ path: 'poetry', select: 'text poet', populate: { path: 'poet', select: 'name' } }),
    Comment.find({ user: user._id }).sort({ createdAt: -1 }).populate({ path: 'poetry', select: 'text' }),
  ]);
  res.json({ user, visitCount, visits, likes, comments });
}));
r.patch('/users/:id', wrap(async (req, res) => {
  const u = okId(req.params.id) && (await User.findByIdAndUpdate(req.params.id, { active: !!req.body?.active }, { new: true }).select(HIDE));
  if (!u) return res.status(404).json({ error: 'User not found.' });
  res.json(u);
}));

r.get('/visits', wrap(async (req, res) => {
  const list = await Visit.find().sort({ createdAt: -1 }).limit(300).populate('user', 'fullName email');
  res.json(list.map((v) => ({ _id: v._id, path: v.path, createdAt: v.createdAt, name: v.user?.fullName || null, email: v.user?.email || null })));
}));
r.get('/likes', wrap(async (req, res) => res.json(await Like.find().sort({ createdAt: -1 }).limit(500)
  .populate('user', 'fullName email').populate({ path: 'poetry', select: 'text poet', populate: { path: 'poet', select: 'name' } }))));
r.get('/comments', wrap(async (req, res) => res.json(await Comment.find().sort({ createdAt: -1 }).limit(500)
  .populate('user', 'fullName email').populate('poetry', 'text'))));
r.delete('/comments/:id', wrap(async (req, res) => { if (okId(req.params.id)) await Comment.deleteOne({ _id: req.params.id }); res.json({ ok: true }); }));

// ---- Poets
const poetFields = (b) => {
  const d = { name: clean(b.name, 80), nameUrdu: clean(b.nameUrdu, 80), bio: clean(b.bio, 1500) };
  if (b.order !== undefined && b.order !== '' && Number.isFinite(Number(b.order))) d.order = Number(b.order);
  return d;
};
r.post('/poets', upload.single('image'), wrap(async (req, res) => {
  const d = poetFields(req.body || {});
  if (!d.name) { if (req.file) removeUpload(`/uploads/${req.file.filename}`); return res.status(400).json({ error: 'Poet name is required.' }); }
  if (d.order === undefined) d.order = ((await Poet.findOne().sort({ order: -1 }))?.order || 0) + 1;
  if (req.file) d.image = `/uploads/${req.file.filename}`;
  res.status(201).json(await Poet.create(d));
}));
r.put('/poets/:id', upload.single('image'), wrap(async (req, res) => {
  const d = poetFields(req.body || {});
  const old = okId(req.params.id) && (await Poet.findById(req.params.id));
  if (!old || !d.name) { if (req.file) removeUpload(`/uploads/${req.file.filename}`); return res.status(old ? 400 : 404).json({ error: old ? 'Poet name is required.' : 'Poet not found.' }); }
  if (req.file) d.image = `/uploads/${req.file.filename}`;
  else if (req.body?.removeImage === 'true') d.image = '';
  const p = await Poet.findByIdAndUpdate(req.params.id, d, { new: true });
  if (old.image && old.image !== p.image) removeUpload(old.image); // replaced picture: delete the old file
  res.json(p);
}));
async function removePoetry(filter) {
  const list = await Poetry.find(filter).select('_id image');
  const ids = list.map((p) => p._id);
  await Promise.all([Like.deleteMany({ poetry: { $in: ids } }), Comment.deleteMany({ poetry: { $in: ids } }), Poetry.deleteMany({ _id: { $in: ids } })]);
  list.forEach((p) => removeUpload(p.image));
}
r.delete('/poets/:id', wrap(async (req, res) => {
  const p = okId(req.params.id) && (await Poet.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Poet not found.' });
  await removePoetry({ poet: p._id });
  await Poet.deleteOne({ _id: p._id });
  removeUpload(p.image);
  res.json({ ok: true });
}));

// ---- Poetry (optionally with a generated PNG card sent as a data URL)
function saveCard(image) {
  const m = typeof image === 'string' && image.match(/^data:image\/png;base64,(.+)$/);
  if (!m) return null;
  const name = crypto.randomBytes(12).toString('hex') + '.png';
  fs.writeFileSync(path.join(uploads, name), Buffer.from(m[1], 'base64'));
  return `/uploads/${name}`;
}
const poetOk = async (poet) => okId(poet) && (await Poet.exists({ _id: poet }));

r.post('/poetry', wrap(async (req, res) => {
  const text = clean(req.body?.text, 2000).replace(/\r/g, ''), { poet, image } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Poetry text is required.' });
  if (!(await poetOk(poet))) return res.status(400).json({ error: 'Choose a poet.' });
  const d = { poet, text, pending: false };
  const card = saveCard(image); if (card) d.image = card;
  // Fill the poet's first empty slot if there is one, so slots don't pile up.
  const slot = await Poetry.findOne({ poet, pending: true }).sort({ createdAt: 1 });
  if (slot) { Object.assign(slot, d); await slot.save(); return res.status(201).json(slot); }
  res.status(201).json(await Poetry.create(d));
}));
r.post('/poetry/slot', wrap(async (req, res) => {
  const { poet } = req.body || {};
  if (!(await poetOk(poet))) return res.status(400).json({ error: 'Choose a poet.' });
  res.status(201).json(await Poetry.create({ poet, text: '', pending: true }));
}));
r.get('/poetry', wrap(async (req, res) => {
  const f = {};
  if (okId(req.query.poet)) f.poet = req.query.poet;
  if (req.query.status === 'empty') f.pending = true;
  if (req.query.status === 'live') f.pending = { $ne: true };
  res.json(await Poetry.find(f).sort({ pending: 1, createdAt: -1 }).limit(1000).populate('poet', 'name nameUrdu'));
}));
r.put('/poetry/:id', wrap(async (req, res) => {
  const p = okId(req.params.id) && (await Poetry.findById(req.params.id));
  if (!p) return res.status(404).json({ error: 'Poetry not found.' });
  const { poet } = req.body || {};
  if (poet !== undefined) { if (!(await poetOk(poet))) return res.status(400).json({ error: 'Choose a poet.' }); p.poet = poet; }
  if (req.body?.text !== undefined) { p.text = clean(req.body.text, 2000).replace(/\r/g, ''); p.pending = !p.text; } // clearing the text turns it back into an empty slot
  const card = saveCard(req.body?.image); if (card) { removeUpload(p.image); p.image = card; }
  await p.save();
  res.json(await p.populate('poet', 'name nameUrdu'));
}));
r.delete('/poetry/:id', wrap(async (req, res) => { if (okId(req.params.id)) await removePoetry({ _id: req.params.id }); res.json({ ok: true }); }));

// ---- Featured homepage couplet
r.get('/featured', wrap(async (req, res) => {
  const s = await Setting.findOne({ key: 'featured' });
  res.json({ ...DEFAULT_FEATURED, ...(s?.value || {}) });
}));
r.put('/featured', wrap(async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.replace(/\r/g, '').trim().slice(0, 600) : '';
  const value = { text, attribution: clean(req.body?.attribution, 100), visible: req.body?.visible !== false };
  if (value.visible && !text) return res.status(400).json({ error: 'Write the couplet, or hide the featured section.' });
  await Setting.findOneAndUpdate({ key: 'featured' }, { value }, { upsert: true });
  res.json(value);
}));

export default r;
