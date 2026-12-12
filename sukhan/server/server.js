import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { Admin } from './models.js';
import { seedIfEmpty } from './seed.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('WARNING: JWT_SECRET not set. Using a temporary one (logins reset on restart). Create server/.env from .env.example.');
}
const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(path.join(dir, 'uploads')));
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

const dist = path.join(dir, '..', 'client', 'dist');
if (fs.existsSync(dist)) { // production: serve the built React app from the same server
  app.use(express.static(dist));
  app.get(/^\/(?!api|uploads).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: 'Invalid data submitted.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be under 3 MB.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/sukhan';
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
} catch (e) {
  console.error(`\nCould not connect to MongoDB at ${uri}\n${e.message}\nStart MongoDB locally or set MONGO_URI to a MongoDB Atlas connection string.\n`);
  process.exit(1);
}
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const email = ADMIN_EMAIL.toLowerCase();
  if (!(await Admin.exists({ email }))) { await Admin.create({ email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) }); console.log(`Admin account created: ${email}`); }
} else console.warn('WARNING: ADMIN_EMAIL / ADMIN_PASSWORD not set, so no admin account exists. Set them in server/.env.');
await seedIfEmpty();
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Sukhan API running on http://localhost:${port}`));
