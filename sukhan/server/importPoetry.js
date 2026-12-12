import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Poet, Poetry, Setting } from './models.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'poetry.txt');

// Heading used in data/poetry.txt (without the takhallus mark) -> poet in the database.
// This is what keeps every couplet under the right poet: the section heading decides the poet, nothing else.
const POET_BY_HEADING = {
  'نجمی': { name: 'Umair Najmi' },
  'ہمی': { name: 'Huma Nashi Babra', nameUrdu: 'ہمی' },
  'حمزہ': { name: 'Hamza Hasam' },
  'عبداللہ': { name: 'Abdullah Zareem', nameUrdu: 'عبداللہ' },
  'ارسلان عباس': { name: 'Arsalan Abbas', nameUrdu: 'ارسلان عباس' },
  'علی زریون': { name: 'Ali Zaryoun' },
  'الما ہاشمی': { name: 'Elma Hashmi', nameUrdu: 'الما ہاشمی' },
  'تہذیب حافی': { name: 'Tehzeeb Hafi' },
};

const normHeading = (s) => s.replace(/[\u0610-\u061A\u064B-\u065F\u0670]/g, '').replace(/\s+/g, ' ').trim();

// Parses data/poetry.txt into [{ heading, items: [text, ...] }]
export function parsePoetryFile(raw) {
  const sections = [];
  let cur = null, item = null;
  const flush = () => {
    if (cur && item) { const t = item.join('\n').replace(/\n{3,}/g, '\n\n').trim(); if (t) cur.items.push(t); }
    item = null;
  };
  for (const line0 of raw.replace(/\r/g, '').split('\n')) {
    const line = line0.trimEnd();
    if (line.trim().startsWith('#')) continue;
    const head = line.match(/^\s*شاعر[ہ]?\s*:\s*(.+)$/);
    if (head) { flush(); cur = { heading: normHeading(head[1]), items: [] }; sections.push(cur); continue; }
    if (line.trim() === '---') { flush(); cur = null; continue; }
    if (!cur) continue;
    const num = line.match(/^\s*\d+\s*۔\s*(.*)$/);
    if (num) { flush(); item = []; if (num[1].trim()) item.push(num[1].trim()); continue; }
    if (item) item.push(line.trim());
  }
  flush();
  return sections;
}

// Adds the couplets from data/poetry.txt to the matching poets. Never deletes real poetry, likes or comments.
// - skips text that a poet already has (safe to run again)
// - removes only that poet's empty placeholder slots (they are replaced by the real poetry)
// - runs on server start whenever the file has changed since the last import
export async function importPoetryIfChanged() {
  if (!fs.existsSync(FILE)) return;
  const raw = fs.readFileSync(FILE, 'utf8');
  const hash = crypto.createHash('sha1').update(raw).digest('hex');
  if ((await Setting.findOne({ key: 'poetryFileHash' }))?.value === hash) return;

  const sections = parsePoetryFile(raw);
  const base = Date.now();
  let added = 0, skipped = 0;
  const POET_COUNT = sections.length || 1;
  const longest = Math.max(0, ...sections.map((s) => s.items.length));

  for (const [p, sec] of sections.entries()) {
    const info = POET_BY_HEADING[sec.heading];
    if (!info) { console.warn(`Poetry import: no poet matches the heading "${sec.heading}". Section skipped.`); continue; }
    let poet = await Poet.findOne({ name: new RegExp(`^${info.name}$`, 'i') });
    if (!poet) poet = await Poet.create({ name: info.name, nameUrdu: info.nameUrdu || '', bio: '', order: 100 + p });
    else if (!poet.nameUrdu && info.nameUrdu) { poet.nameUrdu = info.nameUrdu; await poet.save(); }

    const have = new Set((await Poetry.find({ poet: poet._id, pending: { $ne: true } }).select('text')).map((x) => x.text.trim()));
    const fresh = [];
    for (const [i, text] of sec.items.entries()) {
      if (have.has(text)) { skipped++; continue; }
      have.add(text);
      // Pages list newest first, so older timestamps for later items keeps the file order (1, 2, 3 ...).
      // Poets are interleaved so the combined "all poetry" list is mixed, not one poet after another.
      fresh.push({ poet: poet._id, text, pending: false, createdAt: new Date(base - (i * POET_COUNT + p) * 1000), updatedAt: new Date(base) });
    }
    if (fresh.length) {
      await Poetry.deleteMany({ poet: poet._id, pending: true });
      await Poetry.insertMany(fresh);
      added += fresh.length;
    }
  }
  await Setting.findOneAndUpdate({ key: 'poetryFileHash' }, { value: hash }, { upsert: true });
  console.log(`Poetry import: added ${added} poems, ${skipped} already present (max ${longest} per poet).`);
}
