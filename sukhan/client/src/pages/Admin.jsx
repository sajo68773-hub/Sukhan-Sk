import { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { api, fmt } from '../api.js';
import { Field, Msg, PoetPhoto } from '../components/ui.jsx';
import Generator from './Generator.jsx';

function useFetch(path) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const load = () => api(path).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { setData(null); load(); }, [path]);
  return [data, load, err];
}
const snip = (t) => <span className="urdu-inline" dir="rtl">{(t || '').split('\n')[0]}</span>;

function Table({ cols, rows, empty = 'Nothing here yet.' }) {
  if (!rows) return <p className="muted">Loading…</p>;
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="tablewrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r._id || i}>{cols.map((c) => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function AdminLogin() {
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const nav = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { const d = await api('/api/admin/login', { method: 'POST', body: f }); localStorage.setItem('sukhan_admin', d.token); nav('/admin'); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="authcard" style={{ marginTop: '12vh' }}>
      <h1>Admin sign in</h1>
      <form onSubmit={submit}>
        <Field label="Admin email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <Field label="Password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
        <Msg error={err} />
        <button className="btn full">Sign in</button>
      </form>
    </div>
  );
}

function Overview() {
  const [s, , err] = useFetch('/api/admin/stats');
  if (err) return <Msg error={err} />;
  if (!s) return <p className="muted">Loading…</p>;
  const cards = [['Registered users', s.users], ['Total website visits', s.visits], ['Poets', s.poets], ['Published poetry', s.poetry], ['Empty poetry slots', s.emptySlots ?? 0], ['Likes', s.likes], ['Comments', s.comments]];
  return (
    <>
      <div className="stats">{cards.map(([l, v]) => <div className="stat" key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <p className="muted">Visits split: {s.registeredVisits} by logged-in users, {s.anonymousVisits} anonymous (page views only, no personal data).</p>
      <div className="grid2">
        <div><h3>Most visited pages</h3><Table rows={s.topPages} cols={[['Page', (r) => r._id], ['Visits', (r) => r.count]]} /></div>
        <div><h3>Most liked poetry</h3><Table rows={s.topPoetry} cols={[['Poetry', (r) => snip(r.text)], ['Poet', (r) => r.poet?.name], ['Likes', (r) => r.likeCount]]} /></div>
      </div>
    </>
  );
}

function Users() {
  const [q, setQ] = useState(''); const [applied, setApplied] = useState('');
  const [users, reload] = useFetch(`/api/admin/users?q=${encodeURIComponent(applied)}`);
  const [detail, setDetail] = useState(null);
  const open = async (id) => setDetail(await api(`/api/admin/users/${id}`));
  const toggle = async (u) => { await api(`/api/admin/users/${u._id}`, { method: 'PATCH', body: { active: !u.active } }); setDetail(await api(`/api/admin/users/${u._id}`)); reload(); };
  return (
    <>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setApplied(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email, department or education" aria-label="Search users" />
        <button className="btn">Search</button>
      </form>
      <Table rows={users} empty="No users found." cols={[
        ['Name', (u) => <button className="link" onClick={() => open(u._id)}>{u.fullName}</button>], ['Email', (u) => u.email], ['Age', (u) => u.age],
        ['Education', (u) => u.education || '—'], ['Department', (u) => u.department || '—'], ['Semester', (u) => u.semester || '—'],
        ['Registered', (u) => fmt(u.createdAt)], ['Last active', (u) => fmt(u.lastActive)], ['Status', (u) => (u.active ? 'Active' : 'Deactivated')]]} />
      {detail && (
        <section className="panel">
          <div className="row between"><h2>{detail.user.fullName}</h2><button className="link" onClick={() => setDetail(null)}>Close</button></div>
          <p>{detail.user.email} · Age {detail.user.age} · {detail.user.education || 'no education listed'} · {detail.user.department || 'no department'} · Semester {detail.user.semester || '—'}</p>
          <p className="muted">Registered {fmt(detail.user.createdAt)} · Last active {fmt(detail.user.lastActive)} · {detail.visitCount} total visits · Email {detail.user.verified ? 'verified' : 'not verified'}</p>
          <button className={`btn ${detail.user.active ? 'danger' : ''}`} onClick={() => toggle(detail.user)}>{detail.user.active ? 'Deactivate account' : 'Reactivate account'}</button>
          <div className="grid3">
            <div><h3>Recent pages</h3><Table rows={detail.visits} cols={[['Page', (v) => v.path], ['When', (v) => fmt(v.createdAt)]]} /></div>
            <div><h3>Liked</h3><Table rows={detail.likes} cols={[['Poetry', (l) => snip(l.poetry?.text)], ['Poet', (l) => l.poetry?.poet?.name]]} /></div>
            <div><h3>Comments</h3><Table rows={detail.comments} cols={[['Comment', (c) => c.text], ['When', (c) => fmt(c.createdAt)]]} /></div>
          </div>
        </section>
      )}
    </>
  );
}

const Activity = () => { const [v] = useFetch('/api/admin/visits'); return <Table rows={v} cols={[['Visitor', (r) => r.name ? `${r.name} (${r.email})` : 'Anonymous'], ['Page', (r) => r.path], ['Date & time', (r) => fmt(r.createdAt)]]} />; };
const Likes = () => { const [l] = useFetch('/api/admin/likes'); return <Table rows={l} cols={[['User', (r) => r.user ? `${r.user.fullName} (${r.user.email})` : 'Deleted user'], ['Poetry', (r) => snip(r.poetry?.text)], ['Poet', (r) => r.poetry?.poet?.name], ['When', (r) => fmt(r.createdAt)]]} />; };

function Comments() {
  const [c, load] = useFetch('/api/admin/comments');
  const del = async (id) => { if (window.confirm('Delete this comment?')) { await api(`/api/admin/comments/${id}`, { method: 'DELETE' }); load(); } };
  return <Table rows={c} cols={[['User', (r) => r.user ? `${r.user.fullName} (${r.user.email})` : 'Deleted user'], ['Poetry', (r) => snip(r.poetry?.text)], ['Comment', (r) => r.text], ['When', (r) => fmt(r.createdAt)], ['', (r) => <button className="link" onClick={() => del(r._id)}>Delete</button>]]} />;
}

function Poets() {
  const [poets, load] = useFetch('/api/poets');
  const blank = { name: '', nameUrdu: '', bio: '', order: '' };
  const [f, setF] = useState(blank); const [editing, setEditing] = useState(null); const [file, setFile] = useState(null);
  const [current, setCurrent] = useState(''); const [removeImage, setRemoveImage] = useState(false);
  const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [formKey, setFormKey] = useState(0);
  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);
  const preview = fileUrl || (removeImage ? '' : current);
  const reset = () => { setF(blank); setEditing(null); setFile(null); setCurrent(''); setRemoveImage(false); setFormKey((k) => k + 1); };
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    if (file && file.size > 3 * 1024 * 1024) return setErr('Image must be under 3 MB.');
    const form = new FormData(); Object.entries(f).forEach(([k, v]) => form.append(k, v));
    if (file) form.append('image', file); else if (removeImage) form.append('removeImage', 'true');
    try {
      await api(editing ? `/api/admin/poets/${editing}` : '/api/admin/poets', { method: editing ? 'PUT' : 'POST', form });
      setOk(editing ? 'Poet updated.' : 'Poet added.'); reset(); load();
    } catch (x) { setErr(x.message); }
  };
  const edit = (p) => { setEditing(p._id); setF({ name: p.name, nameUrdu: p.nameUrdu || '', bio: p.bio || '', order: p.order ?? '' }); setCurrent(p.image || ''); setFile(null); setRemoveImage(false); setFormKey((k) => k + 1); setOk(''); setErr(''); window.scrollTo(0, 0); };
  const del = async (p) => { if (window.confirm(`Delete ${p.name} and all their poetry, likes and comments?`)) { await api(`/api/admin/poets/${p._id}`, { method: 'DELETE' }); if (editing === p._id) reset(); load(); } };
  return (
    <>
      <form className="panel" onSubmit={submit} key={formKey}>
        <h3>{editing ? `Edit poet: ${f.name}` : 'Add a poet'}</h3>
        <div className="poetform">
          <div className="poetform-pic">
            <PoetPhoto poet={{ name: f.name || '?', image: preview }} />
            {editing && current && !file && <label className="check"><input type="checkbox" checked={removeImage} onChange={(e) => setRemoveImage(e.target.checked)} /> Remove picture</label>}
          </div>
          <div>
            <div className="grid2">
              <Field label="Name (English)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
              <Field label="Name (Urdu)" value={f.nameUrdu} onChange={(e) => setF({ ...f, nameUrdu: e.target.value })} dir="rtl" className="urdu-input" />
            </div>
            <label className="field"><span>Biography</span><textarea rows="4" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={1500} /></label>
            <div className="grid2">
              <label className="field"><span>Picture (PNG, JPG or WebP, up to 3 MB; shown cropped to a 4:5 portrait)</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { setFile(e.target.files[0] || null); setRemoveImage(false); }} /></label>
              <Field label="Display order on homepage" type="number" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} hint="Lower numbers come first." />
            </div>
          </div>
        </div>
        <Msg error={err} ok={ok} />
        <div className="row">
          <button className="btn">{editing ? 'Save poet' : 'Add poet'}</button>
          {editing && <button type="button" className="btn ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>
      <Table rows={poets} cols={[['Picture', (p) => <PoetPhoto poet={p} className="thumb" />], ['Name', (p) => p.name], ['Urdu', (p) => p.nameUrdu ? <span className="urdu-inline" dir="rtl">{p.nameUrdu}</span> : <span className="muted">not set</span>],
        ['Published poetry', (p) => p.poetryCount ?? 0], ['Order', (p) => p.order ?? '—'],
        ['', (p) => <><button className="link" onClick={() => edit(p)}>Edit</button> · <button className="link" onClick={() => del(p)}>Delete</button></>]]} />
    </>
  );
}

