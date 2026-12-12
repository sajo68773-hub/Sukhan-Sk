export function Field({ label, hint, ...p }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...p} />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export const Msg = ({ error, ok }) =>
  error ? <p className="msg err" role="alert">{error}</p> : ok ? <p className="msg ok" role="status">{ok}</p> : null;

export function PoetMark({ poet, size = 56 }) {
  const style = { width: size, height: size, fontSize: size * 0.5 };
  return poet?.image
    ? <img className="mark" style={style} src={poet.image} alt={poet.name} />
    : <span className="mark urdu" style={style} aria-hidden="true">{(poet?.nameUrdu || poet?.name || '?').trim()[0]}</span>;
}

// Fixed-ratio portrait frame (4:5). Uploaded pictures are cropped with object-fit: cover,
// so every poet looks the same size whatever the original photo dimensions.
export function PoetPhoto({ poet, className = '' }) {
  const initials = (poet?.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <div className={`photo ${className}`}>
      {poet?.image
        ? <img src={poet.image} alt={`Portrait of ${poet.name}`} loading="lazy" />
        : <span className="photo-empty" aria-label={`No picture yet for ${poet?.name}`}>{initials}</span>}
    </div>
  );
}

// Normalises Urdu text for search: drops diacritics (zer, zabar, pesh...) so "اُن" matches "ان".
export const normUrdu = (s) => String(s || '').normalize('NFC').replace(/[\u064B-\u065F\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase().trim();
