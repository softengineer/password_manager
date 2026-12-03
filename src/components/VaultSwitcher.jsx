import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { NewVaultForm, UnlockVaultForm, VaultDot } from './VaultFields.jsx';

/** Sidebar dropdown for switching between vaults. */
export default function VaultSwitcher({ vaults, activeId, onChanged, notify }) {
  const [open, setOpen] = useState(false);
  const [unlocking, setUnlocking] = useState(null);
  const [creating, setCreating] = useState(false);
  const ref = useRef(null);
  const active = vaults.find((v) => v.id === activeId);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  async function choose(v) {
    setOpen(false);
    if (v.id === activeId) return;
    if (!v.unlocked) return setUnlocking(v);
    try {
      await window.vault.selectVault(v.id);
      onChanged();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="vault-switcher" ref={ref}>
      <button className="vault-current" onClick={() => setOpen((o) => !o)} title="Switch vault">
        <VaultDot color={active?.color} size={12} />
        <span className="vault-name">{active?.name}</span>
        <span className="caret">▾</span>
      </button>

      {open && (
        <div className="menu vault-menu">
          <div className="menu-heading">Vaults</div>
          {vaults.map((v) => (
            <button key={v.id} onClick={() => choose(v)} className={v.id === activeId ? 'current' : ''}>
              <VaultDot color={v.color} />
              <span className="vault-name">{v.name}</span>
              <span className="muted small">{v.id === activeId ? '✓' : v.unlocked ? '🔓' : '🔒'}</span>
            </button>
          ))}
          <div className="menu-sep" />
          <button
            onClick={() => {
              setOpen(false);
              setCreating(true);
            }}
          >
            <span>＋</span> New vault
          </button>
        </div>
      )}

      {unlocking && (
        <Modal title={`Unlock ${unlocking.name}`} onClose={() => setUnlocking(null)}>
          <UnlockVaultForm
            vault={unlocking}
            onCancel={() => setUnlocking(null)}
            onUnlocked={() => {
              setUnlocking(null);
              onChanged();
            }}
          />
        </Modal>
      )}

      {creating && (
        <Modal title="New vault" onClose={() => setCreating(false)}>
          <NewVaultForm
            onCancel={() => setCreating(false)}
            onCreated={() => {
              setCreating(false);
              onChanged();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
