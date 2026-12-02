/* BLOOM — WORLD ATLAS
   Application Controller v1.0
*/

'use strict';

const $ = id => document.getElementById(id);

const STORAGE_KEY = 'bloom_world_atlas_v1';

let countries = [];
let activeCountry = null;
let activePhoto = null;
let activeTheme = 'all';
let gridSize = 5;
let currentScreen = 'home';
let gameSession = 0;

const themeNames = {
  day: 'Daylight',
  night: 'After Dark',
  golden: 'Golden Hour',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter'
};

/* LOCAL STORAGE */

function loadStorage() {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    ) || {};
  } catch {
    return {};
  }
}

const saved = loadStorage();

const state = {
  archive: saved.archive || {},
  progress: saved.progress || {},
  lastPhoto: saved.lastPhoto || null,
  settings: {
    sound: true,
    haptic: true,
    ...saved.settings
  }
};

function saveStorage() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    console.warn('BLOOM storage:', error);
  }
}

/* SCREEN NAVIGATION */

function showScreen(id) {
  const target = $(id);

  if (!target) return;

  if (currentScreen === 'game' && id !== 'game') {
    gameSession++;

    if (window.BloomPuzzle?.destroy) {
      window.BloomPuzzle.destroy();
    }
  }

  document.querySelectorAll('.screen')
    .forEach(screen => {
      screen.hidden = screen.id !== id;
    });

  currentScreen = id;

  window.scrollTo(0, 0);

  if (id === 'atlas') renderAtlas();
  if (id === 'country') renderPhotos();
  if (id === 'archive') renderArchive();

  if (id === 'home') updateHome();
}

document.querySelectorAll('[data-screen]')
  .forEach(button => {
    button.addEventListener('click', () => {
      playTap();
      showScreen(button.dataset.screen);
    });
  });

/* PHOTO HELPERS */

function setImage(id, source, alt) {
  const image = $(id);

  if (!image) return;

  image.hidden = true;
  image.removeAttribute('src');

  if (!source) return;

  image.alt = alt || 'BLOOM';

  image.onload = () => {
    image.hidden = false;
  };

  image.onerror = () => {
    image.hidden = true;
  };

  image.src = source;
}

function createImage(source, alt) {
  const image = document.createElement('img');

  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';

  if (source) {
    image.src = source;
  }

  image.onerror = () => {
    image.removeAttribute('src');
  };

  return image;
}

function createText(tag, text, className) {
  const element = document.createElement(tag);

  element.textContent = text || '';

  if (className) {
    element.className = className;
  }

  return element;
}

function showMessage(container, message) {
  container.replaceChildren(
    createText('p', message, 'muted')
  );
}

/* COUNTRY DATABASE */

async function loadCountries() {
  try {
    const response = await fetch(
      './countries.json'
    );

    if (!response.ok) {
      throw new Error('Country database unavailable');
    }

    const data = await response.json();

    countries = Array.isArray(data)
      ? data
      : data.countries || [];

    renderAtlas();
    updateHome();

  } catch (error) {
    console.warn('BLOOM database:', error);

    countries = [];

    showMessage(
      $('country-grid'),
      'Yeni dünyalar hazırlanıyor.'
    );
  }
}

/* HOME SCREEN */

function updateHome() {
  const firstCountry = countries[0];

  if (firstCountry) {
    setImage(
      'home-cover',
      firstCountry.cover,
      firstCountry.name
    );
  }

  const button = $('start-journey');
  const title = button.querySelector('h2');
  const subtitles = button.querySelectorAll('small');

  if (state.lastPhoto) {
    title.textContent = 'Yolculuğa dön';

    if (subtitles[1]) {
      subtitles[1].textContent =
        'Hikâyene kaldığın yerden devam et';
    }
  } else {
    title.textContent = 'İlk adım';
  }
}

