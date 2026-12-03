'use strict';

/**
 * Encrypted vault storage.
 *
 * File format (JSON):
 *   { format, version, kdf: { name, N, r, p, salt }, iv, tag, data }
 *
 * - Key derivation: scrypt(masterPassword, salt) -> 256-bit key
 * - Encryption:     AES-256-GCM (authenticated) with a fresh random IV per save
 * - The KDF header is bound to the ciphertext as AAD, so tampering is detected.
 *
 * The derived key and decrypted items live only in the main process and are
 * wiped from memory on lock.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FORMAT = 'pm-vault';
const VERSION = 1;
const KDF_DEFAULTS = { name: 'scrypt', N: 1 << 17, r: 8, p: 1 };
const KEY_LEN = 32;
const MAXMEM = 256 * 1024 * 1024;

const ITEM_TYPES = new Set(['login', 'card', 'token', 'note']);
const MAX_FIELD_LEN = 100_000;

function deriveKey(password, saltB64, kdf) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      Buffer.from(password.normalize('NFKC'), 'utf8'),
      Buffer.from(saltB64, 'base64'),
      KEY_LEN,
      { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: MAXMEM },
      (err, key) => (err ? reject(err) : resolve(key))
    );
  });
}

function aadFor(kdf) {
  return Buffer.from(`${FORMAT}:${VERSION}:${kdf.name}:${kdf.N}:${kdf.r}:${kdf.p}:${kdf.salt}`, 'utf8');
}

function encrypt(key, kdf, plainObj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aadFor(kdf));
  const plaintext = Buffer.from(JSON.stringify(plainObj), 'utf8');
  const data = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  plaintext.fill(0);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

function decrypt(key, file) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(file.iv, 'base64'));
  decipher.setAAD(aadFor(file.kdf));
  decipher.setAuthTag(Buffer.from(file.tag, 'base64'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(file.data, 'base64')), decipher.final()]);
  const obj = JSON.parse(plaintext.toString('utf8'));
  plaintext.fill(0);
  return obj;
}

function sanitizeItem(input) {
  if (!input || typeof input !== 'object') throw new Error('Invalid item');
  if (!ITEM_TYPES.has(input.type)) throw new Error('Invalid item type');
  const title = String(input.title ?? '').trim().slice(0, 200);
  if (!title) throw new Error('Title is required');

  const fields = {};
  const rawFields = input.fields && typeof input.fields === 'object' ? input.fields : {};
  for (const [k, v] of Object.entries(rawFields)) {
    if (typeof k !== 'string' || k.length > 64 || v == null) continue;
    fields[k] = String(v).slice(0, MAX_FIELD_LEN);
  }
  return { type: input.type, title, fields, favorite: Boolean(input.favorite) };
}

class Vault {
  constructor(filePath) {
    this.filePath = filePath;
    this.key = null;
    this.kdf = null;
    this.items = null;
  }

  exists() {
    return fs.existsSync(this.filePath);
  }

  isUnlocked() {
    return this.key !== null && this.items !== null;
  }

  async create(password) {
    if (this.exists()) throw new Error('A vault already exists');
    validateMasterPassword(password);
    this.kdf = { ...KDF_DEFAULTS, salt: crypto.randomBytes(16).toString('base64') };
    this.key = await deriveKey(password, this.kdf.salt, this.kdf);
    this.items = [];
    this._save();
  }

  async unlock(password) {
    if (typeof password !== 'string' || !password) throw new Error('Master password is required');
    const file = this._readFile();
    const key = await deriveKey(password, file.kdf.salt, file.kdf);
    let payload;
    try {
      payload = decrypt(key, file);
    } catch {
      key.fill(0);
      throw new Error('Incorrect master password');
    }
    this.key = key;
    this.kdf = file.kdf;
    this.items = Array.isArray(payload.items) ? payload.items : [];
  }

  /** Check a master password without changing the vault's lock state. */
  async verifyPassword(password) {
    if (typeof password !== 'string' || !password) return false;
    const file = this._readFile();
    const key = await deriveKey(password, file.kdf.salt, file.kdf);
    try {
      decrypt(key, file);
      return true;
    } catch {
      return false;
    } finally {
      key.fill(0);
    }
  }

  lock() {
    if (this.key) this.key.fill(0);
    this.key = null;
    this.items = null;
  }

  list() {
    this._assertUnlocked();
    return structuredClone(this.items);
  }

  upsert(input) {
    this._assertUnlocked();
    const clean = sanitizeItem(input);
    const now = new Date().toISOString();
    let saved;
    const idx = input.id ? this.items.findIndex((i) => i.id === input.id) : -1;
    if (idx >= 0) {
      saved = { ...this.items[idx], ...clean, updatedAt: now };
      this.items[idx] = saved;
    } else {
      saved = { id: crypto.randomUUID(), ...clean, createdAt: now, updatedAt: now };
      this.items.push(saved);
    }
    this._save();
    return structuredClone(saved);
  }

  remove(id) {
    this._assertUnlocked();
    const before = this.items.length;
    this.items = this.items.filter((i) => i.id !== id);
    if (this.items.length === before) throw new Error('Item not found');
    this._save();
  }

  async changePassword(current, next) {
    this._assertUnlocked();
    if (typeof current !== 'string') throw new Error('Current password is required');
    const check = await deriveKey(current, this.kdf.salt, this.kdf);
    const ok = check.length === this.key.length && crypto.timingSafeEqual(check, this.key);
    check.fill(0);
    if (!ok) throw new Error('Current master password is incorrect');
    validateMasterPassword(next);

    const kdf = { ...KDF_DEFAULTS, salt: crypto.randomBytes(16).toString('base64') };
    const newKey = await deriveKey(next, kdf.salt, kdf);
    this.key.fill(0);
    this.key = newKey;
    this.kdf = kdf;
    this._save();
  }

  _assertUnlocked() {
    if (!this.isUnlocked()) throw new Error('Vault is locked');
  }

  _readFile() {
    if (!this.exists()) throw new Error('No vault found');
    const file = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    if (file.format !== FORMAT || file.version !== VERSION || !file.kdf || file.kdf.name !== 'scrypt') {
      throw new Error('Unrecognized vault file format');
    }
    return file;
  }

  _save() {
    const file = {
      format: FORMAT,
      version: VERSION,
      kdf: this.kdf,
      ...encrypt(this.key, this.kdf, { items: this.items }),
    };
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    // Atomic write: write to temp file, then rename over the original.
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(file, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }
}

function validateMasterPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) {
    throw new Error('Master password must be at least 8 characters');
  }
}

module.exports = { Vault };
