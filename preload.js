/**
 * Soundboard Studio - Preload Script
 * Bridge sécurisé exposant une API limitée au renderer via contextBridge.
 * Aucun accès direct à Node.js ou fs.
 */

const { contextBridge, ipcRenderer } = require('electron');

const VALID_INVOKE_CHANNELS = [
  'sound:list',
  'sound:import',
  'sound:importPaths',
  'sound:importExternalSoundboard',
  'sound:recordSave',
  'sound:delete',
  'sound:getPath',
  'sound:update',
  'shortcut:set',
  'shortcut:remove',
  'shortcut:getAll',
  'config:getTheme',
  'config:setTheme',
  'config:getVolume',
  'config:setVolume',
  'config:getAudioOutputId',
  'config:setAudioOutputId',
  'config:getAudioInputId',
  'config:setAudioInputId'
];

const VALID_ON_CHANNELS = ['shortcut:trigger'];

function invoke(channel, ...args) {
  if (!VALID_INVOKE_CHANNELS.includes(channel)) {
    throw new Error(`Invalid IPC channel: ${channel}`);
  }
  return ipcRenderer.invoke(channel, ...args);
}

function on(channel, listener) {
  if (!VALID_ON_CHANNELS.includes(channel)) {
    throw new Error(`Invalid IPC channel (on): ${channel}`);
  }
  ipcRenderer.on(channel, (_event, ...args) => listener(...args));
}

contextBridge.exposeInMainWorld('soundboardApi', {
  sound: {
    list: () => invoke('sound:list'),
    import: () => invoke('sound:import'),
    importPaths: (paths) => invoke('sound:importPaths', paths),
    importExternalSoundboard: (categoryName) => invoke('sound:importExternalSoundboard', categoryName),
    recordSave: (buffer, name) => invoke('sound:recordSave', buffer, name),
    delete: (soundId) => invoke('sound:delete', soundId),
    getPath: (soundId) => invoke('sound:getPath', soundId),
    update: (soundId, updates) => invoke('sound:update', soundId, updates)
  },
  shortcut: {
    set: (soundId, accelerator) => invoke('shortcut:set', soundId, accelerator),
    remove: (soundId) => invoke('shortcut:remove', soundId),
    getAll: () => invoke('shortcut:getAll')
  },
  config: {
    getTheme: () => invoke('config:getTheme'),
    setTheme: (theme) => invoke('config:setTheme', theme),
    getVolume: () => invoke('config:getVolume'),
    setVolume: (volume) => invoke('config:setVolume', volume),
    getAudioOutputId: () => invoke('config:getAudioOutputId'),
    setAudioOutputId: (deviceId) => invoke('config:setAudioOutputId', deviceId),
    getAudioInputId: () => invoke('config:getAudioInputId'),
    setAudioInputId: (deviceId) => invoke('config:setAudioInputId', deviceId)
  },
  onShortcutTrigger: (listener) => on('shortcut:trigger', listener)
});