$('start-journey').addEventListener(
  'click', () => {

    playTap();

    if (state.lastPhoto) {
      const last = state.lastPhoto;

      const country = countries.find(
        item => item.id === last.countryId
      );

      const photo = country?.photos?.find(
        item => item.id === last.photoId
      );

      if (country && photo) {
        activeCountry = country;

        selectPhoto(photo);

        selectDifficulty(last.size || 5);

        const key = progressKey();

        if (state.progress[key]) {
          startPuzzle();
        }

        return;
      }
    }

    if (countries.length) {
      openCountry(countries[0]);
    } else {
      showScreen('atlas');
    }
  }
);

/* WORLD ATLAS */

function renderAtlas() {
  const container = $('country-grid');

  container.replaceChildren();

  if (!countries.length) {
    showMessage(
      container,
      'Yeni dünyalar hazırlanıyor.'
    );
    return;
  }

  countries.forEach((country, index) => {
    const card = document.createElement('button');

    card.className = 'country-card';

    card.append(
      createImage(country.cover, country.name)
    );

    const info = document.createElement('div');

    info.className = 'card-info';

    const number = String(index + 1)
      .padStart(3, '0');

    info.append(
      createText(
        'span',
        `DESTINATION ${number}`,
        'eyebrow'
      ),
      createText('h3', country.name),
      createText(
        'p',
        `${country.photos?.length || 0} keşif`,
        'muted'
      )
    );

    card.append(info);

    card.addEventListener('click', () => {
      playTap();
      openCountry(country);
    });

    container.append(card);
  });
}

/* COUNTRY COLLECTION */

function openCountry(country) {
  activeCountry = country;
  activeTheme = 'all';

  const index = countries.indexOf(country);

  $('country-number').textContent =
    `DESTINATION ${String(index + 1).padStart(3, '0')}`;

  $('country-name').textContent =
    country.name;

  $('country-description').textContent =
    country.description || '';

  updateThemeButtons();

  showScreen('country');
}

function updateThemeButtons() {
  document.querySelectorAll('[data-theme]')
    .forEach(button => {

      const selected =
        button.dataset.theme === activeTheme;

      button.style.borderColor = selected
        ? 'var(--accent)'
        : 'var(--border)';

      button.style.background = selected
        ? 'rgba(131,201,188,.14)'
        : 'var(--glass)';

      button.setAttribute(
        'aria-pressed',
        String(selected)
      );
    });
}

document.querySelectorAll('[data-theme]')
  .forEach(button => {

    button.addEventListener('click', () => {
      playTap();

      activeTheme = button.dataset.theme;

      updateThemeButtons();
      renderPhotos();
    });
  });

function createPhotoCard(photo, country) {
  const card = document.createElement('button');

  card.className = 'photo-card';

  card.append(
    createImage(
      photo.thumbnail || photo.image,
      photo.title
    )
  );

  const info = document.createElement('div');

  info.className = 'card-info';

  const theme = createText(
    'span',
    themeNames[photo.theme] || 'Discovery',
    'eyebrow'
  );

  if (photo.theme === 'day') {
    theme.classList.add('daylight');
  }

  if (photo.theme === 'night') {
    theme.classList.add('after-dark');
  }

  info.append(
    theme,
    createText('h3', photo.title),
    createText('p', photo.location, 'muted')
  );

  const archiveKey = `${country.id}:${photo.id}`;

  if (state.archive[archiveKey]) {
    info.append(
      createText(
        'span',
        '✓ Keşfedildi',
        'eyebrow'
      )
    );
  }

  card.append(info);

  card.addEventListener('click', () => {
    playTap();

    activeCountry = country;

    selectPhoto(photo);
  });

  return card;
}

function renderPhotos() {
  const container = $('photo-grid');

  container.replaceChildren();

  if (!activeCountry) return;

  const photos = activeCountry.photos || [];

  const filtered = photos.filter(photo =>
    activeTheme === 'all' ||
    photo.theme === activeTheme
  );

  if (!filtered.length) {
    showMessage(
      container,
      'Bu koleksiyon hazırlanıyor.'
    );
    return;
  }

  filtered.forEach(photo => {
    container.append(
      createPhotoCard(photo, activeCountry)
    );
  });
}

/* EXPERIENCE SELECTOR */

