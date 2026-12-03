import { useState } from 'react';
import Setup from './Setup.jsx';
import { UnlockVaultForm, VaultDot } from './VaultFields.jsx';

/** Lock screen: pick a vault and enter its master password. */
export default function Unlock({ status, onDone }) {
  const { vaults, lastUsedId } = status;
  const [selectedId, setSelectedId] = useState(
    vaults.some((v) => v.id === lastUsedId) ? lastUsedId : vaults[0]?.id
  );
  const [creating, setCreating] = useState(false);

  if (creating) return <Setup onDone={onDone} onCancel={() => setCreating(false)} />;

  const selected = vaults.find((v) => v.id === selectedId) || vaults[0];

  return (
    <div className="center-screen">
      <div className="auth-card">
        <div className="auth-logo">🔒</div>
        <h1>Vault locked</h1>
        {vaults.length > 1 && (
          <div className="vault-picker">
            {vaults.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`vault-option ${v.id === selected.id ? 'active' : ''}`}
                onClick={() => setSelectedId(v.id)}
              >
                <VaultDot color={v.color} />
                <span>{v.name}</span>
              </button>
            ))}
          </div>
        )}
        <UnlockVaultForm key={selected.id} vault={selected} onUnlocked={onDone} />
        <button type="button" className="link-btn" onClick={() => setCreating(true)}>
          + Create a new vault
        </button>
      </div>
    </div>
  );
}
