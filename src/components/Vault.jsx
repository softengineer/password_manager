import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ITEM_TYPES, itemSubtitle } from '../itemTypes.js';
import ItemDetail from './ItemDetail.jsx';
import ItemForm from './ItemForm.jsx';
import Modal from './Modal.jsx';
import PasswordGenerator from './PasswordGenerator.jsx';
import Settings from './Settings.jsx';
import VaultSwitcher from './VaultSwitcher.jsx';

const CATEGORIES = [
  { id: 'all', label: 'All items', icon: '🗂️' },
  { id: 'favorites', label: 'Favorites', icon: '⭐' },
  ...Object.entries(ITEM_TYPES).map(([id, t]) => ({ id, label: t.plural, icon: t.icon })),
];

function readAutoLock() {
  try {
    const v = Number(localStorage.getItem('autoLockMinutes'));
    return Number.isFinite(v) && localStorage.getItem('autoLockMinutes') !== null ? v : 5;
  } catch {
    return 5;
  }
}

export default function Vault({ status, onLock, onVaultsChanged }) {
  const activeVault = status.vaults.find((v) => v.id === status.activeId);
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null); // item being created / edited
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState(readAutoLock);
  const [toast, setToast] = useState('');
  const searchRef = useRef(null);
  const toastTimer = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2500);
  }, []);

  const load = useCallback(async () => setItems(await window.vault.list()), []);
  useEffect(() => {
    load().catch((e) => notify(e.message));
  }, [load, notify]);

  // Auto-lock after inactivity
  useEffect(() => {
    if (!autoLockMinutes) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(onLock, autoLockMinutes * 60_000);
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [autoLockMinutes, onLock]);

  // Keyboard shortcuts: Ctrl+F search, Ctrl+L lock, Ctrl+N new login
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'f') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (k === 'l') {
        e.preventDefault();
        onLock();
      } else if (k === 'n' && !draft) {
        e.preventDefault();
        startNew('login');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const counts = useMemo(() => {
    const c = { all: items.length, favorites: items.filter((i) => i.favorite).length };
    for (const t of Object.keys(ITEM_TYPES)) c[t] = items.filter((i) => i.type === t).length;
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => category === 'all' || (category === 'favorites' ? i.favorite : i.type === category))
      .filter((i) => {
        if (!q) return true;
        const fieldDefs = ITEM_TYPES[i.type]?.fields || [];
        const searchable = [i.title, ...fieldDefs.filter((f) => !f.secret).map((f) => i.fields?.[f.key])];
        return searchable.some((v) => v && String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title));
  }, [items, category, query]);

  const selected = items.find((i) => i.id === selectedId) || null;

  function startNew(type) {
    setShowNewMenu(false);
    setDraft({ type, title: '', fields: {}, favorite: false });
  }

  async function save(item) {
    const saved = await window.vault.save(item);
    await load();
    setSelectedId(saved.id);
    setDraft(null);
    notify(item.id ? 'Changes saved' : 'Item created');
  }

  async function confirmDelete() {
    const item = pendingDelete;
    setPendingDelete(null);
    try {
      await window.vault.remove(item.id);
      if (selectedId === item.id) setSelectedId(null);
      await load();
      notify(`Deleted “${item.title}”`);
    } catch (e) {
      notify(e.message);
    }
  }

  async function toggleFavorite(item) {
    await window.vault.save({ ...item, favorite: !item.favorite });
    await load();
  }

  const copy = useCallback(
    async (text, label = 'Value') => {
      try {
        const secs = await window.vault.copy(text);
        notify(`${label} copied · clipboard clears in ${secs}s`);
      } catch (e) {
        notify(e.message);
      }
    },
    [notify]
  );

  function changeAutoLock(min) {
    setAutoLockMinutes(min);
    try {
      localStorage.setItem('autoLockMinutes', String(min));
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <VaultSwitcher
          vaults={status.vaults}
          activeId={status.activeId}
          onChanged={onVaultsChanged}
          notify={notify}
        />
        <div className="new-wrap">
          <button className="btn primary block" onClick={() => setShowNewMenu((v) => !v)}>
            + New item
          </button>
          {showNewMenu && (
            <div className="menu" onMouseLeave={() => setShowNewMenu(false)}>
              {Object.entries(ITEM_TYPES).map(([id, t]) => (
                <button key={id} onClick={() => startNew(id)}>
                  <span>{t.icon}</span> {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <nav>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`nav-item ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              <span className="nav-icon">{c.icon}</span>
              <span className="nav-label">{c.label}</span>
              <span className="nav-count">{counts[c.id]}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="nav-item" onClick={() => setShowGenerator(true)}>
            <span className="nav-icon">🎲</span> Generator
          </button>
          <button className="nav-item" onClick={() => setShowSettings(true)}>
            <span className="nav-icon">⚙️</span> Settings
          </button>
          <button className="nav-item" onClick={onLock} title="Lock all vaults (Ctrl+L)">
            <span className="nav-icon">🔒</span> Lock
          </button>
        </div>
      </aside>

      <section className="list-pane">
        <div className="search">
          <input
            ref={searchRef}
            placeholder="Search (Ctrl+F)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ul className="item-list">
          {visible.map((item) => (
            <li
              key={item.id}
              className={item.id === selectedId && !draft ? 'selected' : ''}
              onClick={() => {
                setDraft(null);
                setSelectedId(item.id);
              }}
            >
              <span className="item-icon">{ITEM_TYPES[item.type]?.icon}</span>
              <span className="item-text">
                <span className="item-title">{item.title}</span>
                <span className="item-sub">{itemSubtitle(item)}</span>
              </span>
              {item.favorite && <span className="star">★</span>}
            </li>
          ))}
          {visible.length === 0 && (
            <li className="empty">{items.length === 0 ? 'Your vault is empty.' : 'No matching items.'}</li>
          )}
        </ul>
      </section>

      <main className="detail-pane">
        {draft ? (
          <ItemForm key={draft.id || `new-${draft.type}`} initial={draft} onSave={save} onCancel={() => setDraft(null)} />
        ) : selected ? (
          <ItemDetail
            item={selected}
            onEdit={() => setDraft(selected)}
            onDelete={() => setPendingDelete(selected)}
            onToggleFavorite={() => toggleFavorite(selected)}
            onCopy={copy}
          />
        ) : (
          <div className="placeholder">
            <div className="placeholder-icon">🔐</div>
            <p>Select an item, or create a new one.</p>
            <div className="quick-add">
              {Object.entries(ITEM_TYPES).map(([id, t]) => (
                <button key={id} className="btn" onClick={() => startNew(id)}>
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {pendingDelete && (
        <Modal title="Delete item?" onClose={() => setPendingDelete(null)}>
          <p>
            “<strong>{pendingDelete.title}</strong>” will be permanently deleted. This cannot be undone.
          </p>
          <div className="modal-actions">
            <button className="btn" onClick={() => setPendingDelete(null)}>
              Cancel
            </button>
            <button className="btn danger" onClick={confirmDelete} autoFocus>
              Delete
            </button>
          </div>
        </Modal>
      )}

      {showGenerator && (
        <Modal title="Password generator" onClose={() => setShowGenerator(false)}>
          <PasswordGenerator onUse={(pw) => copy(pw, 'Password')} useLabel="Copy password" />
        </Modal>
      )}

      {showSettings && (
        <Settings
          onClose={() => setShowSettings(false)}
          autoLockMinutes={autoLockMinutes}
          onAutoLockChange={changeAutoLock}
          vault={activeVault}
          onVaultsChanged={onVaultsChanged}
          notify={notify}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
