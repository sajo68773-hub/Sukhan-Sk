import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { api } from '../api.js';
import { Msg } from '../components/ui.jsx';

const TEMPLATES = {
  Emerald: { bg: '#1D3A2B', color: '#F5EFDF', frame: '#C9B27A' },
  Parchment: { bg: '#F1E6CC', color: '#3A2A1B', frame: '#6B4A2F' },
  Midnight: { bg: '#13201A', color: '#E7D8A6', frame: '#E7D8A6' },
};
const SWATCHES = ['#1D3A2B', '#13201A', '#F1E6CC', '#FCF9F0', '#6B4A2F', '#2F4F4F'];

export default function Generator() {
  const [poets, setPoets] = useState([]);
  const [poet, setPoet] = useState('');
  const [text, setText] = useState('');
  const [tpl, setTpl] = useState('Emerald');
  const [bg, setBg] = useState(TEMPLATES.Emerald.bg);
  const [color, setColor] = useState(TEMPLATES.Emerald.color);
  const [size, setSize] = useState(26);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const card = useRef();

  useEffect(() => { api('/api/poets').then((p) => { setPoets(p); if (p[0]) setPoet(p[0]._id); }); }, []);
  const pick = (name) => { setTpl(name); setBg(TEMPLATES[name].bg); setColor(TEMPLATES[name].color); };
  const poetName = poets.find((p) => p._id === poet)?.name || '';

  const render = async () => { await document.fonts.ready; return (await html2canvas(card.current, { scale: 2, backgroundColor: null, useCORS: true })).toDataURL('image/png'); };
  const download = async () => {
    setMsg({ ok: '', err: '' });
    try { const a = document.createElement('a'); a.href = await render(); a.download = `sukhan-${Date.now()}.png`; a.click(); } catch { setMsg({ ok: '', err: 'Could not create the image. Try again.' }); }
  };
  const save = async () => {
    setMsg({ ok: '', err: '' });
    try { await api('/api/admin/poetry', { method: 'POST', body: { poet, text, image: await render() } }); setMsg({ ok: 'Saved. The poetry and its card image are now live on the site.', err: '' }); setText(''); }
    catch (e) { setMsg({ ok: '', err: e.message }); }
  };

  return (
    <div className="gen">
      <div className="panel">
        <label className="field"><span>Poetry (one line per misra)</span>
          <textarea rows="6" dir="rtl" className="urdu-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="یہاں شاعری لکھیں یا پیسٹ کریں" /></label>
        <label className="field"><span>Poet</span>
          <select value={poet} onChange={(e) => setPoet(e.target.value)}>{poets.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
        <div className="field"><span>Template</span>
          <div className="row">{Object.keys(TEMPLATES).map((n) => <button type="button" key={n} className={`btn ghost ${tpl === n ? 'on' : ''}`} onClick={() => pick(n)}>{n}</button>)}</div></div>
        <div className="field"><span>Background</span>
          <div className="row">{SWATCHES.map((c) => <button type="button" key={c} className="swatch" style={{ background: c }} aria-label={`Background ${c}`} onClick={() => setBg(c)} />)}
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} aria-label="Custom background" /></div></div>
        <div className="grid2">
          <label className="field"><span>Font colour</span><input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
          <label className="field"><span>Font size: {size}px</span><input type="range" min="16" max="44" value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        </div>
        <Msg error={msg.err} ok={msg.ok} />
        <div className="row">
          <button className="btn ghost" onClick={download} disabled={!text.trim()}>Download PNG</button>
          <button className="btn" onClick={save} disabled={!text.trim() || !poet}>Save to site</button>
        </div>
      </div>
      <div>
        <div ref={card} className="cardprev" style={{ background: bg, color, outlineColor: TEMPLATES[tpl].frame }}>
          <div className="cardprev-inner" style={{ borderColor: TEMPLATES[tpl].frame }}>
            <div className="urdu" dir="rtl" lang="ur" style={{ fontSize: size, lineHeight: 2.3 }}>
              {(text || 'آپ کی شاعری یہاں نظر آئے گی').split('\n').map((l, i) => <div key={i}>{l}</div>)}
            </div>
            <div className="cardprev-foot"><span>{poetName && `— ${poetName}`}</span><span className="urdu">سخن</span></div>
          </div>
        </div>
        <p className="muted small">Preview. The downloaded PNG is 1080 × 1080.</p>
      </div>
    </div>
  );
}