function PoetryEditor({ item, poets, onDone }) {
  const [text, setText] = useState(item?.text || ''); const [poet, setPoet] = useState(item?.poet?._id || item?.poet || poets[0]?._id || '');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (item?._id) await api(`/api/admin/poetry/${item._id}`, { method: 'PUT', body: { text, poet } });
      else await api('/api/admin/poetry', { method: 'POST', body: { text, poet } });
      onDone(true);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form className="panel" onSubmit={save}>
      <h3>{item?._id ? (item.pending ? 'Fill empty slot' : 'Edit poetry') : 'Add poetry'}</h3>
      <label className="field"><span>Poet</span>
        <select value={poet} onChange={(e) => setPoet(e.target.value)} required>{poets.map((p) => <option key={p._id} value={p._id}>{p.name}{p.nameUrdu ? ` — ${p.nameUrdu}` : ''}</option>)}</select></label>
      <label className="field"><span>Couplet (one misra per line). Only add text you have the right to publish.</span>
        <textarea rows="4" dir="rtl" lang="ur" className="urdu-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="پہلا مصرع&#10;دوسرا مصرع" /></label>
      {item?._id && !text.trim() && <p className="muted small">Saving with empty text keeps this as a hidden empty slot.</p>}
      <Msg error={err} />
      <div className="row">
        <button className="btn" disabled={busy || (!item?._id && !text.trim())}>Save</button>
        <button type="button" className="btn ghost" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </form>
  );
}

