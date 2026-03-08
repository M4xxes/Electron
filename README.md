# Soundboard Studio

Application desktop Soundboard développée avec Electron. Importez des sons, jouez-les en un clic, assignez des raccourcis clavier. Idéal pour le streaming (Discord, OBS) grâce au choix de la sortie audio.

## Installation

```bash
npm install
npm start
```

En développement : `npm run dev`

## Fonctionnalités

### Sons
- **Librairie intégrée** : 5 sons par défaut (Beep, Clic, Succès, Erreur, Notification) au premier lancement
- **Import** : Bouton « Add Sound » ou glisser-déposer de fichiers (mp3, wav, ogg, m4a, aac, webm)
- **Lecture** : Clic sur une carte ou sur Play pour jouer
- **Volume** : Curseur de volume global
- **Indicateur** : Animation sur la carte en cours de lecture

### Raccourcis clavier
- Sur chaque son : bouton **« ⌨ Touche »** pour définir une combinaison (ex. Ctrl+Shift+1, Alt+Space)
- Les raccourcis sont **globaux** : le son se lance même quand l’app est en arrière-plan
- Dans le modal : bouton **« Supprimer »** pour retirer le raccourci d’un son

### Enregistrement
- **Record** : Enregistrement depuis le micro (format WebM)
- **Choix du micro** : Menu **« Micro »** dans la barre pour sélectionner l’entrée audio utilisée à l’enregistrement

### Sortie audio (streaming)
- **Sortie** : Menu pour choisir le périphérique de sortie
- Choisir un **câble virtuel** (ex. BlackHole sur Mac, VB-Cable sur Windows) pour que le son du soundboard soit envoyé comme « micro » dans Discord, OBS, etc.

### Interface
- **Recherche** : Filtre par nom
- **Catégories** : Filtre par catégorie ; clic sur la catégorie d’une carte pour la modifier
- **Suppression** : Bouton poubelle sur chaque carte
- **Thème** : Basculer clair / sombre

## Structure

```
soundboard-studio/
├── main.js              # Processus principal Electron
├── preload.js            # Bridge sécurisé IPC
├── index.html            # Interface
├── renderer.js           # Logique UI
├── styles.css            # Styles
├── modules/
│   ├── audioManager.js   # Lecture audio, sortie device (renderer)
│   ├── libraryManager.js # Import / suppression / enregistrements
│   ├── shortcutManager.js# Raccourcis clavier globaux
│   ├── storageManager.js # Stockage local (library, config)
│   └── defaultSounds.js  # Sons par défaut
└── data/                 # library.json, config.json (créés à l’exécution)
```

## Sécurité

- `contextIsolation` activé
- `nodeIntegration` désactivé
- Communication via preload + IPC uniquement
