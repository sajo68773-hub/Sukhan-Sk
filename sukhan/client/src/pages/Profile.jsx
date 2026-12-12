import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, Msg } from '../components/ui.jsx';

export function Profile() {
  const { user, setUser, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ fullName: user.fullName, age: user.age, education: user.education || '', department: user.department || '', semester: user.semester || '' });
  const [ok, setOk] = useState(''); const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setOk(''); setErr('');
    try { const d = await api('/api/auth/me', { method: 'PUT', body: f }); setUser(d.user); setOk('Profile saved.'); } catch (x) { setErr(x.message); }
  };
  const remove = async () => {
    if (!window.confirm('Delete your account and all your likes and comments? This cannot be undone.')) return;
    await api('/api/auth/me', { method: 'DELETE' }); logout(); nav('/login');
  };
  return (
    <div className="authcard wide">
      <h1>Your profile</h1>
      <p className="muted">{user.email} · Joined {new Date(user.createdAt).toLocaleDateString()} · {user.verified ? 'Email verified' : 'Email not verified yet'}</p>
      <form onSubmit={save}>
        <div className="grid2">
          <Field label="Full name" value={f.fullName} onChange={set('fullName')} required />
          <Field label="Age" type="number" min="5" max="120" value={f.age} onChange={set('age')} required />
        </div>
        <div className="grid3">
          <Field label="Education" value={f.education} onChange={set('education')} />
          <Field label="Department" value={f.department} onChange={set('department')} />
          <Field label="Semester" value={f.semester} onChange={set('semester')} />
        </div>
        <Msg error={err} ok={ok} />
        <button className="btn">Save changes</button>
      </form>
      <hr />
      <h2>Delete account</h2>
      <p className="muted">This permanently removes your profile, likes, comments and activity.</p>
      <button className="btn danger" onClick={remove}>Delete my account</button>
    </div>
  );
}

export function Privacy() {
  return (
    <article className="prose">
      <h1>Privacy policy</h1>
      <p>Sukhan is a poetry community. This page explains what we collect and why.</p>
      <h2>What we collect</h2>
      <p>When you sign up: email, full name, age and, if you choose, education, department and semester. While you use the site: which pages you visit and when, which poetry you like, and the comments you write.</p>
      <h2>Who can see it</h2>
      <p>The site admin can see your profile details and activity in order to manage the community and understand how the site is used. Other users only see your name next to your comments. Your password is stored as a one-way hash, so nobody, including the admin, can read it.</p>
      <h2>Visitors who are not logged in</h2>
      <p>Visits by people who are not logged in are counted only as page views. They are not linked to any personal information.</p>
      <h2>Your choices</h2>
      <p>You can edit your details from your profile at any time. You can delete your account there too, which removes your profile, likes, comments and activity records.</p>
    </article>
  );
}
