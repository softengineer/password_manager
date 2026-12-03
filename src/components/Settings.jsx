import { useState } from 'react';
import Modal from './Modal.jsx';
import StrengthMeter from './StrengthMeter.jsx';
import { ColorPicker } from './VaultFields.jsx';

const AUTO_LOCK_OPTIONS = [
  [1, '1 minute'],
  [5, '5 minutes'],
  [15, '15 minutes'],
  [30, '30 minutes'],
  [60, '1 hour'],
  [0, 'Never'],
];

function VaultDetails({ vault, onVaultsChanged, notify }) {
  const [name, setName] = useState(vault.name);
  const [color, setColor] = useState(vault.color);
  const [error, setError] = useState('');
  const dirty = name.trim() !== vault.name || color !== vault.color;

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      await window.vault.updateVault(vault.id, { name, color });
      notify('Vault updated');
      onVaultsChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form onSubmit={save}>
      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field">
        <span>Color</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>
      {error && <p className="error">{error}</p>}
      <div className="modal-actions">
        <button className="btn primary" disabled={!dirty || !name.trim()}>
          Save
        </button>
      </div>
    </form>
  );
}

function ChangeMasterPassword({ notify }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (next.length < 8) return setError('New master password must be at least 8 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    setBusy(true);
    try {
      await window.vault.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      notify('Master password changed');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>Current master password</span>
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </label>
      <label className="field">
        <span>New master password</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} />
      </label>
      <StrengthMeter password={next} />
      <label className="field">
        <span>Confirm new master password</span>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="modal-actions">
        <button className="btn primary" disabled={busy || !current || !next}>
          {busy ? 'Re-encrypting…' : 'Change password'}
        </button>
      </div>
    </form>
  );
}

function DeleteVault({ vault, onVaultsChanged }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await window.vault.deleteVault(vault.id, password);
      onVaultsChanged();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="btn danger-outline" onClick={() => setOpen(true)}>
        Delete this vault…
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="danger-zone">
      <p>
        This permanently deletes “<strong>{vault.name}</strong>” and every item in it. This cannot be undone.
      </p>
      <label className="field">
        <span>Type the vault name to confirm</span>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={vault.name} />
      </label>
      <label className="field">
        <span>Master password</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button className="btn danger" disabled={busy || typed !== vault.name || !password}>
          {busy ? 'Deleting…' : 'Delete vault'}
        </button>
      </div>
    </form>
  );
}

export default function Settings({ onClose, autoLockMinutes, onAutoLockChange, vault, onVaultsChanged, notify }) {
  return (
    <Modal title="Settings" onClose={onClose}>
      <section className="settings-section">
        <h3>Auto-lock</h3>
        <label className="field">
          <span>Lock all vaults after inactivity</span>
          <select value={autoLockMinutes} onChange={(e) => onAutoLockChange(Number(e.target.value))}>
            {AUTO_LOCK_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <p className="muted small">Vaults also lock when your computer locks or goes to sleep.</p>
      </section>

      <section className="settings-section">
        <h3>This vault: {vault.name}</h3>
        <VaultDetails key={vault.id} vault={vault} onVaultsChanged={onVaultsChanged} notify={notify} />
      </section>

      <section className="settings-section">
        <h3>Change master password for {vault.name}</h3>
        <ChangeMasterPassword notify={notify} />
      </section>

      <section className="settings-section">
        <h3>Vault file</h3>
        <p className="muted small mono break">{vault.path}</p>
        <p className="muted small">
          Encrypted with AES-256-GCM; key derived from the master password with scrypt. Back up this file to keep
          your data safe.
        </p>
      </section>

      <section className="settings-section">
        <h3>Danger zone</h3>
        <DeleteVault vault={vault} onVaultsChanged={onVaultsChanged} />
      </section>
    </Modal>
  );
}
