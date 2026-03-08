/**
 * StorageManager - Gestion du stockage local
 * Sauvegarde et charge la bibliothèque et les préférences dans library.json
 */

const fs = require('fs');
const path = require('path');

const LIBRARY_FILE = 'library.json';
const CONFIG_FILE = 'config.json';

class StorageManager {
  constructor(dataPath) {
    this.dataPath = dataPath;
    this.libraryPath = path.join(dataPath, LIBRARY_FILE);
    this.configPath = path.join(dataPath, CONFIG_FILE);
    this._ensureDataDir();
  }

  /**
   * Crée le répertoire data s'il n'existe pas
   */
  _ensureDataDir() {
    if (!fs.existsSync(this.dataPath)) {
      fs.mkdirSync(this.dataPath, { recursive: true });
    }
  }

  /**
   * Charge la bibliothèque depuis le fichier JSON
   * @returns {Array} Liste des sons
   */
  loadLibrary() {
    try {
      if (fs.existsSync(this.libraryPath)) {
        const data = fs.readFileSync(this.libraryPath, 'utf8');
        return JSON.parse(data);
      }
    } catch (err) {
      console.error('Erreur chargement library:', err);
    }
    return [];
  }

  /**
   * Sauvegarde la bibliothèque dans le fichier JSON
   * @param {Array} library - Liste des sons
   */
  saveLibrary(library) {
    try {
      this._ensureDataDir();
      fs.writeFileSync(this.libraryPath, JSON.stringify(library, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('Erreur sauvegarde library:', err);
      return false;
    }
  }

  /**
   * Charge la configuration (thème, volume)
   */
  _loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        return JSON.parse(data);
      }
    } catch (err) {
      console.error('Erreur chargement config:', err);
    }
    return { theme: 'dark', volume: 1 };
  }

  /**
   * Sauvegarde la configuration
   */
  _saveConfig(config) {
    try {
      this._ensureDataDir();
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('Erreur sauvegarde config:', err);
      return false;
    }
  }

  getTheme() {
    return this._loadConfig().theme || 'dark';
  }

  setTheme(theme) {
    const config = this._loadConfig();
    config.theme = theme;
    this._saveConfig(config);
  }

  getVolume() {
    return this._loadConfig().volume ?? 1;
  }

  setVolume(volume) {
    const config = this._loadConfig();
    config.volume = Math.max(0, Math.min(1, volume));
    this._saveConfig(config);
  }

  /** ID du périphérique de sortie audio (câble virtuel = micro) ou null pour défaut */
  getAudioOutputId() {
    return this._loadConfig().audioOutputId ?? null;
  }

  setAudioOutputId(deviceId) {
    const config = this._loadConfig();
    config.audioOutputId = deviceId || null;
    this._saveConfig(config);
  }

  /** ID du micro (entrée audio) sélectionné ou null pour défaut */
  getAudioInputId() {
    return this._loadConfig().audioInputId ?? null;
  }

  setAudioInputId(deviceId) {
    const config = this._loadConfig();
    config.audioInputId = deviceId || null;
    this._saveConfig(config);
  }
}

module.exports = StorageManager;
