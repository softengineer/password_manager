'use strict';

const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, ...args) {
  const res = await ipcRenderer.invoke(channel, ...args);
  if (!res || !res.ok) throw new Error((res && res.error) || 'Unknown error');
  return res.data;
}

// The renderer only gets this narrow API — never the key, never Node.
contextBridge.exposeInMainWorld('vault', {
  // Vault management
  status: () => call('vault:status'),
  createVault: (opts) => call('vaults:create', opts),
  unlockVault: (id, password) => call('vaults:unlock', id, password),
  selectVault: (id) => call('vaults:select', id),
  updateVault: (id, changes) => call('vaults:update', id, changes),
  deleteVault: (id, password) => call('vaults:delete', id, password),
  lockAll: () => call('vaults:lockAll'),

  // Items in the active vault
  list: () => call('vault:list'),
  save: (item) => call('vault:save', item),
  remove: (id) => call('vault:delete', id),
  changePassword: (current, next) => call('vault:changePassword', current, next),

  copy: (text) => call('clipboard:copy', text),
  openExternal: (url) => call('shell:openExternal', url),
  onLocked: (cb) => {
    const listener = () => cb();
    ipcRenderer.on('vault:locked', listener);
    return () => ipcRenderer.removeListener('vault:locked', listener);
  },
});
