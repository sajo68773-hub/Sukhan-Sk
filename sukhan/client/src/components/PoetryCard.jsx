import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmt } from '../api.js';
import { PoetMark } from './ui.jsx';

export default function PoetryCard({ item, onUnlike }) {
  const [liked, setLiked] = useState(!!item.likedByMe);
  const [count, setCount] = useState(item.likeCount || 0);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const toggleLike = async () => {
    try {
      const d = await api(`/api/poetry/${item._id}/like`, { method: 'POST' });
      setLiked(d.liked); setCount(d.likeCount);
      if (!d.liked && onUnlike) onUnlike(item._id);
    } catch (e) { setErr(e.message); }
  };
  const toggleComments = async () => {
    setOpen(!open);
    if (!open && !comments) setComments(await api(`/api/poetry/${item._id}/comments`).catch(() => []));
  };
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { const c = await api(`/api/poetry/${item._id}/comments`, { method: 'POST', body: { text } }); setComments([c, ...(comments || [])]); setText(''); }
    catch (e2) { setErr(e2.message); }
  };
  const del = async (id) => { await api(`/api/comments/${id}`, { method: 'DELETE' }); setComments(comments.filter((c) => c._id !== id)); };

  const shareText = `${item.text}\n— ${item.poet?.name || ''}\n\nRead more on Sukhan`;
  const url = window.location.origin;

  return (
    <article className="pcard">
      <div className="pcard-text urdu" lang="ur" dir="rtl">
        {item.text.split('\n').map((l, i) => <div key={i}>{l || '\u00A0'}</div>)}
      </div>
      <div className="pcard-meta">
        {item.poet && (
          <Link to={`/poets/${item.poet._id}`} className="pcard-poet"><PoetMark poet={item.poet} size={30} /> {item.poet.name}</Link>
        )}
      </div>
      <div className="pcard-actions">
        <button className={`btn ghost ${liked ? 'on' : ''}`} onClick={toggleLike} aria-pressed={liked}>{liked ? '♥ Liked' : '♡ Like'} · {count}</button>
        <button className="btn ghost" onClick={toggleComments} aria-expanded={open}>Comments</button>
        <a className="btn ghost" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(shareText + '\n' + url)}`}>WhatsApp</a>
        <a className="btn ghost" target="_blank" rel="noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}>LinkedIn</a>
        {item.image && <a className="btn ghost" href={item.image} download>Card image</a>}
      </div>
      {err && <p className="msg err">{err}</p>}
      {open && (
        <div className="comments">
          <form onSubmit={add} className="row">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Share what this couplet made you feel" aria-label="Write a comment" />
            <button className="btn" disabled={!text.trim()}>Post</button>
          </form>
          {comments === null ? <p className="muted">Loading…</p> : comments.length === 0 ? <p className="muted">No comments yet. Be the first to write one.</p> :
            comments.map((c) => (
              <div className="comment" key={c._id}>
                <div><strong>{c.name}</strong> <span className="muted">{fmt(c.createdAt)}</span></div>
                <p>{c.text}</p>
                {c.mine && <button className="link" onClick={() => del(c._id)}>Delete</button>}
              </div>
            ))}
        </div>
      )}
    </article>
  );
}
