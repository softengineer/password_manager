import { useCallback, useEffect, useState } from 'react';
import { generateMemorable, generatePin, generateRandom } from '../utils/password.js';
import StrengthMeter from './StrengthMeter.jsx';

const MODES = [
  { id: 'random', label: 'Random', icon: '⤮' },
  { id: 'memorable', label: 'Memorable', icon: '💡' },
  { id: 'pin', label: 'PIN', icon: '#' },
];

const DEFAULTS = {
  mode: 'random',
  random: { length: 20, numbers: true, symbols: false },
  memorable: { words: 5, separator: '-', capitalize: true, number: true },
  pin: { length: 6 },
};

const RANGES = {
  random: { key: 'length', label: 'Characters', min: 8, max: 64 },
  memorable: { key: 'words', label: 'Words', min: 3, max: 10 },
  pin: { key: 'length', label: 'Digits', min: 4, max: 12 },
};

const SEPARATORS = [
  ['-', 'Hyphen'],
  ['.', 'Period'],
  ['_', 'Underscore'],
  [' ', 'Space'],
  ['', 'None'],
];

const STORAGE_KEY = 'generatorOptions';

function loadOptions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') {
      return {
        mode: MODES.some((m) => m.id === saved.mode) ? saved.mode : DEFAULTS.mode,
        random: { ...DEFAULTS.random, ...saved.random },
        memorable: { ...DEFAULTS.memorable, ...saved.memorable },
        pin: { ...DEFAULTS.pin, ...saved.pin },
      };
    }
  } catch {
    /* ignore */
  }
  return DEFAULTS;
}

function generate(opts) {
  if (opts.mode === 'memorable') return generateMemorable(opts.memorable);
  if (opts.mode === 'pin') return generatePin(opts.pin);
  return generateRandom(opts.random);
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="knob" />
      </button>
    </label>
  );
}

/** Renders the password with digits and symbols colored, like most password managers. */
function ColoredPassword({ value }) {
  return (
    <>
      {[...value].map((ch, i) => {
        const cls = /\d/.test(ch) ? 'ch-digit' : /[a-zA-Z]/.test(ch) ? '' : 'ch-symbol';
        return (
          <span key={i} className={cls}>
            {ch === ' ' ? ' ' : ch}
          </span>
        );
      })}
    </>
  );
}

/**
 * @param onUse      called with the password for the primary action
 * @param useLabel   primary button text (e.g. "Copy password" or "Use password")
 */
export default function PasswordGenerator({ onUse, useLabel = 'Copy password' }) {
  const [opts, setOpts] = useState(loadOptions);
  const [result, setResult] = useState(() => generate(loadOptions()));

  const refresh = useCallback(() => setResult(generate(opts)), [opts]);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
    } catch {
      /* ignore */
    }
  }, [opts]);

  const mode = opts.mode;
  const modeOpts = opts[mode];
  const range = RANGES[mode];
  const setModeOpt = (key, value) => setOpts((o) => ({ ...o, [mode]: { ...o[mode], [key]: value } }));

  const setRangeValue = (raw) => {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return;
    setModeOpt(range.key, Math.min(range.max, Math.max(range.min, n)));
  };

  return (
    <div className="pwgen">
      <h4>Choose password type</h4>
      <div className="segmented" role="tablist">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            className={mode === m.id ? 'active' : ''}
            onClick={() => setOpts((o) => ({ ...o, mode: m.id }))}
          >
            <span className="seg-icon">{m.icon}</span> {m.label}
          </button>
        ))}
      </div>

      <h4>Customize your new password</h4>
      <div className="pwgen-row">
        <span className="pwgen-label">{range.label}</span>
        <input
          className="pwgen-slider"
          type="range"
          min={range.min}
          max={range.max}
          value={modeOpts[range.key]}
          onChange={(e) => setRangeValue(e.target.value)}
          style={{
            '--fill': `${((modeOpts[range.key] - range.min) / (range.max - range.min)) * 100}%`,
          }}
        />
        <input
          className="pwgen-number"
          type="number"
          min={range.min}
          max={range.max}
          value={modeOpts[range.key]}
          onChange={(e) => setRangeValue(e.target.value)}
        />
      </div>

      {mode === 'random' && (
        <div className="pwgen-row">
          <Toggle label="Numbers" checked={modeOpts.numbers} onChange={(v) => setModeOpt('numbers', v)} />
          <Toggle label="Symbols" checked={modeOpts.symbols} onChange={(v) => setModeOpt('symbols', v)} />
        </div>
      )}

      {mode === 'memorable' && (
        <>
          <div className="pwgen-row">
            <Toggle label="Capitalize" checked={modeOpts.capitalize} onChange={(v) => setModeOpt('capitalize', v)} />
            <Toggle label="Add number" checked={modeOpts.number} onChange={(v) => setModeOpt('number', v)} />
          </div>
          <div className="pwgen-row">
            <span className="pwgen-label">Separator</span>
            <div className="chip-group">
              {SEPARATORS.map(([sep, name]) => (
                <button
                  key={name}
                  type="button"
                  className={`chip ${modeOpts.separator === sep ? 'active' : ''}`}
                  onClick={() => setModeOpt('separator', sep)}
                  title={name}
                >
                  {sep === ' ' ? '␣' : sep || '∅'}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <h4>Generated password</h4>
      <div className="pwgen-output mono">
        <ColoredPassword value={result.password} />
      </div>
      <StrengthMeter password={result.password} bits={result.bits} />

      <div className="pwgen-actions">
        <button type="button" className="btn primary big" onClick={() => onUse(result.password)}>
          {useLabel}
        </button>
        <button type="button" className="btn outline big" onClick={refresh}>
          Refresh password
        </button>
      </div>
    </div>
  );
}