function selectPhoto(photo) {
  activePhoto = photo;

  $('photo-title').textContent =
    photo.title;

  $('photo-location').textContent =
    photo.location || activeCountry.name;

  setImage(
    'selected-photo',
    photo.image,
    photo.title
  );

  selectDifficulty(5);

  showScreen('experience');
}

function selectDifficulty(size) {
  const allowed = [3, 4, 5, 6, 8, 10];

  gridSize = allowed.includes(Number(size))
    ? Number(size)
    : 5;

  document.querySelectorAll('[data-size]')
    .forEach(button => {

      const selected =
        Number(button.dataset.size) === gridSize;

      button.classList.toggle(
        'selected',
        selected
      );

      button.setAttribute(
        'aria-pressed',
        String(selected)
      );
    });

  $('piece-count').textContent =
    `${gridSize * gridSize} parça · Sınırsız süre`;
}

document.querySelectorAll('[data-size]')
  .forEach(button => {

    button.addEventListener('click', () => {
      playTap();

      selectDifficulty(button.dataset.size);
    });
  });

/* PUZZLE CONTROLLER */

function progressKey() {
  return [
    activeCountry.id,
    activePhoto.id,
    gridSize
  ].join(':');
}

$('begin-puzzle').addEventListener(
  'click', startPuzzle
);

function startPuzzle() {
  if (!activePhoto || !activeCountry) return;

  if (!window.BloomPuzzle?.start) {
    alert('Bulmaca motoru hazırlanıyor.');
    return;
  }

  playTap();

  const key = progressKey();

  const photo = activePhoto;
  const country = activeCountry;
  const size = gridSize;
  const session = ++gameSession;

  state.lastPhoto = {
    countryId: country.id,
    photoId: photo.id,
    size: size
  };

  saveStorage();

  $('game-title').textContent =
    photo.title;

  $('game-location').textContent =
    photo.location;

  showScreen('game');

  try {
    Promise.resolve(
      window.BloomPuzzle.start({
        container: $('puzzle-board'),
        image: photo.image,
        size: size,
        savedState: state.progress[key] || null,

        onMove: puzzleState => {
          if (session !== gameSession) return;

          state.progress[key] = puzzleState;
          saveStorage();
        },

        onMerge: () => {
          if (session !== gameSession) return;

          playTap(520);
          hapticFeedback();
        },

        onComplete: () => {
          if (session !== gameSession) return;

          finishPuzzle(key, photo, country, size);
        }
      })
    ).catch(handlePuzzleError);

  } catch (error) {
    handlePuzzleError(error);
  }

  function handlePuzzleError(error) {
    if (session !== gameSession) return;

    console.warn('BLOOM puzzle:', error);

    showScreen('experience');

    alert('Fotoğraf yüklenemedi. Tekrar deneyebilirsin.');
  }
}

/* COMPLETION */

function finishPuzzle(key, photo, country, size) {
  const archiveKey = `${country.id}:${photo.id}`;

  const previous = state.archive[archiveKey];

  const sizes = new Set(
    previous?.sizes || []
  );

  sizes.add(size);

  state.archive[archiveKey] = {
    countryId: country.id,
    photoId: photo.id,
    sizes: [...sizes],
    completedAt: new Date().toISOString()
  };

  delete state.progress[key];

  state.lastPhoto = null;

  saveStorage();

  setImage(
    'completed-photo',
    photo.image,
    photo.title
  );

  $('completed-title').textContent =
    photo.title;

  $('completed-description').textContent =
    photo.description || photo.location;

  playTap(660);
  hapticFeedback();

  showScreen('complete');
}

$('next-discovery').addEventListener(
  'click', () => {

    playTap();

    const photos = activeCountry?.photos || [];

    const index = photos.findIndex(
      photo => photo.id === activePhoto?.id
    );

    const next = photos[index + 1];

    if (next) {
      selectPhoto(next);
    } else {
      showScreen('atlas');
    }
  }
);

/* PERSONAL ARCHIVE */

