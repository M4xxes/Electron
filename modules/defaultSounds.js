/**
 * DefaultSounds - Génère des sons par défaut (librairie intégrée)
 * Crée des WAV minimalistes : beep, clic, succès, erreur, notification.
 */

const crypto = require('crypto');

/**
 * Génère un fichier WAV minimal (8-bit mono)
 * @param {number} sampleRate - Fréquence d'échantillonnage
 * @param {number} freq - Fréquence du ton (Hz)
 * @param {number} duration - Durée en secondes
 * @param {string} waveType - 'sine' | 'square' | 'sawtooth'
 */
function generateTone(sampleRate, freq, duration, waveType = 'sine') {
  const numSamples = Math.floor(sampleRate * duration);
  const buffer = Buffer.alloc(44 + numSamples);
  let offset = 0;

  const write = (data) => {
    data.copy(buffer, offset);
    offset += data.length;
  };

  const sampleToByte = (s) => Math.max(0, Math.min(255, Math.floor((s + 1) * 127.5)));

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    if (waveType === 'sine') {
      sample = Math.sin(2 * Math.PI * freq * t);
    } else if (waveType === 'square') {
      sample = Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1;
    } else if (waveType === 'sawtooth') {
      sample = 2 * (t * freq - Math.floor(t * freq + 0.5));
    }
    const env = i < numSamples * 0.1 ? i / (numSamples * 0.1) : (i > numSamples * 0.9 ? (numSamples - i) / (numSamples * 0.1) : 1);
    buffer[44 + i] = sampleToByte(sample * env * 0.3);
  }

  const dataSize = numSamples;
  const fileSize = 36 + dataSize;

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(fileSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  return buffer;
}

/**
 * Retourne les définitions des sons par défaut
 */
function getDefaultSounds() {
  const sr = 8000;
  return [
    { name: 'Beep', category: 'Système', freq: 440, duration: 0.15, wave: 'sine' },
    { name: 'Clic', category: 'Système', freq: 1200, duration: 0.05, wave: 'sine' },
    { name: 'Succès', category: 'Système', freq: 523, duration: 0.1, wave: 'sine' },
    { name: 'Erreur', category: 'Système', freq: 200, duration: 0.2, wave: 'sawtooth' },
    { name: 'Notification', category: 'Système', freq: 880, duration: 0.08, wave: 'sine' }
  ];
}

/**
 * Génère tous les sons par défaut et retourne { id, name, fileName, category, ... }
 */
function createDefaultSounds(audioPath) {
  const sounds = [];
  const defs = getDefaultSounds();

  for (const def of defs) {
    const id = crypto.randomBytes(8).toString('hex');
    const wav = generateTone(8000, def.freq, def.duration, def.wave);
    const fileName = `${id}.wav`;
    const filePath = require('path').join(audioPath, fileName);
    require('fs').writeFileSync(filePath, wav);

    sounds.push({
      id,
      name: def.name,
      fileName,
      category: def.category,
      shortcut: null,
      createdAt: Date.now(),
      builtin: true
    });
  }

  return sounds;
}

module.exports = { createDefaultSounds, getDefaultSounds };
