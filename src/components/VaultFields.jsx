import { useState } from 'react';
import StrengthMeter from './StrengthMeter.jsx';

export const VAULT_COLORS = ['#5b8cff', '#3ecf8e', '#f0b44c', '#ef5a5a', '#b07cff', '#3cc8d8', '#ff8fb1', '#8b92a5'];

export function VaultDot({ color, size = 10 }) {
  return <span className="vault-dot" style={{ background: color, width: size, height: size }} />;
}

export function ColorPicker({ value, onChange }) {
  return (
    <div className="color-picker">
      {VAULT_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className={`swatch ${value === c ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={`Color ${c}`}
        />
      ))}
    </div>
  );
}

/**
 * Form to create a new vault (name, color, master password).
 * Used by first-run setup and the "New vault" dialog.
 */
export function NewVaultForm({ defaultName = '', submitLabel = 'Create vault', onCreated, onCancel }) {
  const [name, setName] = useState(defaultName);
  const [color, setColor] = useState(VAULT_COLORS[0]);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Give the vault a name, e.g. Personal or Company.');
    if (password.length < 8) return setError('Use at least 8 characters (a long passphrase is best).');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await window.vault.createVault({ name: name.trim(), color, password });
      onCreated();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>Vault name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Personal, Company…" />
      </label>
      <div className="field">
        <span>Color</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>
      <label className="field">
        <span>Master password</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <StrengthMeter password={password} />
      <label className="field">
        <span>Confirm master password</span>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </label>
      <p className="muted small">
        Each vault has its own master password. It <strong>cannot be recovered</strong> if you forget it.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Creating vault…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** Password prompt to unlock a specific vault. */
export function UnlockVaultForm({ vault, onUnlocked, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError('');
    try {
      await window.vault.unlockVault(vault.id, password);
      setPassword('');
      onUnlocked();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>Master password for “{vault.name}”</span>
        <input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="btn primary" disabled={busy || !password}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
      </div>
    </form>
  );
}
