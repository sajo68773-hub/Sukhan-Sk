import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Poet, Poetry, Like, Comment, Setting } from './models.js';
import { importPoetryIfChanged } from './importPoetry.js';

const uploads = path.join(path.dirname(fileURLToPath(import.meta.url)), 'uploads');

// Bump this number to re-run the one-time data reset below on an existing database.
const DATA_VERSION = 2;
const SLOTS_PER_POET = 10;

// Urdu names: only spellings that could be verified are filled in. The rest are left empty
// for the admin to fill (Admin > Poets > Edit) instead of guessing.
const POETS = [
  ['Umair Najmi', 'عمیر نجمی', 'Contemporary Pakistani Urdu poet, known for his ghazals and widely read and recited by a younger generation of poetry lovers.'],
  ['Ali Zaryoun', 'علی زریون', 'Contemporary Pakistani Urdu poet whose ghazals and nazms are popular at mushairas and on social media.'],
  ['Tehzeeb Hafi', 'تہذیب حافی', 'Contemporary Pakistani Urdu poet whose ghazals and nazms reached a very large audience through mushaira recordings.'],
  ['Hamza Hasam', 'حمزہ حسام', 'Young Urdu poet (born 2001, as listed on Rekhta). Full biography to be added by the admin.'],
  ['Abdullah Zareem', '', 'Contemporary Urdu poet. Biography to be added by the admin.'],
  ['Elma Hashmi', '', 'Young Urdu poet (born 2003, as listed on Rekhta). Full biography to be added by the admin.'],
  ['Arsalan Abbas', '', 'Contemporary Urdu poet. Biography to be added by the admin.'],
  ['Huma Nashi Babra', '', 'Contemporary Urdu poet. Biography to be added by the admin.'],
];

export const DEFAULT_FEATURED = {
  text: 'وہ اس قدر حسین ہیں کہ اُن سے محبت نہ کرنا\nاُن کی توہین ٹھہرے',
  attribution: '',
  visible: true,
};

export function removeUpload(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  fs.promises.unlink(path.join(uploads, path.basename(url))).catch(() => {});
}

async function wipeAllPoets() {
  const poets = await Poet.find();
  const poetry = await Poetry.find().select('_id image');
  const ids = poetry.map((p) => p._id);
  await Promise.all([Like.deleteMany({ poetry: { $in: ids } }), Comment.deleteMany({ poetry: { $in: ids } })]);
  await Poetry.deleteMany({});
  await Poet.deleteMany({});
  poets.forEach((p) => removeUpload(p.image)); // old poet pictures
  poetry.forEach((p) => removeUpload(p.image)); // old poetry card images
  return poets.length;
}

async function createPoets() {
  for (const [i, [name, nameUrdu, bio]] of POETS.entries()) {
    const poet = await Poet.create({ name, nameUrdu, bio, order: i + 1 });
    // 10 empty slots per poet: the admin fills them with authorized text (Admin > Poetry).
    await Poetry.insertMany(Array.from({ length: SLOTS_PER_POET }, () => ({ poet: poet._id, text: '', pending: true })));
  }
}

export async function seedIfEmpty() {
  const version = (await Setting.findOne({ key: 'dataVersion' }))?.value || 1;
  const empty = !(await Poet.countDocuments());
  if (version < DATA_VERSION || empty) {
    const removed = await wipeAllPoets();
    await createPoets();
    await Setting.findOneAndUpdate({ key: 'featured' }, { value: DEFAULT_FEATURED }, { upsert: true });
    await Setting.findOneAndUpdate({ key: 'dataVersion' }, { value: DATA_VERSION }, { upsert: true });
    console.log(`Poet data reset: removed ${removed} old poets, added ${POETS.length} poets with ${SLOTS_PER_POET} empty poetry slots each.`);
  }
  if (!(await Setting.exists({ key: 'featured' }))) await Setting.create({ key: 'featured', value: DEFAULT_FEATURED });
  await importPoetryIfChanged(); // adds the couplets from server/data/poetry.txt (only when that file changed)
}
