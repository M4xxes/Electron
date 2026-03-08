/**
 * AudioManager - Gestion de la lecture audio côté renderer
 * Utilise l'API HTML5 Audio. Gère play, stop, chevauchement, volume.
 */

(function (global) {
  let currentAudio = null;
  let volume = 1;
  /** Périphérique de sortie (deviceId) pour faire sortir le son vers un câble virtuel / micro */
  let outputSinkId = null;
  const playingCallbacks = new Set();

  /**
   * Définit le périphérique de sortie (ex. câble virtuel BlackHole pour Discord/OBS).
   * @param {string|null} deviceId - deviceId ou 'default' ou null = sortie système par défaut
   */
  function setOutputDevice(deviceId) {
    outputSinkId = deviceId && deviceId !== 'default' ? deviceId : null;
  }

  /**
   * Joue un son à partir de son URL (file://)
   * @param {string} url - URL du fichier audio
   * @returns {Promise<boolean>}
   */
  function play(url) {
    stop();
    return new Promise(async (resolve) => {
      const audio = new Audio(url);
      audio.volume = volume;
      currentAudio = audio;

      const tryPlay = () => {
        audio.play().then(() => {
          notifyPlaying(url);
          resolve(true);
        }).catch((err) => {
          console.error('Erreur lecture:', err);
          currentAudio = null;
          resolve(false);
        });
      };

      audio.oncanplaythrough = async () => {
        if (outputSinkId && typeof audio.setSinkId === 'function') {
          try {
            await audio.setSinkId(outputSinkId);
          } catch (err) {
            console.warn('setSinkId (sortie micro):', err);
          }
        }
        tryPlay();
      };

      audio.onended = () => {
        currentAudio = null;
        notifyPlaying(null);
      };

      audio.onplay = () => notifyPlaying(url);

      audio.onerror = (e) => {
        console.error('Erreur audio:', e);
        currentAudio = null;
        notifyPlaying(null);
        resolve(false);
      };
    });
  }

  /**
   * Arrête la lecture en cours
   */
  function stop() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
      notifyPlaying(null);
    }
  }

  /**
   * Définit le volume global (0-1)
   */
  function setVolume(val) {
    volume = Math.max(0, Math.min(1, val));
    if (currentAudio) {
      currentAudio.volume = volume;
    }
  }

  /**
   * Retourne l'URL du son actuellement en lecture (ou null)
   */
  function getCurrentlyPlaying() {
    return currentAudio ? currentAudio.src : null;
  }

  /**
   * S'abonner aux changements d'état de lecture (pour indicateur visuel)
   */
  function onPlayingChange(callback) {
    playingCallbacks.add(callback);
    return () => playingCallbacks.delete(callback);
  }

  function notifyPlaying(url) {
    playingCallbacks.forEach((cb) => cb(url));
  }

  global.AudioManager = {
    play,
    stop,
    setVolume,
    setOutputDevice,
    getCurrentlyPlaying,
    onPlayingChange
  };
})(typeof window !== 'undefined' ? window : this);
