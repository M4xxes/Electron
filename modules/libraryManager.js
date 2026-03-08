/**
 * LibraryManager - Gestion de la bibliothèque de sons
 * Importation, suppression, mise à jour des sons. Copie des fichiers audio.
 */

const fs = require('fs');
const path = require('path');
const { dialog } = require('electron');
const crypto = require('crypto');

function generateId() {
  return crypto.randomBytes(8).toString('hex');
}

const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm'];
const { createDefaultSounds } = require('./defaultSounds');

class LibraryManager {
  constructor(audioPath, storageManager, mainWindow) {
    this.audioPath = audioPath;
    this.storageManager = storageManager;
    this.mainWindow = mainWindow;
    this._ensureAudioDir();
    this._loadDefaultLibraryIfEmpty();
  }

  /**
   * Charge la librairie par défaut au premier lancement (sons intégrés)
   */
  _loadDefaultLibraryIfEmpty() {
    const libraryPath = path.join(this.storageManager.dataPath, 'library.json');
    if (!fs.existsSync(libraryPath)) {
      const defaults = createDefaultSounds(this.audioPath);
      this.storageManager.saveLibrary(defaults);
    }
  }

  /**
   * Crée le répertoire audio s'il n'existe pas
   */
  _ensureAudioDir() {
    if (!fs.existsSync(this.audioPath)) {
      fs.mkdirSync(this.audioPath, { recursive: true });
    }
  }

  /**
   * Retourne la bibliothèque actuelle
   */
  getLibrary() {
    return this.storageManager.loadLibrary();
  }

