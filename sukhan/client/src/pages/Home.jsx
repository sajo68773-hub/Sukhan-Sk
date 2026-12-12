import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import PoetryCard from '../components/PoetryCard.jsx';
import { PoetPhoto, normUrdu } from '../components/ui.jsx';

export function Home() {
  const [poets, setPoets] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [latest, setLatest] = useState([]);
  const [popular, setPopular] = useState([]);
  const [poetQ, setPoetQ] = useState('');
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);

  useEffect(() => {
    api('/api/poets').then(setPoets).catch(() => setPoets([]));
    api('/api/featured').then(setFeatured).catch(() => {});
    Promise.all([api('/api/poetry?sort=latest&limit=6'), api('/api/poetry?sort=popular&limit=6')])
      .then(([b, c]) => { setLatest(b); setPopular(c); }).catch(() => {});
  }, []);

  // Poet search: English or Urdu name, matched instantly in the browser.
  const shown = useMemo(() => {
    if (!poets) return null;
    const t = normUrdu(poetQ);
    if (!t) return poets;
    return poets.filter((p) => normUrdu(p.name).includes(t) || normUrdu(p.nameUrdu).includes(t));
  }, [poets, poetQ]);

  const search = async (e) => {
    e.preventDefault();
    setResults(q.trim() ? await api(`/api/poetry?q=${encodeURIComponent(q.trim())}&limit=30`).catch(() => []) : null);
  };

  return (
    <>
      {featured && (
        <section className="featured" aria-label="Featured couplet">
          <blockquote className="urdu" lang="ur" dir="rtl">
            {featured.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}
          </blockquote>
          {featured.attribution && <p className="featured-by">— {featured.attribution}</p>}
        </section>
      )}

      <section className="intro">
        <h1>Sukhan</h1>
        <p className="tag">Where words become feelings.</p>
        <p className="muted">Read today’s Urdu poets, keep the lines that stay with you, and talk about them with other poetry lovers.</p>
        <form className="row search" onSubmit={search} role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a line of poetry" aria-label="Search poetry" />
          <button className="btn">Search</button>
        </form>
      </section>

      {results && (
        <section>
          <h2>Search results</h2>
          {results.length === 0 ? <p className="muted">Nothing matched “{q}”. Try a poet’s name or a word from the verse.</p> :
            <div className="plist">{results.map((p) => <PoetryCard key={p._id} item={p} />)}</div>}
        </section>
      )}

      <section>
        <div className="row between poets-head">
          <h2>The poets</h2>
          <input className="poet-search" type="search" value={poetQ} onChange={(e) => setPoetQ(e.target.value)}
            placeholder="Find a poet · شاعر تلاش کریں" aria-label="Search poets by English or Urdu name" />
        </div>
        {shown === null ? <p className="muted">Loading…</p> : shown.length === 0 ? <p className="muted">No poet matches “{poetQ}”.</p> : (
          <div className="poets">
            {shown.map((p) => (
              <article className="poet" key={p._id}>
                <PoetPhoto poet={p} />
                <div className="poet-body">
                  <h3>{p.name}</h3>
                  {p.nameUrdu && <p className="urdu poet-ur" lang="ur" dir="rtl">{p.nameUrdu}</p>}
                  <Link to={`/poets/${p._id}`} className="btn view">View Poetry</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {popular.length > 0 && (<section>
        <h2>Most liked</h2>
        <div className="plist">{popular.map((p) => <PoetryCard key={p._id} item={p} />)}</div>
      </section>)}
      {latest.length > 0 && (<section>
        <h2>Recently added</h2>
        <div className="plist">{latest.map((p) => <PoetryCard key={p._id} item={p} />)}</div>
      </section>)}
    </>
  );
}
