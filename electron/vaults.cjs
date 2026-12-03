'use strict';

/**
 * Manages multiple independent vaults (e.g. "Personal", "Company").
 *
 * Layout in <userData>/vaults/:
 *   index.json            { vaults: [{ id, name, color, createdAt }], lastUsedId }
 *   <id>.vault.json       one encrypted vault per file, each with its own master password
 *
 * Vault names/colors live in index.json unencrypted (they are labels, not secrets).
 * Several vaults can be unlocked at once; exactly one is "active" for item operations.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Vault } = require('./vault.cjs');

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_COLOR = '#5b8cff';
const FILE_SUFFIX = '.vault.json';

function cleanName(name) {
  const n = String(name ?? '').trim().slice(0, 50);
  if (!n) throw new Error('Vault name is required');
  return n;
}

function cleanColor(color) {
  return COLOR_RE.test(String(color)) ? color : DEFAULT_COLOR;
}

class VaultManager {
  constructor(userDataDir) {
    this.dir = path.join(userDataDir, 'vaults');
    this.indexPath = path.join(this.dir, 'index.json');
    this.vaults = new Map(); // id -> Vault instance
    this.activeId = null;
    this.index = this._loadIndex(userDataDir);
  }

  // ---------- queries ----------

  status() {
    return {
      vaults: this.index.vaults.map((v) => ({
        ...v,
        unlocked: Boolean(this.vaults.get(v.id)?.isUnlocked()),
        path: this._file(v.id),
      })),
      activeId: this.hasActive() ? this.activeId : null,
      lastUsedId: this.index.lastUsedId,
    };
  }

  hasActive() {
    const v = this.activeId && this.vaults.get(this.activeId);
    return Boolean(v && v.isUnlocked());
  }

  /** The currently active, unlocked vault. */
  active() {
    if (!this.hasActive()) throw new Error('Vault is locked');
    return this.vaults.get(this.activeId);
  }

  anyUnlocked() {
    return [...this.vaults.values()].some((v) => v.isUnlocked());
  }

  // ---------- commands ----------

  async create({ name, color, password } = {}) {
    name = cleanName(name);
    this._assertUniqueName(name);
    const id = crypto.randomUUID();
    const vault = new Vault(this._file(id));
    await vault.create(password);
    this.vaults.set(id, vault);
    this.index.vaults.push({ id, name, color: cleanColor(color), createdAt: new Date().toISOString() });
    this._activate(id);
    return id;
  }

  async unlock(id, password) {
    const vault = this._get(id);
    if (!vault.isUnlocked()) await vault.unlock(password);
    this._activate(id);
  }

  select(id) {
    const vault = this._get(id);
    if (!vault.isUnlocked()) throw new Error('Vault is locked');
    this._activate(id);
  }

  update(id, { name, color } = {}) {
    const meta = this._meta(id);
    if (name !== undefined) {
      const n = cleanName(name);
      this._assertUniqueName(n, id);
      meta.name = n;
    }
    if (color !== undefined) meta.color = cleanColor(color);
    this._saveIndex();
  }

  async remove(id, password) {
    const vault = this._get(id);
    if (!(await vault.verifyPassword(password))) throw new Error('Incorrect master password');
    vault.lock();
    fs.unlinkSync(this._file(id));
    this.vaults.delete(id);
    this.index.vaults = this.index.vaults.filter((v) => v.id !== id);
    if (this.activeId === id) this.activeId = null;
    if (this.index.lastUsedId === id) this.index.lastUsedId = this.index.vaults[0]?.id ?? null;
    this._saveIndex();
  }

  lockAll() {
    for (const v of this.vaults.values()) v.lock();
    this.activeId = null;
  }

  // ---------- internals ----------

  _file(id) {
    if (!ID_RE.test(String(id))) throw new Error('Invalid vault id');
    return path.join(this.dir, `${id}${FILE_SUFFIX}`);
  }

  _meta(id) {
    const meta = this.index.vaults.find((v) => v.id === id);
    if (!meta) throw new Error('Vault not found');
    return meta;
  }

  _get(id) {
    this._meta(id);
    let vault = this.vaults.get(id);
    if (!vault) {
      vault = new Vault(this._file(id));
      this.vaults.set(id, vault);
    }
    return vault;
  }

  _assertUniqueName(name, exceptId) {
    const lower = name.toLowerCase();
    if (this.index.vaults.some((v) => v.id !== exceptId && v.name.toLowerCase() === lower)) {
      throw new Error(`A vault named “${name}” already exists`);
    }
  }

  _activate(id) {
    this.activeId = id;
    this.index.lastUsedId = id;
    this._saveIndex();
  }

  _loadIndex(userDataDir) {
    fs.mkdirSync(this.dir, { recursive: true });

    let index = { vaults: [], lastUsedId: null };
    let dirty = false;
    if (fs.existsSync(this.indexPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.indexPath, 'utf8'));
        if (Array.isArray(raw.vaults)) {
          index.vaults = raw.vaults.filter((v) => v && ID_RE.test(v.id));
          index.lastUsedId = raw.lastUsedId ?? null;
        }
      } catch {
        dirty = true; // corrupted index: rebuilt from files below
      }
    }

    // Migrate the single-vault layout from v1 (<userData>/vault.json).
    const legacy = path.join(userDataDir, 'vault.json');
    if (fs.existsSync(legacy)) {
      const id = crypto.randomUUID();
      fs.renameSync(legacy, path.join(this.dir, `${id}${FILE_SUFFIX}`));
      const name = index.vaults.some((v) => v.name === 'Personal') ? 'Personal (migrated)' : 'Personal';
      index.vaults.push({ id, name, color: DEFAULT_COLOR, createdAt: new Date().toISOString() });
      index.lastUsedId = index.lastUsedId || id;
      dirty = true;
    }

    // Drop entries whose file is gone; adopt vault files that aren't listed (e.g. restored backups).
    const onDisk = new Set(
      fs
        .readdirSync(this.dir)
        .filter((f) => f.endsWith(FILE_SUFFIX))
        .map((f) => f.slice(0, -FILE_SUFFIX.length))
        .filter((id) => ID_RE.test(id))
    );
    const before = index.vaults.length;
    index.vaults = index.vaults.filter((v) => onDisk.has(v.id));
    if (index.vaults.length !== before) dirty = true;
    let n = 1;
    for (const id of onDisk) {
      if (!index.vaults.some((v) => v.id === id)) {
        while (index.vaults.some((v) => v.name === `Recovered vault ${n}`)) n++;
        index.vaults.push({ id, name: `Recovered vault ${n}`, color: '#8b92a5', createdAt: new Date().toISOString() });
        dirty = true;
      }
    }
    if (index.lastUsedId && !index.vaults.some((v) => v.id === index.lastUsedId)) {
      index.lastUsedId = index.vaults[0]?.id ?? null;
      dirty = true;
    }

    this.index = index;
    if (dirty) this._saveIndex();
    return index;
  }

  _saveIndex() {
    const tmp = `${this.indexPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.index, null, 2), 'utf8');
    fs.renameSync(tmp, this.indexPath);
  }
}

module.exports = { VaultManager };
