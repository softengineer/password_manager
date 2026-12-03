import { useState } from 'react';
import { ITEM_TYPES } from '../itemTypes.js';
import PasswordGenerator from './PasswordGenerator.jsx';
import StrengthMeter from './StrengthMeter.jsx';

function luhnValid(num) {
  const digits = num.replace(/\D/g, '');
  if (digits.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

export default function ItemForm({ initial, onSave, onCancel }) {
  const type = ITEM_TYPES[initial.type];
  const [title, setTitle] = useState(initial.title || '');
  const [fields, setFields] = useState({ ...(initial.fields || {}) });
  const [favorite, setFavorite] = useState(Boolean(initial.favorite));
  const [revealed, setRevealed] = useState({});
  const [generatorFor, setGeneratorFor] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => setFields((f) => ({ ...f, [key]: value }));

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return setError('Please enter a title.');
    setError('');
    setSaving(true);
    try {
      // Drop empty fields
      const cleaned = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== '' && v != null));
      await onSave({ ...initial, title: title.trim(), fields: cleaned, favorite });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const cardWarning =
    initial.type === 'card' && fields.number && !luhnValid(fields.number) ? 'This card number looks invalid.' : '';

  return (
    <form className="detail item-form" onSubmit={submit}>
      <header className="detail-header">
        <div className="detail-icon">{type.icon}</div>
        <div className="detail-titles">
          <h1>{initial.id ? `Edit ${type.label}` : `New ${type.label}`}</h1>
        </div>
        <div className="detail-actions">
          <label className="checkbox">
            <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} /> Favorite
          </label>
        </div>
      </header>

      <label className="field">
        <span>Title *</span>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. GitHub" />
      </label>

      {type.fields.map((f) => {
        const value = fields[f.key] ?? '';
        const showPlain = !f.secret || revealed[f.key];
        return (
          <div className="field" key={f.key}>
            <span>{f.label}</span>
            {f.multiline ? (
              <textarea
                rows={f.rows || 4}
                value={value}
                onChange={(e) => setField(f.key, e.target.value)}
                className={f.mono ? 'mono' : ''}
              />
            ) : (
              <div className="input-group">
                <input
                  type={f.inputType || (showPlain ? 'text' : 'password')}
                  value={value}
                  placeholder={f.placeholder || ''}
                  onChange={(e) => setField(f.key, e.target.value)}
                  className={f.mono ? 'mono' : ''}
                  autoComplete="off"
                  spellCheck={false}
                />
                {f.secret && (
                  <button
                    type="button"
                    className="icon-btn"
                    title={showPlain ? 'Hide' : 'Reveal'}
                    onClick={() => setRevealed((r) => ({ ...r, [f.key]: !r[f.key] }))}
                  >
                    {showPlain ? '🙈' : '👁'}
                  </button>
                )}
                {f.generate && (
                  <button
                    type="button"
                    className="icon-btn"
                    title="Generate"
                    onClick={() => setGeneratorFor(generatorFor === f.key ? null : f.key)}
                  >
                    🎲
                  </button>
                )}
              </div>
            )}
            {f.key === 'password' && <StrengthMeter password={value} />}
            {f.format === 'card' && cardWarning && <small className="warn">{cardWarning}</small>}
            {generatorFor === f.key && (
              <div className="inline-generator">
                <PasswordGenerator
                  useLabel="Use password"
                  onUse={(pw) => {
                    setField(f.key, pw);
                    setRevealed((r) => ({ ...r, [f.key]: true }));
                    setGeneratorFor(null);
                  }}
                />
              </div>
            )}
          </div>
        );
      })}

      {error && <p className="error">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
