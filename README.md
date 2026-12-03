# Password Manager

A personal, offline, encrypted password manager built with **Electron + React + Vite**.

Stores four kinds of items, with create / view / edit / delete for each:

| Type | Fields |
|---|---|
| 🔑 Login | username, password (with generator + strength meter), website, notes |
| 💳 Credit card | cardholder, number (Luhn check), expiry, CVV, PIN, issuer, notes |
| 🎫 Token / API key | service, token, secret, expiry date (shows "Expired"), notes |
| 📝 Secure note | free text |

**Multiple vaults:** keep separate vaults (e.g. *Personal*, *Company*), each with its own master password and color. Switch from the dropdown at the top of the sidebar; vaults you've already unlocked switch instantly, locked ones ask for their password. Rename, recolor or delete a vault in Settings.

Also: search, favorites, category filters, password generator, copy-to-clipboard (auto-clears after 30 s), auto-lock on inactivity / screen lock / sleep, change master password.

## Getting started

```bash
npm install
npm run dev      # Vite dev server + Electron with hot reload
npm start        # build renderer and run Electron against the production bundle
npm run dist     # build installers into ./release (Windows: NSIS installer + portable exe)
```

### Install as a normal Windows app

`npm run dist` produces `release\Password Manager Setup 1.0.0.exe`. Run it to install; it adds a
Start-menu entry and a desktop shortcut. The installer is unsigned, so Windows SmartScreen may show
"Windows protected your PC". Click **More info → Run anyway**. After code changes, run `npm run dist`
again and re-run the installer to update. Your vaults (in `%APPDATA%\password-manager`) are kept
across reinstalls and uninstalls.

Shortcuts: `Ctrl+F` search · `Ctrl+N` new login · `Ctrl+L` lock.

## Security design

- **Encryption:** AES-256-GCM, fresh random IV on every save, KDF header bound as authenticated data.
- **Key derivation:** scrypt (N=2^17, r=8, p=1) with a random 16-byte salt.
- **Process isolation:** all crypto and file I/O live in the Electron main process (`electron/vault.cjs`). The renderer runs with `contextIsolation`, `sandbox`, no Node integration, and a strict CSP in production. It reaches the vault only through a narrow IPC API (`electron/preload.cjs`) and never sees the key.
- **Locking:** the key is zeroed and decrypted items are dropped on lock.
- **Storage:** one encrypted file per vault in `%APPDATA%\password-manager\vaults\` (`<id>.vault.json`), plus `index.json` holding vault names and colors (labels only, not encrypted). Files are written atomically. **Back them up.** Without its master password a vault cannot be recovered. A vault file copied into that folder is picked up on next start as "Recovered vault N".
- **Multiple vaults:** *Lock* locks all vaults; auto-lock, screen lock and sleep do too.

## Project layout

```
electron/
  main.cjs       window, IPC handlers, clipboard clearing, auto-lock on sleep
  preload.cjs    safe bridge exposed as window.vault
  vault.cjs      one encrypted vault file (scrypt + AES-256-GCM)
  vaults.cjs     multi-vault manager: index, create/unlock/switch/rename/delete, migration
src/
  App.jsx        setup → unlock → vault flow
  itemTypes.js   field definitions per item type
  components/    Vault, ItemDetail, ItemForm, PasswordGenerator, Settings, ...
  utils/password.js  generator and strength estimate
```