function renderArchive() {
  const container = $('archive-grid');

  container.replaceChildren();

  const entries = Object.values(
    state.archive
  ).sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );

  let count = 0;

  entries.forEach(entry => {

    const country = countries.find(
      item => item.id === entry.countryId
    );

    const photo = country?.photos?.find(
      item => item.id === entry.photoId
    );

    if (!country || !photo) return;

    const card = createPhotoCard(photo, country);

    const completedSizes = entry.sizes
      .map(size => size * size)
      .sort((a, b) => a - b)
      .join(' · ');

    card.querySelector('.card-info').append(
      createText(
        'p',
        `${completedSizes} parça`,
        'muted'
      )
    );

    container.append(card);

    count++;
  });

  $('archive-empty').hidden = count > 0;
}

/* SOUND EXPERIENCE */

let audioContext = null;

function playTap(frequency = 340) {
  if (!state.settings.sound) return;

  try {
    const AudioClass =
      window.AudioContext ||
      window.webkitAudioContext;

    if (!AudioClass) return;

    audioContext ||= new AudioClass();

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }

    const oscillator =
      audioContext.createOscillator();

    const gain = audioContext.createGain();

    oscillator.type = 'sine';

    oscillator.frequency.value = frequency;

    const now = audioContext.currentTime;

    gain.gain.setValueAtTime(.025, now);

    gain.gain.exponentialRampToValueAtTime(
      .001,
      now + .12
    );

    oscillator.connect(gain);

    gain.connect(audioContext.destination);

    oscillator.start(now);

    oscillator.stop(now + .13);

  } catch {
    // Sound is optional.
  }
}

/* HAPTIC FEEDBACK */

function hapticFeedback() {
  if (!state.settings.haptic) return;

  if (navigator.vibrate) {
    navigator.vibrate(12);
  }
}

/* SETTINGS */

$('sound-toggle').checked =
  state.settings.sound;

$('haptic-toggle').checked =
  state.settings.haptic;

$('sound-toggle').addEventListener(
  'change', event => {

    state.settings.sound =
      event.target.checked;

    saveStorage();

    if (state.settings.sound) {
      playTap();
    }
  }
);

$('haptic-toggle').addEventListener(
  'change', event => {

    state.settings.haptic =
      event.target.checked;

    saveStorage();

    hapticFeedback();
  }
);

/* APPLICATION START */

window.addEventListener(
  'pagehide',
  saveStorage
);

loadCountries();
/* BLOOM - Original Photo Preview */

(() => {
  const board = document.getElementById('puzzle-board');
  if (!board) return;

  const button = document.createElement('button');

  button.type = 'button';
  button.className = 'icon-button';
  button.setAttribute('aria-label', 'Orijinal fotoğraf');

  button.style.cssText = `
    display:flex;
    align-items:center;
    justify-content:center;
    margin:18px auto;
    width:52px;
    height:52px;
    border-radius:50%;
    background:rgba(255,255,255,.08);
    border:1px solid rgba(255,255,255,.22);
    color:#eee;
  `;

  button.innerHTML = `
    <svg width="24" height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5">
      <rect x="3" y="3" width="18"
        height="18" rx="4"/>
      <circle cx="8" cy="8" r="1.5"/>
      <path d="M3 17l5-5 4 4 4-6 5 7"/>
    </svg>
  `;

  board.after(button);

  const overlay = document.createElement('div');

  overlay.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:rgba(5,8,12,.97);
    display:none;
    align-items:center;
    justify-content:center;
    padding:16px;
    box-sizing:border-box;
  `;

  const image = document.createElement('img');

  image.style.cssText = `
    width:100%;
    height:100%;
    object-fit:contain;
    border-radius:12px;
  `;

  overlay.appendChild(image);
  document.body.appendChild(overlay);

  button.addEventListener('click', () => {
    if (!activePhoto?.image) return;

    image.src = activePhoto.image;
    image.alt = activePhoto.location || '';
    overlay.style.display = 'flex';
  });

  overlay.addEventListener('click', () => {
    overlay.style.display = 'none';
  });

})();
