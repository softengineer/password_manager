import { passwordStrength } from '../utils/password.js';

export default function StrengthMeter({ password, bits: knownBits }) {
  const { score, label, bits } = passwordStrength(password, knownBits);
  if (!password) return null;
  return (
    <div className={`strength s${score}`}>
      <div className="strength-bar">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i <= score ? 'on' : ''} />
        ))}
      </div>
      <span className="strength-label">
        {label} · ~{bits} bits
      </span>
    </div>
  );
}
