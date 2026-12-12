import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, Msg } from '../components/ui.jsx';

function useForm(init) {
  const [f, setF] = useState(init);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return [f, set];
}

export function Login() {
  const [f, set] = useForm({ email: '', password: '' });
  const [err, setErr] = useState('');
  const { login, user } = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (user) nav('/'); }, [user]);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { const d = await api('/api/auth/login', { method: 'POST', body: f }); login(d.token, d.user); nav('/'); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="authcard">
      <h1>Welcome back</h1>
      <p className="muted">Log in to read, like and comment on Urdu poetry.</p>
      <form onSubmit={submit}>
        <Field label="Email" type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
        <Field label="Password" type="password" value={f.password} onChange={set('password')} required autoComplete="current-password" />
        <Msg error={err} />
        <button className="btn full">Log in</button>
      </form>
      <p className="small"><Link to="/forgot">Forgot password?</Link> · New here? <Link to="/signup">Create an account</Link></p>
    </div>
  );
}

export function Signup() {
  const [f, set] = useForm({ email: '', password: '', confirmPassword: '', fullName: '', age: '', education: '', department: '', semester: '', consent: false });
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const { login } = useAuth(); const nav = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    try {
      const d = await api('/api/auth/register', { method: 'POST', body: f });
      if (d.token) { login(d.token, d.user); nav('/'); } else setOk(d.message);
    } catch (x) { setErr(x.message); }
  };
  return (
    <div className="authcard wide">
      <h1>Join Sukhan</h1>
      <p className="muted">Create an account to explore poets, like couplets and join the conversation.</p>
      <form onSubmit={submit}>
        <div className="grid2">
          <Field label="Full name *" value={f.fullName} onChange={set('fullName')} required maxLength={80} />
          <Field label="Age *" type="number" min="5" max="120" value={f.age} onChange={set('age')} required />
        </div>
        <Field label="Email *" type="email" value={f.email} onChange={set('email')} required autoComplete="email" />
        <div className="grid2">
          <Field label="Password *" type="password" value={f.password} onChange={set('password')} required minLength={8} autoComplete="new-password" hint="At least 8 characters" />
          <Field label="Confirm password *" type="password" value={f.confirmPassword} onChange={set('confirmPassword')} required autoComplete="new-password" />
        </div>
        <div className="grid3">
          <Field label="Education (optional)" value={f.education} onChange={set('education')} />
          <Field label="Department (optional)" value={f.department} onChange={set('department')} />
          <Field label="Semester (optional)" value={f.semester} onChange={set('semester')} />
        </div>
        <label className="check">
          <input type="checkbox" checked={f.consent} onChange={set('consent')} />
          <span>I understand that the site admin can see my name, email, age, education details and activity (visits, likes, comments). My password is never visible to anyone. <Link to="/privacy" target="_blank">Read the privacy policy</Link>.</span>
        </label>
        <Msg error={err} ok={ok} />
        <button className="btn full" disabled={!f.consent}>Create account</button>
      </form>
      <p className="small">Already have an account? <Link to="/login">Log in</Link></p>
    </div>
  );
}

export function Forgot() {
  const [email, setEmail] = useState(''); const [ok, setOk] = useState(''); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); setErr(''); try { setOk((await api('/api/auth/forgot', { method: 'POST', body: { email } })).message); } catch (x) { setErr(x.message); } };
  return (
    <div className="authcard">
      <h1>Reset your password</h1>
      <p className="muted">Enter your email and we will send you a reset link.</p>
      <form onSubmit={submit}>
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Msg error={err} ok={ok} />
        <button className="btn full">Send reset link</button>
      </form>
      <p className="small"><Link to="/login">Back to log in</Link></p>
    </div>
  );
}

export function Reset() {
  const { token } = useParams();
  const [f, set] = useForm({ password: '', confirmPassword: '' });
  const [ok, setOk] = useState(''); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); setErr(''); try { setOk((await api(`/api/auth/reset/${token}`, { method: 'POST', body: f })).message); } catch (x) { setErr(x.message); } };
  return (
    <div className="authcard">
      <h1>Choose a new password</h1>
      <form onSubmit={submit}>
        <Field label="New password" type="password" value={f.password} onChange={set('password')} required minLength={8} />
        <Field label="Confirm new password" type="password" value={f.confirmPassword} onChange={set('confirmPassword')} required />
        <Msg error={err} ok={ok} />
        <button className="btn full">Save new password</button>
      </form>
      <p className="small"><Link to="/login">Go to log in</Link></p>
    </div>
  );
}

export function Verify() {
  const { token } = useParams();
  const [state, setState] = useState({ ok: '', err: '' });
  useEffect(() => { api(`/api/auth/verify/${token}`).then((d) => setState({ ok: d.message, err: '' })).catch((e) => setState({ ok: '', err: e.message })); }, [token]);
  return (
    <div className="authcard">
      <h1>Email verification</h1>
      <Msg error={state.err} ok={state.ok} />
      {!state.ok && !state.err && <p className="muted">Checking your link…</p>}
      <p className="small"><Link to="/">Continue to Sukhan</Link></p>
    </div>
  );
}
