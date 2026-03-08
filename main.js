/**
 * Soundboard Studio - Main Process
 * Point d'entrée Electron, création de la fenêtre et initialisation des modules.
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const StorageManager = require('./modules/storageManager');
const LibraryManager = require('./modules/libraryManager');
const ShortcutManager = require('./modules/shortcutManager');

let mainWindow = null;
let storageManager = null;
let libraryManager = null;
let shortcutManager = null;

/**
 * Crée la fenêtre principale de l'application
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    },
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    shortcutManager.unregisterAll();
    mainWindow = null;
  });
}

/**
 * Initialise les modules et enregistre les handlers IPC
 */
function setupModules() {
  const userDataPath = app.getPath('userData');
  const audioPath = path.join(userDataPath, 'audio');
  const dataPath = path.join(userDataPath, 'data');

  storageManager = new StorageManager(dataPath);
  libraryManager = new LibraryManager(audioPath, storageManager, mainWindow);
  shortcutManager = new ShortcutManager(libraryManager);

  registerIPCHandlers();
}

/**
 * Enregistre tous les handlers IPC pour la communication avec le renderer
 */
function registerIPCHandlers() {
  // --- LIBRAIRIE ---
  ipcMain.handle('sound:list', async () => {
    return libraryManager.getLibrary();
  });

  ipcMain.handle('sound:import', async () => {
    return libraryManager.importSounds();
  });

  ipcMain.handle('sound:importPaths', async (_event, filePaths) => {
    return libraryManager.importFromPaths(filePaths);
  });

  ipcMain.handle('sound:importExternalSoundboard', async (_event, categoryName) => {
    return libraryManager.importExternalSoundboard(categoryName);
  });

  ipcMain.handle('sound:recordSave', async (_event, buffer, name) => {
    const nodeBuffer = Buffer.from(buffer);
    return libraryManager.saveRecording(nodeBuffer, name);
  });

  ipcMain.handle('sound:delete', async (_event, soundId) => {
    return libraryManager.deleteSound(soundId);
  });

  ipcMain.handle('sound:getPath', async (_event, soundId) => {
    return libraryManager.getSoundPath(soundId);
  });

  ipcMain.handle('sound:update', async (_event, soundId, updates) => {
    return libraryManager.updateSound(soundId, updates);
  });

  // --- RACCOURCIS ---
  ipcMain.handle('shortcut:set', async (_event, soundId, accelerator) => {
    return shortcutManager.setShortcut(soundId, accelerator);
  });

  ipcMain.handle('shortcut:remove', async (_event, soundId) => {
    return shortcutManager.removeShortcut(soundId);
  });

  ipcMain.handle('shortcut:getAll', async () => {
    return shortcutManager.getAllShortcuts();
  });

  // --- CONFIG ---
  ipcMain.handle('config:getTheme', async () => {
    return storageManager.getTheme();
  });

  ipcMain.handle('config:setTheme', async (_event, theme) => {
    storageManager.setTheme(theme);
    return theme;
  });

  ipcMain.handle('config:getVolume', async () => {
    return storageManager.getVolume();
  });

  ipcMain.handle('config:setVolume', async (_event, volume) => {
    storageManager.setVolume(volume);
    return volume;
  });

  ipcMain.handle('config:getAudioOutputId', async () => {
    return storageManager.getAudioOutputId();
  });

  ipcMain.handle('config:setAudioOutputId', async (_event, deviceId) => {
    storageManager.setAudioOutputId(deviceId);
    return deviceId;
  });

  ipcMain.handle('config:getAudioInputId', async () => {
    return storageManager.getAudioInputId();
  });

  ipcMain.handle('config:setAudioInputId', async (_event, deviceId) => {
    storageManager.setAudioInputId(deviceId);
    return deviceId;
  });
}

app.whenReady().then(() => {
  createWindow();
  setupModules();
  shortcutManager.registerAll();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      setupModules();
      shortcutManager.registerAll();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
