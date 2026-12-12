import { useEffect } from 'react';
import { Routes, Route, Navigate, Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { api } from './api.js';
import { Home } from './pages/Home.jsx';
import { PoetPage, Liked } from './pages/Browse.jsx';
import { Login, Signup, Forgot, Reset, Verify } from './pages/Auth.jsx';
import { Profile, Privacy } from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="center muted">Loading…</p>;
  return user ? children : <Navigate to="/login" replace />;
}

function Tracker() {
  const { pathname } = useLocation();
  const { ready } = useAuth();
  useEffect(() => {
    if (ready && !pathname.startsWith('/admin')) api('/api/track', { method: 'POST', body: { path: pathname.replace(/\/[0-9a-f]{24}/g, '/:id') } }).catch(() => {});
  }, [pathname, ready]);
  return null;
}

function Shell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <header className="top">
        <Link to="/" className="brand"><span className="urdu">سخن</span> Sukhan</Link>
        <nav aria-label="Main">
          {user ? (<>
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/liked">Liked</NavLink>
            <NavLink to="/profile">Profile</NavLink>
            <button className="link" onClick={() => { logout(); nav('/login'); }}>Log out</button>
          </>) : (<>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/signup">Sign up</NavLink>
          </>)}
        </nav>
      </header>
      <main className="wrap">{children}</main>
      <footer className="foot">
    <span>Sukhan – Where words become feelings.</span>

    <div className="footer-author">
        <span>Created with ❤️ by</span>
        <strong>SK Niazi</strong>
    </div>

    <Link to="/privacy">Privacy policy</Link>
</footer>
    </>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const inAdmin = pathname.startsWith('/admin');
  const routes = (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot" element={<Forgot />} />
      <Route path="/reset/:token" element={<Reset />} />
      <Route path="/verify/:token" element={<Verify />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
      <Route path="/poets/:id" element={<RequireAuth><PoetPage /></RequireAuth>} />
      <Route path="/liked" element={<RequireAuth><Liked /></RequireAuth>} />
      <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
      <Route path="/admin/*" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
  return <><Tracker />{inAdmin ? routes : <Shell>{routes}</Shell>}</>;
}
