import { useEffect, useState } from 'react';
import { ITEM_TYPES, formatCardNumber } from '../itemTypes.js';
import StrengthMeter from './StrengthMeter.jsx';

function maskFor(field, value) {
  if (field.format === 'card') {
    const digits = value.replace(/\D/g, '');
    return `•••• •••• •••• ${digits.slice(-4)}`;
  }
  return '•'.repeat(Math.min(Math.max(value.length, 8), 24));
}

function fmtDate(iso) {
  return iso ? new Date(iso).toLocaleString() : '—';
}

export default function ItemDetail({ item, onEdit, onDelete, onToggleFavorite, onCopy }) {
  const type = ITEM_TYPES[item.type];
  const [revealed, setRevealed] = useState({});

  useEffect(() => setRevealed({}), [item.id]);

  const fields = type.fields.filter((f) => item.fields?.[f.key]);
  const expired =
    item.type === 'token' && item.fields?.expires && new Date(item.fields.expires) < new Date(new Date().toDateString());

  return (
    <div className="detail">
      <header className="detail-header">
        <div className="detail-icon">{type.icon}</div>
        <div className="detail-titles">
          <h1>{item.title}</h1>
          <span className="muted">
            {type.label}
            {expired && <span className="badge danger">Expired</span>}
          </span>
        </div>
        <div className="detail-actions">
          <button
            className={`icon-btn ${item.favorite ? 'fav' : ''}`}
            onClick={onToggleFavorite}
            title={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            {item.favorite ? '★' : '☆'}
          </button>
          <button className="btn" onClick={onEdit}>
            Edit
          </button>
          <button className="btn danger-outline" onClick={onDelete}>
            Delete
          </button>
        </div>
      </header>

      <div className="field-list">
        {fields.length === 0 && <p className="muted">No details saved for this item.</p>}
        {fields.map((f) => {
          const value = item.fields[f.key];
          const isHidden = f.secret && !revealed[f.key];
          let display = isHidden ? maskFor(f, value) : value;
          if (!isHidden && f.format === 'card') display = formatCardNumber(value);
          return (
            <div className="field-view" key={f.key}>
              <div className="field-label">{f.label}</div>
              <div className="field-row">
                <div className={`field-value ${f.mono ? 'mono' : ''} ${f.multiline ? 'multiline' : ''}`}>
                  {display}
                </div>
                <div className="field-buttons">
                  {f.secret && (
                    <button
                      className="icon-btn"
                      title={isHidden ? 'Reveal' : 'Hide'}
                      onClick={() => setRevealed((r) => ({ ...r, [f.key]: !r[f.key] }))}
                    >
                      {isHidden ? '👁' : '🙈'}
                    </button>
                  )}
                  {f.url && (
                    <button
                      className="icon-btn"
                      title="Open in browser"
                      onClick={() =>
                        window.vault.openExternal(/^https?:\/\//i.test(value) ? value : `https://${value}`)
                      }
                    >
                      ↗
                    </button>
                  )}
                  {(f.copy || f.url) && (
                    <button
                      className="icon-btn"
                      title="Copy"
                      onClick={() => onCopy(f.format === 'card' ? value.replace(/\s/g, '') : value, f.label)}
                    >
                      ⧉
                    </button>
                  )}
                </div>
              </div>
              {f.key === 'password' && !isHidden && <StrengthMeter password={value} />}
            </div>
          );
        })}
      </div>

      <footer className="detail-meta muted">
        <span>Created {fmtDate(item.createdAt)}</span>
        <span>Updated {fmtDate(item.updatedAt)}</span>
      </footer>
    </div>
  );
}
