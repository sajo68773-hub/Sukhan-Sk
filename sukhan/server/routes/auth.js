import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import rateLimit from 'express-rate-limit';
import { User, Like, Comment, Visit, Poetry } from '../models.js';
import { sign, requireAuth, wrap, clean } from '../middleware.js';

const r = Router();
r.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 80, standardHeaders: true, legacyHeaders: false }));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const clientUrl = () => process.env.CLIENT_URL || 'http://localhost:5173';
const pub = (u) => ({ id: u._id, email: u.email, fullName: u.fullName, age: u.age, education: u.education,
  department: u.department, semester: u.semester, verified: u.verified, createdAt: u.createdAt });

async function mail(to, subject, text) {
  if (!process.env.SMTP_HOST) { console.log(`\n--- EMAIL (SMTP not configured, printed here) ---\nTo: ${to}\nSubject: ${subject}\n${text}\n------------------------------\n`); return; }
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT || 587,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}
const strongEnough = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 100;

r.post('/register', wrap(async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email, 120).toLowerCase(), fullName = clean(b.fullName), age = Number(b.age);
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (fullName.length < 2) return res.status(400).json({ error: 'Enter your full name.' });
  if (!Number.isInteger(age) || age < 5 || age > 120) return res.status(400).json({ error: 'Enter a valid age.' });
  if (!strongEnough(b.password)) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (b.password !== b.confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  if (!b.consent) return res.status(400).json({ error: 'Please accept the privacy notice to continue.' });
  if (await User.findOne({ email })) return res.status(409).json({ error: 'An account with this email already exists.' });

  const token = crypto.randomBytes(24).toString('hex');
  const user = await User.create({ email, passwordHash: await bcrypt.hash(b.password, 12), fullName, age,
    education: clean(b.education), department: clean(b.department), semester: clean(b.semester, 20),
    verifyToken: sha(token), lastActive: new Date() });
  mail(email, 'Verify your Sukhan account', `Welcome to Sukhan!\n\nVerify your email: ${clientUrl()}/verify/${token}`)
    .catch((e) => console.error('Mail failed:', e.message));
  if (process.env.REQUIRE_VERIFICATION === 'true')
    return res.status(201).json({ message: 'Account created. Check your email to verify it, then log in.' });
  res.status(201).json({ token: sign({ id: user._id, role: 'user' }), user: pub(user) });
}));

r.get('/verify/:token', wrap(async (req, res) => {
  const u = await User.findOneAndUpdate({ verifyToken: sha(req.params.token) }, { verified: true, $unset: { verifyToken: 1 } });
  if (!u) return res.status(400).json({ error: 'This verification link is invalid or already used.' });
  res.json({ message: 'Email verified. You can now log in.' });
}));

r.post('/login', wrap(async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase(), pw = req.body?.password;
  const u = await User.findOne({ email });
  const ok = u && typeof pw === 'string' && (await bcrypt.compare(pw, u.passwordHash));
  if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  if (!u.active) return res.status(403).json({ error: 'This account has been deactivated. Contact the site admin.' });
  if (process.env.REQUIRE_VERIFICATION === 'true' && !u.verified)
    return res.status(403).json({ error: 'Verify your email first. Check your inbox for the link.' });
  u.lastActive = new Date(); await u.save();
  res.json({ token: sign({ id: u._id, role: 'user' }), user: pub(u) });
}));

r.post('/forgot', wrap(async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase();
  const u = await User.findOne({ email });
  if (u) {
    const token = crypto.randomBytes(24).toString('hex');
    u.resetToken = sha(token); u.resetExpires = new Date(Date.now() + 3600 * 1000); await u.save();
    mail(email, 'Reset your Sukhan password', `Reset your password (valid for 1 hour): ${clientUrl()}/reset/${token}`).catch(() => {});
  }
  res.json({ message: 'If that email is registered, a reset link has been sent.' });
}));

r.post('/reset/:token', wrap(async (req, res) => {
  const { password, confirmPassword } = req.body || {};
  if (!strongEnough(password)) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  const u = await User.findOne({ resetToken: sha(req.params.token), resetExpires: { $gt: new Date() } });
  if (!u) return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
  u.passwordHash = await bcrypt.hash(password, 12); u.resetToken = undefined; u.resetExpires = undefined; await u.save();
  res.json({ message: 'Password updated. You can now log in.' });
}));

r.get('/me', requireAuth, (req, res) => res.json({ user: pub(req.user) }));

r.put('/me', requireAuth, wrap(async (req, res) => {
  const b = req.body || {}, age = Number(b.age), fullName = clean(b.fullName);
  if (fullName.length < 2) return res.status(400).json({ error: 'Enter your full name.' });
  if (!Number.isInteger(age) || age < 5 || age > 120) return res.status(400).json({ error: 'Enter a valid age.' });
  Object.assign(req.user, { fullName, age, education: clean(b.education), department: clean(b.department), semester: clean(b.semester, 20) });
  await req.user.save();
  res.json({ user: pub(req.user) });
}));

r.delete('/me', requireAuth, wrap(async (req, res) => {
  const likes = await Like.find({ user: req.user._id });
  await Promise.all(likes.map((l) => Poetry.updateOne({ _id: l.poetry, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } })));
  await Promise.all([Like.deleteMany({ user: req.user._id }), Comment.deleteMany({ user: req.user._id }),
    Visit.deleteMany({ user: req.user._id }), User.deleteOne({ _id: req.user._id })]);
  res.json({ message: 'Your account and data have been deleted.' });
}));

export default r;
