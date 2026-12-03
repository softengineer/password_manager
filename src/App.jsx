import { useCallback, useEffect, useState } from 'react';
import Setup from './components/Setup.jsx';
import Unlock from './components/Unlock.jsx';
import Vault from './components/Vault.jsx';

export default function App() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setStatus(await window.vault.status());
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    if (!window.vault) {
      setError('This app must be run inside Electron (npm run dev).');
      return;
    }
    refresh();
    return window.vault.onLocked(refresh);
  }, [refresh]);

  const lockAll = useCallback(async () => {
    await window.vault.lockAll();
    refresh();
  }, [refresh]);

  if (error) return <div className="center-screen"><p className="error">{error}</p></div>;
  if (!status) return <div className="center-screen muted">Loading…</div>;
  if (status.vaults.length === 0) return <Setup onDone={refresh} />;
  if (!status.activeId) return <Unlock status={status} onDone={refresh} />;
  // Re-mount the vault view whenever the active vault changes.
  return <Vault key={status.activeId} status={status} onLock={lockAll} onVaultsChanged={refresh} />;
}
