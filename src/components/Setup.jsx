import { NewVaultForm } from './VaultFields.jsx';

/** First-run screen, also used from the lock screen to add another vault. */
export default function Setup({ onDone, onCancel }) {
  return (
    <div className="center-screen">
      <div className="auth-card">
        <div className="auth-logo">🔐</div>
        <h1>{onCancel ? 'Create a new vault' : 'Create your first vault'}</h1>
        <p className="muted">
          Keep separate vaults for different parts of your life, like Personal and Company.
        </p>
        <NewVaultForm defaultName={onCancel ? '' : 'Personal'} onCreated={onDone} onCancel={onCancel} />
      </div>
    </div>
  );
}
