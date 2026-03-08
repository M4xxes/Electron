/**
 * Soundboard Studio - Renderer Process
 * Gestion de l'interface, interactions utilisateur, lecture audio.
 */

(function () {
  const api = window.soundboardApi;
  const grid = document.getElementById('sounds-grid');
  const emptyState = document.getElementById('empty-state');
  const soundCount = document.getElementById('sound-count');
  const searchInput = document.getElementById('search-input');
  const categoryFilter = document.getElementById('category-filter');
  const volumeSlider = document.getElementById('volume-slider');
  const outputDeviceSelect = document.getElementById('output-device');
  const inputDeviceSelect = document.getElementById('input-device');
  const btnAdd = document.getElementById('btn-add');
  const btnRecord = document.getElementById('btn-record');
  const btnTheme = document.getElementById('btn-theme');
  const modal = document.getElementById('modal-shortcut');
  const modalSoundName = document.getElementById('modal-sound-name');
  const shortcutInput = document.getElementById('shortcut-input');
  const modalCancel = document.getElementById('modal-cancel');
  const modalSave = document.getElementById('modal-save');

  let library = [];
  let editingSoundId = null;
  let currentlyPlayingId = null;
  let mediaRecorder = null;
  let recordedChunks = [];

  /**
   * Initialisation au chargement
   */
  async function init() {
    await loadLibrary();
    await loadConfig();
    bindEvents();
    api.onShortcutTrigger(handleShortcutTrigger);
  }

  /**
   * Charge la bibliothèque depuis le stockage
   */
  async function loadLibrary() {
    library = await api.sound.list();
    render();
  }

  /**
   * Charge la configuration (thème, volume, sortie audio)
   */
  async function loadConfig() {
    const theme = await api.config.getTheme();
    document.body.setAttribute('data-theme', theme);
    const vol = await api.config.getVolume();
    volumeSlider.value = Math.round(vol * 100);
    AudioManager.setVolume(vol);
    const savedOutputId = await api.config.getAudioOutputId();
    if (outputDeviceSelect) {
      await populateOutputDevices();
      outputDeviceSelect.value = savedOutputId || '';
      AudioManager.setOutputDevice(savedOutputId || null);
    }
    const savedInputId = await api.config.getAudioInputId();
    if (inputDeviceSelect) {
      await populateInputDevices();
      inputDeviceSelect.value = savedInputId || '';
    }
  }

  /**
   * Remplit la liste des périphériques de sortie (pour sortie micro / câble virtuel)
   */
  async function populateOutputDevices() {
    if (!outputDeviceSelect) return;
    const opts = outputDeviceSelect.querySelectorAll('option');
    opts.forEach((o) => o.remove());
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Par défaut';
    outputDeviceSelect.appendChild(defaultOpt);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices.filter((d) => d.kind === 'audiooutput');
      outputs.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Sortie ${outputDeviceSelect.options.length}`;
        outputDeviceSelect.appendChild(opt);
      });
    } catch (err) {
      console.warn('Liste des sorties audio:', err);
    }
  }

  /**
   * Remplit la liste des micros (entrées audio)
   */
  async function populateInputDevices() {
    if (!inputDeviceSelect) return;
    const opts = inputDeviceSelect.querySelectorAll('option');
    opts.forEach((o) => o.remove());
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Par défaut';
    inputDeviceSelect.appendChild(defaultOpt);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      inputs.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        opt.textContent = d.label || `Micro ${inputDeviceSelect.options.length}`;
        inputDeviceSelect.appendChild(opt);
      });
    } catch (err) {
      console.warn('Liste des micros:', err);
    }
  }

  /**
   * Met à jour l'affichage de la grille
   */
  function render() {
    const query = (searchInput && searchInput.value || '').toLowerCase().trim();
    const category = categoryFilter && categoryFilter.value || '';
    let filtered = library;

    if (query) {
      filtered = filtered.filter((s) =>
        s.name.toLowerCase().includes(query) ||
        (s.category && s.category.toLowerCase().includes(query))
      );
    }
    if (category) {
      filtered = filtered.filter((s) => (s.category || '') === category);
    }

    emptyState.classList.toggle('hidden', filtered.length > 0);
    grid.innerHTML = '';

    const categories = [...new Set(library.map((s) => s.category || 'Sans catégorie'))];
    if (categoryFilter) {
      const opts = categoryFilter.querySelectorAll('option:not(:first-child)');
      opts.forEach((o) => o.remove());
      categories.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        categoryFilter.appendChild(opt);
      });
    }

    filtered.forEach((sound) => {
      grid.appendChild(createSoundCard(sound));
    });
    soundCount.textContent = `${library.length} son${library.length > 1 ? 's' : ''}`;
  }

  /**
   * Crée une carte son
   */
  function createSoundCard(sound) {
    const card = document.createElement('div');
    card.className = 'sound-card';
    card.dataset.soundId = sound.id;
    if (currentlyPlayingId === sound.id) {
      card.classList.add('playing');
    }

    card.innerHTML = `
      <span class="name">${escapeHtml(sound.name)}</span>
      <span class="category" data-id="${sound.id}" title="Cliquer pour modifier">${escapeHtml(sound.category || 'Sans catégorie')}</span>
      ${sound.shortcut ? `<span class="shortcut-badge" title="Raccourci : ${escapeHtml(sound.shortcut)}">${escapeHtml(sound.shortcut)}</span>` : ''}
      <div class="actions">
        <button class="btn-play" data-id="${sound.id}">▶ Play</button>
        <button class="btn-shortcut" data-id="${sound.id}" title="Définir une touche pour lancer ce son (ex. Ctrl+Shift+1)">⌨ Touche</button>
        <button class="btn-delete" data-id="${sound.id}" title="Supprimer">🗑</button>
      </div>
    `;

    card.querySelector('.btn-play').addEventListener('click', () => playSound(sound.id));
    card.querySelector('.btn-shortcut').addEventListener('click', () => openShortcutModal(sound));
    card.querySelector('.btn-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSound(sound.id);
    });

    card.querySelector('.category').addEventListener('click', (e) => {
      e.stopPropagation();
      editCategory(sound);
    });

    card.addEventListener('click', (e) => {
      if (!e.target.closest('.actions')) {
        playSound(sound.id);
      }
    });

    return card;
  }

  /**
   * Joue un son
   */
  async function playSound(soundId) {
    const path = await api.sound.getPath(soundId);
    if (!path) return;
    const vol = Number(volumeSlider.value) / 100;
    AudioManager.setVolume(vol);
    currentlyPlayingId = soundId;
    render();
    await AudioManager.play(path);
  }

  /**
   * Gère le déclenchement via raccourci clavier (depuis Main)
   */
  function handleShortcutTrigger(soundId) {
    playSound(soundId);
  }

  /**
   * Modifie la catégorie d'un son
   */
  async function editCategory(sound) {
    const newCat = prompt('Nouvelle catégorie :', sound.category || 'Sans catégorie');
    if (newCat !== null && newCat.trim() !== '') {
      const result = await api.sound.update(sound.id, { category: newCat.trim() });
      if (result.success) {
        library = result.library;
        render();
      }
    }
  }

  /**
   * Supprime un son
   */
  async function deleteSound(soundId) {
    const result = await api.sound.delete(soundId);
    if (result.success) {
      library = result.library;
      render();
      if (editingSoundId === soundId) {
        closeShortcutModal();
      }
    }
  }

  /**
   * Ouvre le modal d'assignation de raccourci
   */
  function openShortcutModal(sound) {
    editingSoundId = sound.id;
    modalSoundName.textContent = sound.name;
    shortcutInput.value = sound.shortcut || '';
    shortcutInput.placeholder = 'Appuyez sur les touches...';
    modal.classList.remove('hidden');
    shortcutInput.focus();
    shortcutInput.dataset.accelerator = sound.shortcut || '';

    const handler = (e) => {
      e.preventDefault();
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const key = e.key === ' ' ? 'Space' : (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.key);
      if (key && !['Control', 'Alt', 'Shift', 'Meta'].includes(key)) {
        parts.push(key);
      }
      if (parts.length) {
        shortcutInput.dataset.accelerator = parts.join('+');
        shortcutInput.value = parts.join('+');
      }
      shortcutInput.removeEventListener('keydown', handler);
    };

    shortcutInput.addEventListener('keydown', handler);
  }

  /**
   * Ferme le modal
   */
  function closeShortcutModal() {
    modal.classList.add('hidden');
    editingSoundId = null;
  }

  /**
   * Sauvegarde le raccourci
   */
  async function saveShortcut() {
    if (!editingSoundId) return;
    const acc = shortcutInput.dataset.accelerator || shortcutInput.value.trim();
    const result = await api.shortcut.set(editingSoundId, acc);
    if (result.success) {
      library = await api.sound.list();
      render();
      closeShortcutModal();
    } else if (result.error) {
      alert(result.error);
    }
  }

  /**
   * Gestion du Drag & Drop pour importer
   */
  function setupDragDrop() {
    const main = document.querySelector('.main');
    if (!main) return;

    main.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      main.classList.add('drag-over');
    });

    main.addEventListener('dragleave', (e) => {
      e.preventDefault();
      if (!main.contains(e.relatedTarget)) {
        main.classList.remove('drag-over');
      }
    });

    main.addEventListener('drop', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      main.classList.remove('drag-over');
      const paths = [];
      for (const item of e.dataTransfer.files) {
        if (item.path) paths.push(item.path);
      }
      if (paths.length) {
        const result = await api.sound.importPaths(paths);
        if (result.success) {
          library = result.library;
          render();
        }
      }
    });
  }

  /**
   * Ouvre le modal d'enregistrement micro
   */
  function openRecordModal() {
    document.getElementById('modal-record').classList.remove('hidden');
    document.getElementById('record-status').textContent = 'Cliquez sur Démarrer pour enregistrer';
    document.getElementById('record-name').value = '';
    document.getElementById('record-name').placeholder = `Enregistrement ${new Date().toLocaleTimeString()}`;
    document.getElementById('record-start').disabled = false;
    document.getElementById('record-stop').disabled = true;
  }

  function closeRecordModal() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    document.getElementById('modal-record').classList.add('hidden');
    btnRecord.classList.remove('recording');
  }

  async function startRecording() {
    try {
      const deviceId = inputDeviceSelect && inputDeviceSelect.value ? inputDeviceSelect.value : null;
      const audioConstraints = deviceId
        ? { audio: { deviceId: { exact: deviceId } } }
        : { audio: true };
      const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
      mediaRecorder = new MediaRecorder(stream);
      recordedChunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };

      mediaRecorder.start();
      document.getElementById('record-status').textContent = 'Enregistrement en cours...';
      document.getElementById('record-start').disabled = true;
      document.getElementById('record-stop').disabled = false;
      btnRecord.classList.add('recording');
    } catch (err) {
      alert('Impossible d\'accéder au micro : ' + err.message);
    }
  }

  async function stopRecording() {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') return;

    const stream = mediaRecorder.stream;
    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      document.getElementById('record-status').textContent = 'Sauvegarde...';
      document.getElementById('record-stop').disabled = true;

      const blob = new Blob(recordedChunks, { type: 'audio/webm' });
      const buffer = await blob.arrayBuffer();
      const name = document.getElementById('record-name').value.trim() || null;
      const result = await api.sound.recordSave(buffer, name);

      if (result.success) {
        library = result.library;
        render();
        closeRecordModal();
      } else {
        alert('Erreur : ' + (result.error || 'Échec de la sauvegarde'));
      }
      btnRecord.classList.remove('recording');
    };

    mediaRecorder.stop();
  }

  /**
   * Liaison des événements
   */
  function bindEvents() {
    const themeBtn = document.getElementById('btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', async () => {
        const theme = document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        await api.config.setTheme(theme);
        document.body.setAttribute('data-theme', theme);
      });
    }

    if (btnRecord) {
      btnRecord.addEventListener('click', openRecordModal);
    }

    document.getElementById('record-start')?.addEventListener('click', startRecording);
    document.getElementById('record-stop')?.addEventListener('click', stopRecording);
    document.getElementById('record-cancel')?.addEventListener('click', closeRecordModal);

    if (btnAdd) {
      btnAdd.addEventListener('click', async () => {
        const result = await api.sound.import();
        if (result.success && result.library) {
          library = result.library;
          render();
        }
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', render);
    }

    if (categoryFilter) {
      categoryFilter.addEventListener('change', render);
    }

    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        const vol = Number(volumeSlider.value) / 100;
        AudioManager.setVolume(vol);
        api.config.setVolume(vol);
      });
    }

    if (outputDeviceSelect) {
      outputDeviceSelect.addEventListener('change', async () => {
        const deviceId = outputDeviceSelect.value || null;
        await api.config.setAudioOutputId(deviceId);
        AudioManager.setOutputDevice(deviceId);
      });
    }

    if (inputDeviceSelect) {
      inputDeviceSelect.addEventListener('change', async () => {
        const deviceId = inputDeviceSelect.value || null;
        await api.config.setAudioInputId(deviceId);
      });
    }

    if (modalCancel) modalCancel.addEventListener('click', closeShortcutModal);
    if (modalSave) modalSave.addEventListener('click', saveShortcut);
    const modalRemoveShortcut = document.getElementById('modal-remove-shortcut');
    if (modalRemoveShortcut) {
      modalRemoveShortcut.addEventListener('click', async () => {
        if (!editingSoundId) return;
        await api.shortcut.remove(editingSoundId);
        library = await api.sound.list();
        render();
        closeShortcutModal();
      });
    }

    shortcutInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeShortcutModal();
    });

    AudioManager.onPlayingChange((url) => {
      if (!url) currentlyPlayingId = null;
      render();
    });

    setupDragDrop();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