  /**
   * Ouvre le dialogue d'import et copie les fichiers sélectionnés
   * @returns {Object} { success, library, error?, added? }
   */
  async importSounds() {
    if (!this.mainWindow) {
      return { success: false, error: 'Fenêtre non disponible' };
    }

    const result = await dialog.showOpenDialog(this.mainWindow, {
      title: 'Importer des sons',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac'] },
        { name: 'Tous', extensions: ['*'] }
      ]
    });

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }

    const library = this.storageManager.loadLibrary();
    const added = [];

    try {
      for (const sourcePath of result.filePaths) {
        const ext = path.extname(sourcePath).toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(ext)) continue;

        const id = generateId();
        const fileName = `${id}${ext}`;
        const destPath = path.join(this.audioPath, fileName);

        fs.copyFileSync(sourcePath, destPath);
        const baseName = path.basename(sourcePath, ext);

        const sound = {
          id,
          name: baseName,
          fileName,
          category: 'Sans catégorie',
          shortcut: null,
          createdAt: Date.now()
        };

        library.push(sound);
        added.push(sound);
      }

      this.storageManager.saveLibrary(library);
      return { success: true, library, added };
    } catch (err) {
      console.error('Erreur import:', err);
      return { success: false, error: err.message, library: this.storageManager.loadLibrary() };
    }
  }

  /**
   * Ouvre le dialogue d'import pour un soundboard externe (fichiers .mp3 uniquement)
   * @param {string} [categoryName='Soundboard externe'] - Catégorie assignée aux sons importés
   * @returns {Object} { success, library, error?, added? }
   */
  async importExternalSoundboard(categoryName = 'Soundboard externe') {
    if (!this.mainWindow) {
      return { success: false, error: 'Fenêtre non disponible' };
    }

    const result = await dialog.showOpenDialog(this.mainWindow, {
      title: 'Importer un soundboard externe (.mp3)',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'MP3', extensions: ['mp3'] },
        { name: 'Tous', extensions: ['*'] }
      ]
    });

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }

    const library = this.storageManager.loadLibrary();
    const added = [];
    const category = (categoryName && categoryName.trim()) || 'Soundboard externe';

    try {
      for (const sourcePath of result.filePaths) {
        const ext = path.extname(sourcePath).toLowerCase();
        if (ext !== '.mp3') continue;

        const id = generateId();
        const fileName = `${id}${ext}`;
        const destPath = path.join(this.audioPath, fileName);

        fs.copyFileSync(sourcePath, destPath);
        const baseName = path.basename(sourcePath, ext);

        const sound = {
          id,
          name: baseName,
          fileName,
          category,
          shortcut: null,
          createdAt: Date.now()
        };

        library.push(sound);
        added.push(sound);
      }

      this.storageManager.saveLibrary(library);
      return { success: true, library, added };
    } catch (err) {
      console.error('Erreur import soundboard externe:', err);
      return { success: false, error: err.message, library: this.storageManager.loadLibrary() };
    }
  }

  /**
   * Importe des sons à partir de chemins de fichiers (ex: drag & drop)
   * @param {string[]} filePaths
   * @returns {Object} { success, library, added? }
   */
  importFromPaths(filePaths) {
    if (!filePaths || !filePaths.length) return { success: false, library: this.getLibrary() };
    const library = this.storageManager.loadLibrary();
    const added = [];
    try {
      for (const sourcePath of filePaths) {
        const ext = path.extname(sourcePath).toLowerCase();
        if (!ALLOWED_EXTENSIONS.includes(ext)) continue;
        const id = generateId();
        const fileName = `${id}${ext}`;
        const destPath = path.join(this.audioPath, fileName);
        fs.copyFileSync(sourcePath, destPath);
        const baseName = path.basename(sourcePath, ext);
        const sound = {
          id,
          name: baseName,
          fileName,
          category: 'Sans catégorie',
          shortcut: null,
          createdAt: Date.now()
        };
        library.push(sound);
        added.push(sound);
      }
      this.storageManager.saveLibrary(library);
      return { success: true, library, added };
    } catch (err) {
      console.error('Erreur import paths:', err);
      return { success: false, error: err.message, library: this.storageManager.loadLibrary() };
    }
  }

  /**
   * Supprime un son de la bibliothèque et du disque
   * @param {string} soundId
   * @returns {Object} { success, library }
   */
  deleteSound(soundId) {
    const library = this.storageManager.loadLibrary();
    const sound = library.find((s) => s.id === soundId);
    if (!sound) {
      return { success: false, library };
    }

    const filePath = path.join(this.audioPath, sound.fileName);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      console.error('Erreur suppression fichier:', err);
    }

    const newLibrary = library.filter((s) => s.id !== soundId);
    this.storageManager.saveLibrary(newLibrary);
    return { success: true, library: newLibrary };
  }

  /**
   * Retourne l'URL file:// du son pour la lecture dans le renderer
   * @param {string} soundId
   * @returns {string|null}
   */
  getSoundPath(soundId) {
    const library = this.storageManager.loadLibrary();
    const sound = library.find((s) => s.id === soundId);
    if (!sound) return null;

    const filePath = path.join(this.audioPath, sound.fileName);
    if (!fs.existsSync(filePath)) return null;

    return pathToFileURL(filePath);
  }

  /**
   * Sauvegarde un enregistrement micro (buffer) et l'ajoute à la bibliothèque
   * @param {Buffer} audioBuffer - Données audio (webm)
   * @param {string} name - Nom du son
   * @returns {Object} { success, library, sound? }
   */
  saveRecording(audioBuffer, name) {
    const library = this.storageManager.loadLibrary();
    const id = generateId();
    const ext = '.webm';
    const fileName = `${id}${ext}`;
    const destPath = path.join(this.audioPath, fileName);

    try {
      fs.writeFileSync(destPath, audioBuffer);
      const sound = {
        id,
        name: name || `Enregistrement ${new Date().toLocaleTimeString()}`,
        fileName,
        category: 'Micro',
        shortcut: null,
        createdAt: Date.now()
      };
      library.push(sound);
      this.storageManager.saveLibrary(library);
      return { success: true, library, sound };
    } catch (err) {
      console.error('Erreur sauvegarde enregistrement:', err);
      return { success: false, error: err.message, library };
    }
  }

  /**
   * Met à jour les métadonnées d'un son (nom, catégorie, shortcut)
   */
  updateSound(soundId, updates) {
    const library = this.storageManager.loadLibrary();
    const index = library.findIndex((s) => s.id === soundId);
    if (index === -1) return { success: false, library };

    library[index] = { ...library[index], ...updates };
    this.storageManager.saveLibrary(library);
    return { success: true, library, sound: library[index] };
  }
}

/**
 * Convertit un chemin fichier en URL file://
 */
function pathToFileURL(filePath) {
  const isWindows = process.platform === 'win32';
  let urlPath = filePath.replace(/\\/g, '/');
  if (isWindows && !urlPath.startsWith('/')) {
    urlPath = '/' + urlPath;
  }
  return 'file://' + urlPath;
}

module.exports = LibraryManager;
