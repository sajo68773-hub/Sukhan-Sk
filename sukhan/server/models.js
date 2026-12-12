import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (m) => ({ type: Schema.Types.ObjectId, ref: m });

export const User = model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  fullName: { type: String, required: true, trim: true, maxlength: 80 },
  age: { type: Number, required: true, min: 5, max: 120 },
  education: { type: String, trim: true, maxlength: 80 },
  department: { type: String, trim: true, maxlength: 80 },
  semester: { type: String, trim: true, maxlength: 20 },
  verified: { type: Boolean, default: false },
  verifyToken: String,
  resetToken: String,
  resetExpires: Date,
  active: { type: Boolean, default: true },
  lastActive: Date,
}, { timestamps: true }));

export const Admin = model('Admin', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true }));

export const Poet = model('Poet', new Schema({
  name: { type: String, required: true, trim: true },
  nameUrdu: String,
  bio: String,
  image: String,
  order: { type: Number, default: 0 },
}, { timestamps: true }));

export const Poetry = model('Poetry', new Schema({
  poet: { ...ref('Poet'), required: true, index: true },
  // pending = an empty slot the admin still has to fill with authorized text. Hidden from visitors.
  text: { type: String, maxlength: 2000, default: '', required: function () { return !this.pending; } },
  pending: { type: Boolean, default: false, index: true },
  image: String,
  likeCount: { type: Number, default: 0 },
}, { timestamps: true }));

const likeSchema = new Schema({ user: { ...ref('User'), required: true }, poetry: { ...ref('Poetry'), required: true } }, { timestamps: true });
likeSchema.index({ user: 1, poetry: 1 }, { unique: true }); // one like per user per poetry
export const Like = model('Like', likeSchema);

export const Comment = model('Comment', new Schema({
  user: { ...ref('User'), required: true },
  poetry: { ...ref('Poetry'), required: true, index: true },
  text: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true }));

// user = null means an anonymous visit: only the page path is stored, nothing personal.
export const Visit = model('Visit', new Schema({
  user: { ...ref('User'), default: null, index: true },
  path: { type: String, maxlength: 200 },
}, { timestamps: true }));

// Simple key/value site settings (featured couplet, data version, ...)
export const Setting = model('Setting', new Schema({
  key: { type: String, required: true, unique: true },
  value: Schema.Types.Mixed,
}, { timestamps: true }));
