/**
 * ShortcutManager - Gestion des raccourcis clavier globaux
 * Enregistre/désenregistre les raccourcis via globalShortcut d'Electron.
 * Lorsqu'un raccourci est déclenché, envoie un message au renderer pour jouer le son.
 */

const { globalShortcut, BrowserWindow } = require('electron');

class ShortcutManager {
  constructor(libraryManager) {
    this.libraryManager = libraryManager;
    this.registered = new Map(); // soundId -> accelerator
  }

  /**
   * Enregistre tous les raccourcis depuis la bibliothèque
   */
  registerAll() {
    this.unregisterAll();
    const library = this.libraryManager.getLibrary();
    for (const sound of library) {
      if (sound.shortcut) {
        this._register(sound.id, sound.shortcut);
      }
    }
  }

  /**
   * Enregistre un raccourci pour un son
   * @param {string} soundId
   * @param {string} accelerator - ex: "CommandOrControl+Shift+1"
   * @returns {Object} { success, error? }
   */
  setShortcut(soundId, accelerator) {
    if (!accelerator || !accelerator.trim()) {
      this.removeShortcut(soundId);
      return { success: true };
    }

    const acc = this._normalizeAccelerator(accelerator.trim());

    // Vérifier si le raccourci n'est pas déjà pris par un autre son
    for (const [id, a] of this.registered) {
      if (id !== soundId && a === acc) {
        return { success: false, error: 'Raccourci déjà utilisé' };
      }
    }

    // Retirer l'ancien raccourci s'il existe
    this.removeShortcut(soundId);

    const success = this._register(soundId, acc);
    if (success) {
      this.libraryManager.updateSound(soundId, { shortcut: acc });
    }
    return { success };
  }

  /**
   * Supprime le raccourci d'un son
   */
  removeShortcut(soundId) {
    const acc = this.registered.get(soundId);
    if (acc) {
      try {
        globalShortcut.unregister(acc);
      } catch (e) {}
      this.registered.delete(soundId);
    }
    this.libraryManager.updateSound(soundId, { shortcut: null });
    return { success: true };
  }

  /**
   * Retourne tous les raccourcis enregistrés
   */
  getAllShortcuts() {
    const library = this.libraryManager.getLibrary();
    const map = {};
    for (const sound of library) {
      if (sound.shortcut) {
        map[sound.id] = sound.shortcut;
      }
    }
    return map;
  }

  /**
   * Enregistre un raccourci auprès d'Electron
   */
  _register(soundId, accelerator) {
    try {
      globalShortcut.unregister(accelerator);
    } catch (e) {}

    try {
      globalShortcut.register(accelerator, () => {
        this._triggerSound(soundId);
      });
      this.registered.set(soundId, accelerator);
      return true;
    } catch (err) {
      console.error('Erreur enregistrement shortcut:', err);
      return false;
    }
  }

  /**
   * Notifie le renderer de jouer le son (via webContents)
   */
  _triggerSound(soundId) {
    const wins = BrowserWindow.getAllWindows();
    for (const win of wins) {
      if (win.webContents && !win.isDestroyed()) {
        win.webContents.send('shortcut:trigger', soundId);
      }
    }
  }

  /**
   * Normalise le format du raccourci pour Electron
   */
  _normalizeAccelerator(acc) {
    return acc
      .replace(/ctrl/g, 'Control')
      .replace(/cmd/g, 'Command')
      .replace(/alt/g, 'Alt')
      .replace(/shift/g, 'Shift')
      .replace(/meta/g, 'CommandOrControl');
  }

  /**
   * Désenregistre tous les raccourcis
   */
  unregisterAll() {
    for (const [soundId, acc] of this.registered) {
      try {
        globalShortcut.unregister(acc);
      } catch (e) {}
    }
    this.registered.clear();
  }
}

module.exports = ShortcutManager;