function PoetryList() {
  const [poets] = useFetch('/api/poets');
  const [poet, setPoet] = useState(''); const [status, setStatus] = useState('');
  const [list, load] = useFetch(`/api/admin/poetry?poet=${poet}&status=${status}`);
  const [editing, setEditing] = useState(null); const [ok, setOk] = useState('');
  const del = async (p) => { if (window.confirm(p.pending ? 'Delete this empty slot?' : 'Delete this poetry with its likes and comments?')) { await api(`/api/admin/poetry/${p._id}`, { method: 'DELETE' }); load(); } };
  const addSlot = async () => { if (!poet) return; await api('/api/admin/poetry/slot', { method: 'POST', body: { poet } }); load(); };
  const done = (saved) => { setEditing(null); if (saved) { setOk('Saved.'); load(); } };
  if (!poets) return <p className="muted">Loading…</p>;
  return (
    <>
      {editing ? <PoetryEditor key={editing._id || 'new'} item={editing._id ? editing : null} poets={poets} onDone={done} /> : (
        <div className="row">
          <button className="btn" onClick={() => { setOk(''); setEditing({ poet: poet || poets[0]?._id }); }} disabled={!poets.length}>Add poetry</button>
          {poet && <button className="btn ghost" onClick={addSlot}>Add empty slot for this poet</button>}
        </div>
      )}
      <Msg ok={ok} />
      <div className="row filters">
        <label className="field"><span>Poet</span><select value={poet} onChange={(e) => setPoet(e.target.value)}><option value="">All poets</option>{poets.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
        <label className="field"><span>Show</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Everything</option><option value="empty">Empty slots</option><option value="live">Published</option></select></label>
      </div>
      <Table rows={list} empty="Nothing here. Use Add poetry or the Card generator." cols={[
        ['Poetry', (p) => p.pending ? <span className="slot">Empty slot</span> : snip(p.text)], ['Poet', (p) => p.poet?.name],
        ['Likes', (p) => p.pending ? '—' : p.likeCount], ['Added', (p) => fmt(p.createdAt)],
        ['Card', (p) => (p.image ? <a href={p.image} download>Download</a> : '—')],
        ['', (p) => <><button className="link" onClick={() => { setOk(''); setEditing(p); window.scrollTo(0, 0); }}>{p.pending ? 'Fill' : 'Edit'}</button> · <button className="link" onClick={() => del(p)}>Delete</button></>]]} />
    </>
  );
}

function Featured() {
  const [f, setF] = useState(null); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  useEffect(() => { api('/api/admin/featured').then(setF).catch((e) => setErr(e.message)); }, []);
  const save = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    try { setF(await api('/api/admin/featured', { method: 'PUT', body: f })); setOk('Homepage couplet saved.'); } catch (x) { setErr(x.message); }
  };
  if (!f) return err ? <Msg error={err} /> : <p className="muted">Loading…</p>;
  return (
    <div className="gen">
      <form className="panel" onSubmit={save}>
        <h3>Featured homepage couplet</h3>
        <label className="field"><span>Couplet (one misra per line)</span>
          <textarea rows="4" dir="rtl" lang="ur" className="urdu-input" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} maxLength={600} /></label>
        <Field label="Attribution (optional, e.g. the poet’s name)" value={f.attribution} onChange={(e) => setF({ ...f, attribution: e.target.value })} maxLength={100} />
        <label className="check"><input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} /> Show on the homepage</label>
        <Msg error={err} ok={ok} />
        <button className="btn">Save</button>
      </form>
      <div>
        <section className="featured" aria-label="Preview">
          <blockquote className="urdu" lang="ur" dir="rtl">{(f.text || ' ').split('\n').map((l, i) => <span key={i}>{l}</span>)}</blockquote>
          {f.attribution && <p className="featured-by">— {f.attribution}</p>}
        </section>
        <p className="muted small">Preview{f.visible ? '' : ' (currently hidden)'}.</p>
      </div>
    </div>
  );
}

const TABS = [['Overview', Overview], ['Users', Users], ['Activity', Activity], ['Likes', Likes], ['Comments', Comments], ['Poets', Poets], ['Poetry', PoetryList], ['Featured couplet', Featured], ['Card generator', Generator]];

function Dashboard() {
  const nav = useNavigate();
  const [tab, setTab] = useState(0);
  if (!localStorage.getItem('sukhan_admin')) return <Navigate to="/admin/login" replace />;
  const Active = TABS[tab][1];
  return (
    <div className="admin">
      <header className="top"><span className="brand"><span className="urdu">سخن</span> Admin</span>
        <button className="link" onClick={() => { localStorage.removeItem('sukhan_admin'); nav('/admin/login'); }}>Sign out</button></header>
      <div className="wrap">
        <div className="tabs" role="tablist">{TABS.map(([name], i) => <button key={name} role="tab" aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{name}</button>)}</div>
        <Active />
      </div>
    </div>
  );
}

export default function Admin() {
  return <Routes><Route path="login" element={<AdminLogin />} /><Route path="*" element={<Dashboard />} /></Routes>;
}
