import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import PoetryCard from '../components/PoetryCard.jsx';
import { PoetPhoto } from '../components/ui.jsx';

export function PoetPage() {
  const { id } = useParams();
  const [poet, setPoet] = useState(null); const [items, setItems] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    setPoet(null); setItems(null);
    api(`/api/poets/${id}`).then(setPoet).catch((e) => setErr(e.message));
    api(`/api/poetry?poet=${id}&limit=100`).then(setItems).catch(() => setItems([]));
  }, [id]);
  if (err) return <p className="msg err">{err} <Link to="/">Back home</Link></p>;
  if (!poet) return <p className="muted">Loading…</p>;
  return (
    <>
      <p className="crumb"><Link to="/">← All poets</Link></p>
      <section className="poethead">
        <PoetPhoto poet={poet} className="big" />
        <div>
          <h1>{poet.name}</h1>
          {poet.nameUrdu && <p className="urdu poet-ur" lang="ur" dir="rtl">{poet.nameUrdu}</p>}
          {poet.bio && <p className="bio">{poet.bio}</p>}
        </div>
      </section>
      <h2>Poetry of {poet.name}</h2>
      {items === null ? <p className="muted">Loading…</p> : items.length === 0 ? <p className="muted">This collection is being prepared. Couplets will appear here once they are added.</p> :
        <div className="plist">{items.map((p) => <PoetryCard key={p._id} item={p} />)}</div>}
    </>
  );
}

export function Liked() {
  const [items, setItems] = useState(null);
  useEffect(() => { api('/api/poetry/liked').then(setItems).catch(() => setItems([])); }, []);
  return (
    <>
      <h1>Your liked poetry</h1>
      {items === null ? <p className="muted">Loading…</p> : items.length === 0 ? <p className="muted">You haven’t liked anything yet. <Link to="/">Explore the poets</Link> and tap Like on a couplet.</p> :
        <div className="plist">{items.map((p) => <PoetryCard key={p._id} item={p} onUnlike={(pid) => setItems((l) => l.filter((x) => x._id !== pid))} />)}</div>}
    </>
  );
}
