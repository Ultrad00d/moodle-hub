// ==UserScript==
// @name         Moodle Course Hub
// @namespace    https://github.com/Ultrad00d/moodle-hub
// @version      1.2.0
// @description  Moodle quality of life update.
// @author       Ultrad00d
// @license      MIT
// @homepageURL  https://github.com/Ultrad00d/moodle-hub
// @supportURL   https://github.com/Ultrad00d/moodle-hub/issues
// @match        https://moodle.innopolis.university/my/courses.php*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Ultrad00d/moodle-hub/main/script/moodle-hub.user.js
// @downloadURL  https://raw.githubusercontent.com/Ultrad00d/moodle-hub/main/script/moodle-hub.user.js
// ==/UserScript==

(() => {
  'use strict';

  // Narrow wildcard @match to the Moodle My Courses page.
  if (document.body.id !== 'page-my-index') return;

  const nativeBlock = document.querySelector('section[data-block="myoverview"]');
  const courseView = document.querySelector('[data-region="courses-view"]');
  if (!nativeBlock || !courseView) return;

  // ---------------------------------------------------------------------------
  // Constants & Shared State
  // ---------------------------------------------------------------------------
  const COURSE_PAGE = '/course/view.php?id=';
  const COURSE_SELECTOR = '.card.course-card[data-course-id]';
  function resolveSafeTimezone(rawTz) {
    const isValidTz = tz => {
      if (!tz || typeof tz !== 'string') return false;
      try {
        Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    };

    const localizedMap = {
      'Европа/Москва': 'Europe/Moscow',
      'Европа/Калининград': 'Europe/Kaliningrad',
      'Европа/Самара': 'Europe/Samara',
      'Азия/Екатеринбург': 'Asia/Yekaterinburg',
      'Азия/Омск': 'Asia/Omsk',
      'Азия/Новосибирск': 'Asia/Novosibirsk',
      'Азия/Красноярск': 'Asia/Krasnoyarsk',
      'Азия/Иркутск': 'Asia/Irkutsk',
      'Азия/Якутск': 'Asia/Yakutsk',
      'Азия/Владивосток': 'Asia/Vladivostok',
      'Азия/Магадан': 'Asia/Magadan',
      'Азия/Камчатка': 'Asia/Kamchatka',
      'Европа/Киев': 'Europe/Kyiv',
      'Европа/Минск': 'Europe/Minsk',
      'Азия/Алматы': 'Asia/Almaty',
      'Азия/Ташкент': 'Asia/Tashkent',
      'Европа/Лондон': 'Europe/London',
      'Европа/Берлин': 'Europe/Berlin',
      'Европа/Париж': 'Europe/Paris',
      'Америка/Нью-Йорк': 'America/New_York'
    };

    const raw = String(rawTz || '').trim();
    if (raw && raw !== '99') {
      if (isValidTz(raw)) return raw;
      const mapped = localizedMap[raw];
      if (mapped && isValidTz(mapped)) return mapped;
      const utcMatch = raw.match(/^(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::00)?$/i);
      if (utcMatch) {
        const offset = Number(utcMatch[2]);
        if (offset === 0) return 'UTC';
        const invertedSign = utcMatch[1] === '+' ? '-' : '+';
        const etcTz = `Etc/GMT${invertedSign}${offset}`;
        if (isValidTz(etcTz)) return etcTz;
      }
    }

    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTz(browserTz) ? browserTz : 'UTC';
  }

  const MOODLE_TZ = resolveSafeTimezone(window.M?.cfg?.usertimezone);
  const MOODLE_ROOT = window.M?.cfg?.wwwroot || location.origin;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const SETTINGS_KEY = 'mh_settings_v1';
  const DEFAULT_SETTINGS = {
    lowInternetLoad: false,
    nestedFoldersDisplay: true,
    nestedFoldersCollapsed: false,
    keepSingleNoteFolders: false,
    zenMode: false,
    reducedMotion: false,
    resetStateOnClose: false
  };
  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        lowInternetLoad: Boolean(raw.lowInternetLoad),
        nestedFoldersDisplay: raw.nestedFoldersDisplay === undefined ? true : Boolean(raw.nestedFoldersDisplay),
        nestedFoldersCollapsed: Boolean(raw.nestedFoldersCollapsed),
        keepSingleNoteFolders: Boolean(raw.keepSingleNoteFolders),
        zenMode: Boolean(raw.zenMode),
        reducedMotion: Boolean(raw.reducedMotion),
        resetStateOnClose: Boolean(raw.resetStateOnClose)
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }
  const settings = loadSettings();
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
  }
  const prefersReducedMotion = () => Boolean(settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const ICONS = {
    filter: 'https://www.svgrepo.com/download/497085/filter-search.svg',
    loading: 'https://www.svgrepo.com/download/497443/record.svg',
    openCourse: 'https://www.svgrepo.com/download/497266/maximize-3.svg',
    grades: 'https://www.svgrepo.com/download/497273/medal-star.svg',
    courseActions: 'https://www.svgrepo.com/download/496807/arrow-square-down.svg',
    courseActionsOpen: 'https://www.svgrepo.com/download/496810/arrow-square-up.svg',
    note: 'https://www.svgrepo.com/download/497041/document-text.svg',
    telegram: 'https://www.svgrepo.com/download/497501/send-2.svg',
    announcements: 'https://www.svgrepo.com/download/496761/airdrop.svg',
    attendance: 'https://www.svgrepo.com/download/497618/user.svg',
    feedback: 'https://www.svgrepo.com/download/497254/magic-star.svg',
    quiz: 'https://www.svgrepo.com/download/497353/note-2.svg',
    video: 'https://www.svgrepo.com/download/497637/video-play.svg',
    media: 'https://www.svgrepo.com/download/497124/gallery.svg',
    lecture: 'https://www.svgrepo.com/download/496860/book.svg',
    tutorial: 'https://www.svgrepo.com/download/496874/briefcase.svg',
    lab: 'https://www.svgrepo.com/download/496971/code-1.svg',
    link: 'https://www.svgrepo.com/download/497235/link-21.svg',
    file: 'https://www.svgrepo.com/download/497027/document-1.svg',
    assignment: 'https://www.svgrepo.com/download/496865/box.svg',
    handout: 'https://www.svgrepo.com/download/497041/document-text.svg',
    officeHours: 'https://www.svgrepo.com/download/496877/brifecase-timer.svg',
    choice: 'https://www.svgrepo.com/download/496808/arrow-square.svg',
    syllabus: 'https://www.svgrepo.com/download/497026/discover-1.svg',
    books: 'https://www.svgrepo.com/download/496863/book-saved.svg',
    folderClosed: 'https://www.svgrepo.com/download/497100/folder-2.svg',
    folderOpen: 'https://www.svgrepo.com/download/497108/folder-open.svg',
    dashPast: 'https://www.svgrepo.com/download/496952/close-circle.svg',
    dashOngoing: 'https://www.svgrepo.com/download/496954/clock-1.svg',
    dashDateSep: 'https://www.svgrepo.com/download/497279/menu-board.svg',
    discussion: 'https://www.svgrepo.com/download/497290/messages-1.svg',
    emptyFolder: 'https://www.svgrepo.com/download/497331/more.svg',
    solution: 'https://www.svgrepo.com/download/496869/box-tick.svg',
    sample: 'https://www.svgrepo.com/download/496945/clipboard.svg',
    dashboard: 'https://www.svgrepo.com/download/497054/element-1.svg',
    dashClose: 'https://www.svgrepo.com/download/497306/minus.svg',
    starCourse: 'https://www.svgrepo.com/download/497558/star-1.svg',
    unstarCourse: 'https://www.svgrepo.com/download/497556/star-slash.svg',
    restoreCourse: 'https://www.svgrepo.com/download/497077/eye.svg',
    hideCourse: 'https://www.svgrepo.com/download/497079/eye-slash.svg',
    selectNone: 'https://www.svgrepo.com/download/497564/stop.svg',
    selectPartial: 'https://www.svgrepo.com/download/497309/minus-square.svg',
    selectAll: 'https://www.svgrepo.com/download/497595/tick-square.svg',
    folderSelectNone: 'https://www.svgrepo.com/download/497443/record.svg',
    folderSelectAdd: 'https://www.svgrepo.com/download/496764/add-circle.svg',
    folderSelectDone: 'https://www.svgrepo.com/download/497591/tick-circle.svg',
    folderSelectRemove: 'https://www.svgrepo.com/download/497308/minus-cirlce.svg',
    downloadPrompt: 'https://www.svgrepo.com/download/497441/receive-square.svg',
    dlArchive: 'https://www.svgrepo.com/download/496778/archive.svg',
    dlTimer: 'https://www.svgrepo.com/download/497596/timer.svg',
    dlClose: 'https://www.svgrepo.com/download/496952/close-circle.svg',
    dlPause: 'https://www.svgrepo.com/download/497377/pause.svg',
    dlPlay: 'https://www.svgrepo.com/download/497397/play.svg',
    resetState: 'https://www.svgrepo.com/download/497453/refresh-square-2.svg',
    teacher: 'https://www.svgrepo.com/download/497578/teacher.svg',
    settings: 'https://www.svgrepo.com/download/497505/setting-2.svg',
    wifi: 'https://www.svgrepo.com/download/497669/wifi.svg',
    profile: 'https://www.svgrepo.com/download/497404/profile.svg',
    folderEmpty: 'https://www.svgrepo.com/download/497099/folder.svg',
    folderConnection: 'https://www.svgrepo.com/download/497102/folder-connection.svg',
    zenMode: 'https://www.svgrepo.com/download/497163/group-3.svg'
  };

  const ZEN_MODE_CSS = `
footer,
.drawer-toggler,
#backToTop,
nav.address-head
{
    display: none !important;
}
.nav-link {
    border-radius: 10px;
}
.path-grade-report-user .user-grade td {
    vertical-align:top !important;
}
#usernavigation > :nth-child(2) {
    display: none;
}

#page-wrapper, #page {
    margin-top: 0 !important;
}
#topofscroll, nav#header {
    padding: 0 0.5rem !important;
    margin-bottom: 0 !important;
}
#region-main {
    padding-bottom: 0 !important;
}
#page-content {
    padding-bottom: 33.33vh !important;
}
nav#header {
    background: none;
    backdrop-filter: none;
    position: absolute;
    top: 0.35rem;
    width: min-content;
    left: calc(100% - 140px);
}
.header-main nav {
    padding-right: 6.5rem;
}
a[href*="id=3401"] > div {
    filter: hue-rotate(200deg) brightness(1.2);
}
.container-fluid.navbar-nav {
    padding-right: 0;
    padding-left: 2rem;
}
#nav-notification-popover-container {
    display: none;
}
#page-wrapper > nav#header {
    border: none;
}

ul.nav.more-nav.navbar-nav > :nth-last-child(-n + 2) {
    display: none;
}
  `;

  function syncZenStylesheet(enabled) {
    const existing = document.getElementById('mh-zen-style');
    if (enabled) {
      if (!existing) {
        const style = document.createElement('style');
        style.id = 'mh-zen-style';
        style.textContent = ZEN_MODE_CSS;
        (document.head || document.documentElement).append(style);
      }
      document.getElementById('backToTop')?.remove();
    } else if (existing) {
      existing.remove();
    }
  }

  const FILTER_GROUPS = [
    { value: 'all', label: 'All' },
    { value: 'inprogress', label: 'In progress' },
    { value: 'future', label: 'Future' },
    { value: 'past', label: 'Past' },
    { value: 'favourites', label: 'Starred' },
    { value: 'hidden', label: 'Removed from view' }
  ];

  const store = {
    cache: new Map(),
    folderCache: new Map(),
    urlCache: new Map(),
    resourceCache: new Map(),
    pageCache: new Map(),
    taskMap: new Map(),
    tabScrollMap: new Map(),
    courseLoadPromises: new Map(),
    cards: new Map(),
    courses: [],
    activeGroup: 'all',
    dashStatus: 'ongoing',
    dashRange: 'week',
    isFetchingCourses: true,
    isPreloadRunning: false,
    activeCourseMenuBtn: null,
    selectedCourses: new Map(),
    selectionMode: false,
    isDownloading: false,
    imageColorCache: new Map()
  };

  function sampleCourseImageColor(imageUrl) {
    if (!imageUrl) return Promise.resolve('');
    if (store.imageColorCache.has(imageUrl)) return store.imageColorCache.get(imageUrl);
    const p = new Promise(resolve => {
      const img = new Image();
      if (!/^data:/i.test(imageUrl)) img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width || 0;
          const h = img.naturalHeight || img.height || 0;
          if (!w || !h) { resolve(''); return; }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) { resolve(''); return; }
          ctx.drawImage(img, 0, 0, w, h);
          const y = Math.min(h - 1, Math.max(0, Math.floor(h * 0.5)));
          const xs = [0.25, 0.5, 0.75].map(r => Math.min(w - 1, Math.max(0, Math.floor(w * r))));
          let rSum = 0, gSum = 0, bSum = 0;
          for (const x of xs) {
            const px = ctx.getImageData(x, y, 1, 1).data;
            rSum += px[0];
            gSum += px[1];
            bSum += px[2];
          }
          resolve(`rgb(${Math.round(rSum / 3)}, ${Math.round(gSum / 3)}, ${Math.round(bSum / 3)})`);
        } catch {
          resolve('');
        }
      };
      img.onerror = () => resolve('');
      img.src = imageUrl;
    });
    store.imageColorCache.set(imageUrl, p);
    return p;
  }

  const nativeCards = [...document.querySelectorAll(COURSE_SELECTOR)].map(card => {
    const id = card.dataset.courseId;
    const name = card.querySelector('.multiline[title]')?.getAttribute('title')
      || card.querySelector('a.coursename')?.textContent.trim()
      || `Course ${id}`;
    const bg = card.querySelector('.card-img-top')?.style.backgroundImage || '';
    const image = bg.match(/^url\(["']?(.*?)["']?\)$/)?.[1] || '';
    const isFavourite = Boolean(card.querySelector('[data-region="is-favourite"]:not(.hidden)'));
    return { id, name, image, url: new URL(`${COURSE_PAGE}${id}`, MOODLE_ROOT).href, isFavourite };
  });

  // ---------------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------------
  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #moodle-course-hub { max-width: 1450px; margin: 18px auto; padding: 0 10px; color: #eaf1ff; }
      #moodle-course-hub * { box-sizing: border-box; }
      header#page-header, section[data-block="myoverview"][hidden] { display: none !important; }
      #moodle-course-hub p { margin: 0; }
      .mh-muted { color: #8f9db5; font-size: .88rem; }

      /* Header & Controls */
      #moodle-course-hub .mh-heading { max-width: 85%; margin: 0 auto 18px; display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
      #moodle-course-hub h2 { margin: 0; font-size: 1.55rem; font-weight: 650; color: var(--bs-body-color, #17243a); }
      #moodle-course-hub .mh-heading h2 { color: #f36f21; display: inline-flex; align-items: center; gap: 9px; }
      #moodle-course-hub .mh-heading-icon { width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      #moodle-course-hub .mh-heading-icon svg,
      #moodle-course-hub .mh-heading-icon img { width: 26px; height: 26px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-heading-icon svg,
      #moodle-course-hub .mh-heading-icon svg * { fill: none; stroke: #f36f21; stroke-width: 1.75; }
      #moodle-course-hub .mh-heading-icon img { filter: invert(53%) sepia(83%) saturate(2258%) hue-rotate(349deg) brightness(98%) contrast(95%); }
      #moodle-course-hub .mh-controls { display: flex; align-items: center; gap: 8px; position: relative; flex-shrink: 0; }
      #mh-settings-btn { width: 34px; height: 34px; flex: 0 0 34px; margin: 0; padding: 0; border: 0; background: transparent; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: .5; transition: opacity .15s ease; }
      #mh-settings-btn:hover, #mh-settings-btn:focus-visible { opacity: 1; }
      #mh-settings-btn img { width: 22px; height: 22px; display: block; object-fit: contain; }
      #mh-search { width: min(260px, 42vw); height: 42px; margin: 0; padding: 0 12px; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); }
      #mh-dash-open-btn { height: 42px; margin: 0; padding: 0 12px; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); display: inline-flex; align-items: center; gap: 7px; font-size: .86rem; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background-color .15s ease, border-color .15s ease, opacity .15s ease; }
      #mh-dash-open-btn:hover, #mh-dash-open-btn[aria-expanded="true"] { border-color: #f36f21; background: color-mix(in srgb, #f36f21 10%, var(--bs-body-bg, #fff)); }
      #mh-dash-open-btn.is-loading { opacity: .5; cursor: default; }
      #mh-dash-open-btn.is-loading:not([aria-expanded="true"]):hover { border-color: #cbd4e1; background: var(--bs-body-bg, #fff); }
      #mh-dash-open-btn img { width: 18px; height: 18px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-filter { position: relative; flex-shrink: 0; display: flex; align-items: center; }
      #mh-filter-btn { width: 42px; height: 42px; flex: 0 0 42px; margin: 0; padding: 0; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color .15s ease, border-color .15s ease; }
      #mh-filter-btn:hover, #mh-filter-btn[aria-expanded="true"], #mh-filter-btn.is-filtered { border-color: #f36f21; background: color-mix(in srgb, #f36f21 10%, var(--bs-body-bg, #fff)); }
      #mh-filter-btn img { width: 20px; height: 20px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-filter-menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 40; min-width: 190px; margin: 0; padding: 6px; list-style: none; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); box-shadow: 0 8px 24px #12223a29; }
      #moodle-course-hub .mh-filter-menu[hidden] { display: none; }
      #moodle-course-hub .mh-filter-option { width: 100%; padding: 8px 10px; border: 0; border-radius: 7px; background: transparent; color: inherit; font-size: .88rem; text-align: left; display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; }
      #moodle-course-hub .mh-filter-option:hover { background: color-mix(in srgb, #f36f21 12%, transparent); }
      #moodle-course-hub .mh-filter-option[aria-checked="true"] { font-weight: 650; background: color-mix(in srgb, #f36f21 18%, transparent); }

      /* Download Button in Controls */
      #mh-download-btn { width: 42px; height: 42px; flex: 0 0 auto; margin: 0; padding: 0; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); font-size: .88rem; font-weight: 650; display: inline-flex; align-items: center; justify-content: center; gap: 0; cursor: pointer; white-space: nowrap; transition: background-color .15s ease, border-color .15s ease, color .15s ease, opacity .15s ease, padding .15s ease; }
      #mh-download-btn:hover:not(:disabled) { border-color: #f36f21; background: color-mix(in srgb, #f36f21 10%, var(--bs-body-bg, #fff)); }
      #mh-download-btn.is-selection-mode { width: auto; padding: 0 13px; gap: 7px; }
      #mh-download-btn.has-selected { border-color: #f36f21; background: #f36f21; color: #fff; }
      #mh-download-btn.has-selected:hover:not(:disabled) { border-color: #d95b12; background: #d95b12; }
      #mh-download-btn:disabled { opacity: .7; cursor: wait; }
      #mh-download-btn img { width: 18px; height: 18px; display: block; object-fit: contain; }
      #mh-download-btn.has-selected img { filter: brightness(0) invert(1); }
      #mh-download-btn span { display: none; }
      #mh-download-btn.is-selection-mode span { display: inline; }
      @keyframes mh-timer-flip { 0%, 85% { transform: rotate(0deg); } 100% { transform: rotate(180deg); } }
      #mh-download-toast { position: fixed; left: 50%; bottom: 18px; transform: translate(-50%, calc(100% + 28px)); z-index: 100002; width: min(460px, calc(100vw - 28px)); display: flex; flex-direction: column; gap: 8px; padding: 12px 15px; border-radius: 13px; background: rgba(17, 20, 26, 0.86); backdrop-filter: blur(8px); color: #fff; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35); opacity: 0; visibility: hidden; pointer-events: none; transition: transform .84s cubic-bezier(0.22, 1, 0.36, 1), opacity .7s ease, visibility 0s linear .7s; }
      #mh-download-toast.is-visible { transform: translate(-50%, 0); opacity: 1; visibility: visible; pointer-events: auto; transition: transform .84s cubic-bezier(0.22, 1, 0.36, 1), opacity .7s ease, visibility 0s; }
      #mh-download-toast .mh-dl-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
      #mh-download-toast .mh-dl-left { display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 0; border: 0; background: transparent; cursor: pointer; }
      #mh-download-toast.is-done .mh-dl-left { cursor: default; }
      #mh-download-toast .mh-dl-left img { width: 34px; height: 34px; display: block; object-fit: contain; filter: brightness(0) invert(1); }
      #mh-download-toast.is-fetching:not(.is-paused):not(.is-icon-hovered) .mh-dl-left img { animation: mh-timer-flip 2s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
      #mh-download-toast.is-done .mh-dl-bars,
      #mh-download-toast.is-done .mh-dl-file:empty { display: none; }
      #mh-download-toast .mh-dl-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      #mh-download-toast .mh-dl-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
      #mh-download-toast .mh-dl-header { min-width: 0; font-size: .86rem; font-weight: 650; line-height: 1.25; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #mh-download-toast .mh-dl-pct { flex-shrink: 0; font-size: .82rem; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; display: inline-flex; align-items: baseline; gap: 6px; }
      #mh-download-toast .mh-dl-course-pct { font-size: .74rem; font-weight: 500; color: rgba(255, 255, 255, 0.72); }
      #mh-download-toast .mh-dl-file { min-width: 0; font-size: .74rem; font-weight: 300; line-height: 1.25; color: rgba(255, 255, 255, 0.74); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #mh-download-toast .mh-dl-bars { width: 100%; display: flex; align-items: center; gap: 0; }
      #mh-download-toast.is-zipping .mh-dl-bars { gap: 4px; }
      #mh-download-toast .mh-dl-track { flex: 1 1 100%; height: 5px; border-radius: 999px; background: rgba(255, 255, 255, 0.16); overflow: hidden; transition: flex-basis .32s ease, flex-grow .32s ease; }
      #mh-download-toast .mh-dl-fill { width: 0%; height: 100%; border-radius: 999px; background: #f36f21; transition: width .16s ease-out; }
      #mh-download-toast .mh-dl-zip-track { flex: 0 0 0%; opacity: 0; height: 5px; border-radius: 999px; background: rgba(255, 255, 255, 0.16); overflow: hidden; transition: flex-basis .32s ease, flex-grow .32s ease, opacity .25s ease; }
      #mh-download-toast .mh-dl-zip-fill { width: 0%; height: 100%; border-radius: 999px; background: #84cc16; transition: width .12s ease-out; }
      #mh-download-toast.is-zipping .mh-dl-track { flex: 1 1 0%; }
      #mh-download-toast.is-zipping .mh-dl-zip-track { flex: 9 1 0%; opacity: 1; }
      #mh-download-toast .mh-dl-close,
      #mh-download-toast .mh-dl-hide { position: absolute; top: -10px; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 999px; background: rgba(17, 20, 26, 0.86); backdrop-filter: blur(8px); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; pointer-events: none; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35); transition: opacity .15s ease, background-color .15s ease; }
      #mh-download-toast .mh-dl-close { right: -10px; }
      #mh-download-toast .mh-dl-hide { right: 22px; }
      #mh-download-toast.is-done .mh-dl-hide { display: none; }
      #mh-download-toast:hover .mh-dl-close,
      #mh-download-toast .mh-dl-close:focus-visible,
      #mh-download-toast:hover .mh-dl-hide,
      #mh-download-toast .mh-dl-hide:focus-visible { opacity: 1; pointer-events: auto; }
      #mh-download-toast .mh-dl-close:hover { background: #ef4444; }
      #mh-download-toast .mh-dl-hide:hover { background: rgba(55, 65, 81, 0.95); }
      #mh-download-toast .mh-dl-close .mh-select-icon,
      #mh-download-toast .mh-dl-hide .mh-select-icon { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
      #mh-download-toast .mh-dl-close .mh-select-icon svg,
      #mh-download-toast .mh-dl-close .mh-select-icon img,
      #mh-download-toast .mh-dl-hide .mh-select-icon svg,
      #mh-download-toast .mh-dl-hide .mh-select-icon img { width: 18px; height: 18px; display: block; object-fit: contain; }
      #mh-download-toast .mh-dl-close .mh-select-icon svg,
      #mh-download-toast .mh-dl-close .mh-select-icon svg *,
      #mh-download-toast .mh-dl-hide .mh-select-icon svg,
      #mh-download-toast .mh-dl-hide .mh-select-icon svg * { fill: none; stroke: #fff; stroke-width: 1.75; }
      #mh-download-toast .mh-dl-close .mh-select-icon img,
      #mh-download-toast .mh-dl-hide .mh-select-icon img { filter: brightness(0) invert(1); }
      #mh-download-edge-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 100002; height: 4px; padding: 0; border: 0; background: rgba(17, 20, 26, 0.72); backdrop-filter: blur(6px); display: flex; align-items: stretch; gap: 0; cursor: pointer; transform: translateY(100%); opacity: 0; visibility: hidden; pointer-events: none; transition: transform .42s cubic-bezier(0.22, 1, 0.36, 1), opacity .32s ease, height .16s ease, visibility 0s linear .32s; }
      #mh-download-edge-bar.is-visible { transform: translateY(0); opacity: 1; visibility: visible; pointer-events: auto; transition: transform .42s cubic-bezier(0.22, 1, 0.36, 1), opacity .32s ease, height .16s ease, visibility 0s; }
      #mh-download-edge-bar:hover { height: 8px; }
      #mh-download-edge-bar.is-zipping { gap: 4px; }
      #mh-download-edge-bar .mh-dl-edge-track { flex: 1 1 100%; height: 100%; overflow: hidden; transition: flex-basis .32s ease, flex-grow .32s ease; }
      #mh-download-edge-bar .mh-dl-edge-fill { width: 0%; height: 100%; background: #f36f21; transition: width .16s ease-out; }
      #mh-download-edge-bar .mh-dl-edge-zip-track { flex: 0 0 0%; opacity: 0; height: 100%; overflow: hidden; transition: flex-basis .32s ease, flex-grow .32s ease, opacity .25s ease; }
      #mh-download-edge-bar .mh-dl-edge-zip-fill { width: 0%; height: 100%; background: #84cc16; transition: width .12s ease-out; }
      #mh-download-edge-bar.is-zipping .mh-dl-edge-track { flex: 1 1 0%; }
      #mh-download-edge-bar.is-zipping .mh-dl-edge-zip-track { flex: 9 1 0%; opacity: 1; }
      #mh-download-cancel-toast { position: fixed; left: 50%; bottom: 102px; transform: translate(-50%, 14px); z-index: 100003; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 11px; background: rgba(17, 20, 26, 0.92); backdrop-filter: blur(8px); color: #fff; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38); opacity: 0; visibility: hidden; pointer-events: none; transition: transform .22s cubic-bezier(0.22, 1, 0.36, 1), opacity .2s ease, visibility 0s linear .2s; }
      #mh-download-cancel-toast.is-visible { transform: translate(-50%, 0); opacity: 1; visibility: visible; pointer-events: auto; transition: transform .22s cubic-bezier(0.22, 1, 0.36, 1), opacity .2s ease, visibility 0s; }
      #mh-download-cancel-toast .mh-dl-cancel-msg { font-size: .85rem; font-weight: 600; white-space: nowrap; }
      #mh-download-cancel-toast .mh-dl-cancel-actions { display: inline-flex; align-items: center; gap: 8px; }
      #mh-download-cancel-toast button { padding: 5px 11px; border: 0; border-radius: 7px; font-size: .8rem; font-weight: 650; cursor: pointer; transition: background-color .15s ease; }
      #mh-download-cancel-toast .mh-dl-btn-continue { background: rgba(255, 255, 255, 0.14); color: #fff; }
      #mh-download-cancel-toast .mh-dl-btn-continue:hover { background: rgba(255, 255, 255, 0.24); }
      #mh-download-cancel-toast .mh-dl-btn-confirm { background: #ef4444; color: #fff; }
      #mh-download-cancel-toast .mh-dl-btn-confirm:hover { background: #dc2626; }

      /* Course List & Cards */
      #moodle-course-hub .mh-layout { position: relative; display: block; }
      #moodle-course-hub .mh-courses { width: 85%; max-width: 85%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; min-width: 0; overflow: visible; padding: 2px 2px 14px; }
      @keyframes mh-shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
      #moodle-course-hub .mh-course-skeleton { position: relative; width: 100%; height: 76px; border-radius: 13px; overflow: hidden; background: rgba(15,23,42,.22); border: 1px solid rgba(148,163,184,.25); box-shadow: 0 3px 12px #12223a12; }
      #moodle-course-hub .mh-course-skeleton::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,.32), transparent); transform: translateX(-100%); animation: mh-shimmer 1.35s ease-in-out infinite; }
      #moodle-course-hub .mh-course { position: relative; width: 100%; min-width: 0; border-radius: 13px; overflow: hidden; background: #EEE; box-shadow: 0 3px 12px #12223a18; contain: layout style; transition: box-shadow .18s ease; }
      #moodle-course-hub .mh-course.is-selected { box-shadow: 0 0 0 2.5px #f36f21, 0 3px 12px #12223a18; }
      #moodle-course-hub .mh-course.is-selected .mh-course-header::before { background-image: linear-gradient(rgba(30, 41, 59, .38), rgba(30, 41, 59, .38)), var(--mh-image, none); }
      #moodle-course-hub .mh-course.is-selected .mh-course-header { background: #3b4252; }
      #moodle-course-hub .mh-course.is-selected .mh-course-header > .mh-hold-tint { opacity: 1; }
      #moodle-course-hub .mh-hold-tint { position: absolute; inset: 0; z-index: 0; background: rgba(255, 255, 255, 0.16); opacity: 0; pointer-events: none; transition: opacity .2s ease; }
      #moodle-course-hub .mh-hold-progress { position: absolute; inset: 0; z-index: 0; background: rgba(255, 255, 255, 0.34); transform-origin: left center; transform: scaleX(0); opacity: 0; pointer-events: none; }
      #moodle-course-hub .mh-course-header { width: 100%; min-height: 76px; padding: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; position: relative; z-index: 2; isolation: isolate; overflow: hidden; background: #000; cursor: pointer; }
      #moodle-course-hub .mh-course-header::before { content: ''; position: absolute; inset: 0; z-index: -1; background-image: linear-gradient(rgba(0, 0, 0, .35), rgba(0, 0, 0, .35)), var(--mh-image, none); background-size: cover; background-position: center; }
      #moodle-course-hub .mh-course.is-starred .mh-course-header::after,
      #moodle-course-hub .mh-course.is-starring .mh-course-header::after,
      #moodle-course-hub .mh-course.is-unstarring .mh-course-header::after { content: ''; position: absolute; top: 50%; right: 1.5rem; width: 112px; height: 112px; transform: translateY(-50%) rotate(30deg) scale(1); background: url('${ICONS.starCourse}') center/contain no-repeat; filter: brightness(0) invert(1); opacity: 0; pointer-events: none; z-index: 0; }
      #moodle-course-hub .mh-course.is-starred .mh-course-header::after { opacity: .4; }
      #moodle-course-hub .mh-course.is-starring .mh-course-header::after { opacity: .4; animation: mh-star-appear .72s cubic-bezier(.2,.8,.2,1) both; }
      #moodle-course-hub .mh-course.is-starring.is-star-delayed .mh-course-header::after { animation-delay: var(--mh-star-delay, .25s); }
      #moodle-course-hub .mh-course.is-unstarring .mh-course-header::after { animation: mh-star-disappear .28s ease-out forwards; }
      @keyframes mh-star-appear { 0% { transform: translateY(-50%) rotate(-150deg) scale(.16); opacity: 0; } 75% { transform: translateY(-50%) rotate(30deg) scale(1.06); opacity: .7; } 100% { transform: translateY(-50%) rotate(30deg) scale(1); opacity: .4; } }
      @keyframes mh-star-disappear { 0% { transform: translateY(-50%) rotate(30deg) scale(1); opacity: .4; } 100% { transform: translateY(-50%) rotate(30deg) scale(.88); opacity: 0; } }
      #moodle-course-hub .mh-course-toggle { position: relative; z-index: 1; flex: 1; min-width: 0; min-height: 50px; padding: 0; border: 0; background: transparent; text-align: left; cursor: pointer; color: #fff; font-size: 1.08rem; font-weight: 600; }
      #moodle-course-hub .mh-course-name { display: block; min-width: 0; color: #fff; text-shadow: 0 1px 3px #000; overflow-wrap: anywhere; }
      #moodle-course-hub .mh-course-actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; flex-shrink: 0; }
      #moodle-course-hub .mh-course-notif { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border: 0; border-radius: 999px; background: #f36f21; color: #fff; font-size: .74rem; font-weight: 700; white-space: nowrap; cursor: pointer; box-shadow: 0 1px 4px #0006; transition: transform .15s ease, background-color .15s ease; }
      #moodle-course-hub .mh-course-notif[hidden] { display: none; }
      #moodle-course-hub .mh-course-notif:hover { background: #d95b12; transform: scale(1.04); }
      #moodle-course-hub .mh-course-actions a, #moodle-course-hub .mh-course-actions button.mh-course-ctrl { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 7px 9px; border: 0; border-radius: 7px; background: #111; color: #efefef; text-decoration: none; font-size: .76rem; font-weight: 600; white-space: nowrap; cursor: pointer; }
      #moodle-course-hub .mh-course-actions img { width: 17px; height: 17px; filter: brightness(0) invert(1); }
      #moodle-course-hub .mh-course-actions a:hover, #moodle-course-hub .mh-course-actions button.mh-course-ctrl:hover { background: #282828; color: #fff; }
      #moodle-course-hub.has-selection .mh-course-actions { display: none; }
      #moodle-course-hub .mh-course-select-box { display: none; position: relative; z-index: 1; align-self: stretch; flex-direction: column; align-items: center; justify-content: center; gap: 0; min-width: 58px; margin: -12px -12px -12px 0; padding: 8px 14px; border: 0; border-radius: 0; background: rgba(17, 17, 17, 0.76); color: #fff; font-size: .76rem; font-weight: 650; line-height: 1.1; font-variant-numeric: tabular-nums; cursor: pointer; flex-shrink: 0; transition: background-color .15s ease; }
      #moodle-course-hub.has-selection .mh-course-select-box { display: inline-flex; }
      #moodle-course-hub .mh-course-select-box:hover { background: rgba(40, 40, 40, 0.9); }
      #moodle-course-hub .mh-course-select-box .mh-select-icon { width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
      #moodle-course-hub .mh-course-select-box .mh-select-icon svg,
      #moodle-course-hub .mh-course-select-box .mh-select-icon img { width: 28px; height: 28px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-course-select-box .mh-select-icon svg,
      #moodle-course-hub .mh-course-select-box .mh-select-icon svg * { fill: none; stroke: #fff; stroke-width: 1.5; }
      #moodle-course-hub .mh-course-select-box .mh-select-icon img { filter: brightness(0) invert(1); opacity: .88; }
      #moodle-course-hub .mh-course-select-box[data-state="partial"] .mh-select-icon svg,
      #moodle-course-hub .mh-course-select-box[data-state="partial"] .mh-select-icon svg *,
      #moodle-course-hub .mh-course-select-box[data-state="all"] .mh-select-icon svg,
      #moodle-course-hub .mh-course-select-box[data-state="all"] .mh-select-icon svg * { fill: none; stroke: #fff; }
      #moodle-course-hub .mh-course-select-box[data-state="partial"] .mh-select-icon img,
      #moodle-course-hub .mh-course-select-box[data-state="all"] .mh-select-icon img { filter: invert(81%) sepia(24%) saturate(1352%) hue-rotate(174deg) brightness(102%) contrast(98%); opacity: 1; }
      #moodle-course-hub .mh-select-count { max-height: 0; opacity: 0; margin-top: 0; overflow: hidden; transform: translateY(4px); transition: max-height .24s cubic-bezier(0.22, 1, 0.36, 1), opacity .2s ease, margin-top .24s cubic-bezier(0.22, 1, 0.36, 1), transform .24s cubic-bezier(0.22, 1, 0.36, 1); }
      #moodle-course-hub .mh-select-count:not(:empty) { max-height: 1.3em; opacity: 1; margin-top: 3px; transform: translateY(0); }
      #moodle-course-hub .mh-course-menu { position: fixed; z-index: 100001; min-width: 185px; margin: 0; padding: 6px; list-style: none; border: 1px solid #cbd4e1; border-radius: 10px; background: var(--bs-body-bg, #fff); color: var(--bs-body-color, #182235); box-shadow: 0 8px 24px #12223a29; }
      #moodle-course-hub .mh-course-menu[hidden] { display: none; }
      #moodle-course-hub .mh-course-menu button { width: 100%; padding: 8px 10px; border: 0; border-radius: 7px; background: transparent; color: inherit; font-size: .86rem; text-align: left; display: flex; align-items: center; gap: 8px; cursor: pointer; }
      #moodle-course-hub .mh-course-menu button img { width: 16px; height: 16px; object-fit: contain; flex-shrink: 0; }
      #moodle-course-hub .mh-course-menu button:hover { background: color-mix(in srgb, #87ceeb 18%, transparent); }

      /* Sections & Folder Rail (single-reflow FLIP animated, zero black bleed-through) */
      #moodle-course-hub .mh-sections { display: none; position: relative; z-index: 1; background: #EEE; box-shadow: inset 0 1px 0 #333; contain: layout paint style; }
      #moodle-course-hub .mh-course.is-open > .mh-sections { display: block; }
      #moodle-course-hub .mh-sections-inner { width: 100%; min-width: 0; padding: 10px 14px 12px; }
      #moodle-course-hub .mh-section-rail { width: 100%; min-width: 0; display: flex; align-items: flex-end; gap: 4px; overflow-x: auto; overflow-y: hidden; padding: 4px 0 0; position: relative; z-index: 2; overscroll-behavior-x: contain; scrollbar-width: none; -ms-overflow-style: none; }
      #moodle-course-hub .mh-section-rail::-webkit-scrollbar { display: none; width: 0; height: 0; background: transparent; }
      #moodle-course-hub .mh-section { position: relative; flex: 0 0 auto; min-width: 0; max-width: 210px; display: flex; }
      #moodle-course-hub .mh-section.is-expanded { z-index: 3; }
      #moodle-course-hub .mh-section-title { width: 100%; height: 2.45rem; padding: 0 14px; border: 1px solid #cbd4e1; border-bottom: 0; border-radius: 9px 9px 0 0; background: #e2e8f0; color: #334155; font-weight: 650; font-size: .9rem; line-height: 1.15; text-align: center; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; overflow: hidden; transition: background-color .15s ease, color .15s ease, border-color .15s ease; }
      #moodle-course-hub .mh-section-folder-icon { width: 15px; height: 15px; flex: 0 0 15px; display: block; object-fit: contain; opacity: .82; }
      #moodle-course-hub .mh-section-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #moodle-course-hub .mh-section-title:hover { background: #edf2f7; color: #0f172a; }
      #moodle-course-hub .mh-section-title.mh-title-long { font-size: .82rem; }
      #moodle-course-hub .mh-section-title.mh-title-short { text-align: center; }
      #moodle-course-hub .mh-section-title.mh-title-assignments { font-size: .9rem; }
      #moodle-course-hub .mh-section.is-expanded .mh-section-title { background: #fff; color: #17243a; border-color: #f36f21; padding-bottom: 1px; }
      #moodle-course-hub.has-selection .mh-section.is-folder-selected:not(.is-expanded) .mh-section-title { background: #f3f7fb; }
      #moodle-course-hub.has-selection .mh-section.is-folder-selected:not(.is-expanded) .mh-section-title:hover { background: #f8fafc; }
      #moodle-course-hub.has-selection .mh-section-title { padding-left: 34px; }
      #moodle-course-hub.has-selection .mh-section-folder-icon { display: none; }
      #moodle-course-hub .mh-folder-select-btn { display: none; position: absolute; left: 6px; top: 50%; transform: translateY(-50%); z-index: 2; width: 1.5rem; height: 1.5rem; padding: 0; border: 0; background: transparent; align-items: center; justify-content: center; cursor: pointer; }
      #moodle-course-hub.has-selection .mh-folder-select-btn { display: inline-flex; }
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon { width: 1.5rem; height: 1.5rem; display: inline-flex; align-items: center; justify-content: center; }
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon svg,
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon img { width: 1.5rem; height: 1.5rem; display: block; object-fit: contain; }
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon svg,
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon svg * { fill: none; stroke: #0005; stroke-width: 1.5; }
      #moodle-course-hub .mh-folder-select-btn:hover .mh-select-icon svg,
      #moodle-course-hub .mh-folder-select-btn:hover .mh-select-icon svg * { fill: rgba(51, 238, 255, 0.55); stroke: #0005; }
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected .mh-select-icon svg,
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected .mh-select-icon svg * { fill: #3ef; stroke: #fff; }
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected:hover .mh-select-icon svg,
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected:hover .mh-select-icon svg * { fill: rgba(51, 238, 255, 0.55); stroke: #fff; }
      #moodle-course-hub .mh-folder-select-btn .mh-select-icon img { filter: none; opacity: .9; }
      #moodle-course-hub .mh-folder-select-btn:hover .mh-select-icon img { opacity: .65; filter: invert(81%) sepia(24%) saturate(1352%) hue-rotate(174deg) brightness(102%) contrast(98%); }
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected .mh-select-icon img { opacity: 1; filter: invert(76%) sepia(32%) saturate(1450%) hue-rotate(174deg) brightness(98%) contrast(96%); }
      #moodle-course-hub .mh-folder-select-btn.is-folder-selected:hover .mh-select-icon img { opacity: .65; filter: invert(81%) sepia(24%) saturate(1352%) hue-rotate(174deg) brightness(102%) contrast(98%); }
      #moodle-course-hub .mh-tab-panel { width: 100%; height: 7.5rem; background: #fff; border: 1px solid #cbd4e1; border-radius: 0 0 9px 9px; position: relative; z-index: 1; margin-top: -1px; overflow: hidden; overscroll-behavior-x: contain; scrollbar-width: none; -ms-overflow-style: none; }
      #moodle-course-hub .mh-tab-panel::-webkit-scrollbar { display: none; width: 0; height: 0; background: transparent; }
      #moodle-course-hub .mh-tab-panel.has-active { overflow-x: auto; overflow-y: hidden; }
      #moodle-course-hub .mh-tab-placeholder { height: 100%; margin: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: #64748b; font-size: .88rem; font-weight: 500; }
      #moodle-course-hub .mh-tab-folder-wrap { position: relative; display: inline-flex; align-items: center; justify-content: center; padding-top: 10px; }
      #moodle-course-hub .mh-tab-folder-icon { width: 34px; height: 34px; object-fit: contain; display: block; opacity: .85; }
      #moodle-course-hub .mh-tab-loading-dot { position: absolute; top: 0; left: 50%; width: 15px; height: 15px; margin-left: -7.5px; object-fit: contain; animation: mh-pulse 1.15s ease-in-out infinite; }
      #moodle-course-hub .mh-tab-loading-dot[hidden] { display: none; }
      #moodle-course-hub .mh-tab-placeholder-text { margin: 0; position: relative; }
      #moodle-course-hub .mh-tab-placeholder-timer,
      #moodle-course-hub .mh-course-loading-timer { position: absolute; top: calc(100% + 2px); left: 50%; transform: translateX(-50%); margin: 0; font-size: .72rem; font-weight: 100; color: hsl(219, 28%, 83%); line-height: 1.2; white-space: nowrap; font-variant-numeric: tabular-nums; pointer-events: none; }
      #moodle-course-hub .mh-tab-placeholder-timer.is-overdue,
      #moodle-course-hub .mh-course-loading-timer.is-overdue { color: hsl(0, 42%, 78%); }
      #moodle-course-hub .mh-course-loading-wrap { position: relative; display: inline-flex; align-items: center; justify-content: center; }

      /* Activity Tiles */
      #moodle-course-hub .mh-activities { width: max-content; min-width: 100%; height: 100%; list-style: none; margin: 0; padding: 8px 10px; display: flex; flex-wrap: nowrap; gap: 6px; align-items: stretch; justify-content: flex-start; }
      #moodle-course-hub .mh-activities li:not(.mh-subfolder-group) { position: relative; flex: 0 0 auto; width: max-content; min-width: 5rem; max-width: 10rem; height: 100%; min-height: 0; border-radius: 6px; overflow: hidden; background: #e2e8f0; border: 1px solid #cbd4e1; transition: background-color .15s ease; }
      #moodle-course-hub .mh-activities a:not(.mh-discussion-bubble), #moodle-course-hub .mh-activities button { width: 100%; min-width: 5rem; height: 100%; padding: 5px; border: 0; background: transparent; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #000; text-decoration: none; font-size: .68rem; line-height: 1.15; overflow-wrap: anywhere; cursor: pointer; }
      #moodle-course-hub .mh-activities a.mh-discussion-bubble { position: absolute; top: 4px; right: 4px; z-index: 2; width: 28px; height: 28px; min-width: 0; padding: 4px; border-radius: 999px; background: #fff; border: 1px solid #cbd5e1; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 1px 3px #0f172a1a; transition: transform .15s ease, border-color .15s ease; }
      #moodle-course-hub .mh-activities a.mh-discussion-bubble:hover { transform: scale(1.08); border-color: #94a3b8; background: #fff; }
      #moodle-course-hub .mh-activities a.mh-discussion-bubble img { width: 17px; height: 17px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-activities li:not(.mh-subfolder-group):hover:not(:has(.mh-discussion-bubble:hover)) { background: #edf2f7; }
      #moodle-course-hub .mh-activities a:not(.mh-discussion-bubble):hover, #moodle-course-hub .mh-activities button:hover { color: #000; }
      #moodle-course-hub .mh-type { display: block; font-size: .55rem; color: #475569; margin-top: 3px; }
      #moodle-course-hub .mh-activity-icon { width: 24px; height: 24px; object-fit: contain; margin-bottom: 5px; }
      #moodle-course-hub .mh-activity-label { display: block; }

      /* Note Modal */
      #moodle-course-hub .mh-note-overlay { position: fixed; inset: 0; z-index: 100000; background: #000b; display: flex; align-items: center; justify-content: center; padding: 20px; }
      #moodle-course-hub .mh-note-dialog { max-width: 820px; width: 100%; max-height: 84vh; overflow: auto; background: #fff; color: #17243a; border: 1px solid #cbd5e1; border-radius: 14px; padding: 20px 22px; white-space: normal; box-shadow: 0 18px 48px #0f172a40; }
      #moodle-course-hub .mh-note-dialog h3 { margin: 0 0 12px; padding-right: 76px; font-size: 1.15rem; font-weight: 700; color: #0f172a; }
      #moodle-course-hub .mh-note-close { float: right; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 0; background: transparent; color: #17243a; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; opacity: .7; transition: opacity .15s ease; }
      #moodle-course-hub .mh-note-close:hover { background: transparent; opacity: 1; }
      #moodle-course-hub .mh-note-close .mh-select-icon { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
      #moodle-course-hub .mh-note-close .mh-select-icon svg,
      #moodle-course-hub .mh-note-close .mh-select-icon img { width: 18px; height: 18px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-note-close .mh-select-icon svg,
      #moodle-course-hub .mh-note-close .mh-select-icon svg * { fill: none; stroke: #334155; stroke-width: 1.75; }
      #moodle-course-hub .mh-note-body { line-height: 1.5; font-size: .92rem; color: #1e293b; overflow-wrap: anywhere; }
      #moodle-course-hub .mh-note-body.is-plain { white-space: pre-wrap; }
      #moodle-course-hub .mh-note-body h4, #moodle-course-hub .mh-note-body h5 { margin: 12px 0 6px; color: #0f172a; font-weight: 700; }
      #moodle-course-hub .mh-note-body p { margin: 0 0 8px; }
      #moodle-course-hub .mh-note-body ul, #moodle-course-hub .mh-note-body ol { padding-left: 20px; margin: 6px 0 10px; }
      #moodle-course-hub .mh-note-body img { max-width: 100%; height: auto; border-radius: 8px; display: block; margin: 8px 0; }
      #moodle-course-hub .mh-note-body table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: .85rem; display: block; overflow-x: auto; }
      #moodle-course-hub .mh-note-body th, #moodle-course-hub .mh-note-body td { border: 1px solid #cbd5e1; padding: 6px 9px; vertical-align: top; text-align: left; }
      #moodle-course-hub .mh-note-body .warning-block { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 10px 12px; border-radius: 6px; margin: 10px 0; }
      #moodle-course-hub .mh-note-body .info-block { background: #eff6ff; border-left: 4px solid #3b82f6; padding: 10px 12px; border-radius: 6px; margin: 10px 0; }
      #moodle-course-hub .mh-note-part + .mh-note-part { margin-top: 12px; padding-top: 12px; border-top: 1px solid #e2e8f0; }

      /* Loading Indicators */
      @keyframes mh-pulse { 0%, 100% { transform: scale(.76); opacity: .65; } 50% { transform: scale(1.18); opacity: 1; } }
      #moodle-course-hub .mh-plug { display: inline-flex; align-items: center; justify-content: center; gap: 8px; color: #64748b; font-size: .86rem; }
      #moodle-course-hub .mh-plug[hidden] { display: none; }
      #moodle-course-hub .mh-plug img { width: 20px; height: 20px; object-fit: contain; animation: mh-pulse 1.15s ease-in-out infinite; }
      #moodle-course-hub .mh-plug-block { width: 100%; padding: 14px 0; }
      #moodle-course-hub .mh-folder-plug { position: absolute; top: 6px; right: 6px; z-index: 4; pointer-events: none; }
      #moodle-course-hub .mh-folder-plug img { width: 14px; height: 14px; }

      /* Dashboard Drawer */
      #moodle-course-hub .mh-side { position: fixed; top: 4.5rem; right: calc(20px + 1rem); z-index: 1000; width: min(380px, 92vw); max-height: calc(100vh - 5.5rem); overflow: auto; border-radius: 14px; padding: 18px; background: #fff; color: #17243a; border: 1px solid #cbd5e1; box-shadow: 0 14px 38px #0f172a33; }
      #moodle-course-hub #mh-tasks { max-height: 360px; overflow-y: auto; padding-right: 4px; }
      #moodle-course-hub .mh-side[hidden] { display: none; }
      #moodle-course-hub .mh-side-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
      #moodle-course-hub .mh-side-head-actions { display: inline-flex; align-items: center; gap: 8px; }
      #mh-dash-close-btn { width: 28px; height: 28px; padding: 0; border: 1px solid #cbd5e1; border-radius: 7px; background: #f8fafc; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background-color .15s ease; }
      #mh-dash-close-btn:hover { background: #e2e8f0; }
      #mh-dash-close-btn img { width: 16px; height: 16px; display: block; object-fit: contain; }
      #moodle-course-hub .mh-side h2 { color: #17243a; font-size: 1.2rem; margin: 0; }
      #moodle-course-hub .mh-side .mh-muted { color: #64748b; }
      #moodle-course-hub .mh-dash-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 4px; }
      #moodle-course-hub .mh-activities li.mh-subfolder-group { position: relative; flex: 0 0 auto; height: 100%; display: flex; align-items: flex-end; padding: 11px 6px 0; border: 1px solid var(--mh-subfolder-border, #cbd4e1); border-radius: 8px; background: #f8fafc; overflow: visible; width: auto; min-width: 0; max-width: none; transition: background-color .15s ease; }
      #moodle-course-hub .mh-activities li.mh-subfolder-group:hover:not(:has(.mh-subfolder-items li:hover)) { background: transparent; }
      #moodle-course-hub .mh-activities li.mh-subfolder-group.is-collapsed { width: max-content; min-width: 5rem; max-width: 7rem; padding: 0; align-items: center; justify-content: center; cursor: pointer; }
      #moodle-course-hub .mh-activities button.mh-subfolder-collapsed-body .mh-activity-label { max-width: 100%; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; }
      #moodle-course-hub .mh-activities li.mh-subfolder-group.is-collapsed:hover { background: transparent; }
      #moodle-course-hub .mh-subfolder-label { position: absolute; top: -7px; left: 8px; max-width: calc(100% - 16px); padding: 0 5px; background: #fff; color: #475569; font-size: .64rem; font-weight: 650; line-height: 1.2; display: inline-flex; align-items: center; border-radius: 4px; cursor: pointer; z-index: 2; }
      #moodle-course-hub .mh-subfolder-group.is-collapsed .mh-subfolder-label { opacity: 0; pointer-events: none; }
      #moodle-course-hub .mh-subfolder-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #moodle-course-hub .mh-activities button.mh-subfolder-collapsed-body { display: none; width: 100%; min-width: 5rem; height: 100%; padding: 5px; border: 0; background: transparent; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #000; font-size: .68rem; line-height: 1.15; overflow-wrap: anywhere; cursor: pointer; }
      #moodle-course-hub .mh-activities button.mh-subfolder-collapsed-body[hidden] { display: none; }
      #moodle-course-hub .mh-activities button.mh-subfolder-collapsed-body.is-loading .mh-activity-icon { animation: mh-pulse 1.15s ease-in-out infinite; }
      #moodle-course-hub .mh-subfolder-group.is-collapsed button.mh-subfolder-collapsed-body { display: flex; }
      #moodle-course-hub .mh-subfolder-group.is-collapsed .mh-subfolder-items { display: none; }
      #moodle-course-hub .mh-subfolder-items { display: flex; flex-wrap: nowrap; gap: 5px; height: 100%; list-style: none; margin: 0; padding: 0; align-items: stretch; }
      #moodle-course-hub .mh-subfolder-items > li { height: 100%; }
      #moodle-course-hub .mh-subfolder-items > li > a:not(.mh-discussion-bubble),
      #moodle-course-hub .mh-subfolder-items > li > button { padding: 3px 5px; }
      #moodle-course-hub .mh-subfolder-items .mh-activity-icon { width: 20px; height: 20px; margin-bottom: 3px; }
      #moodle-course-hub .mh-note-dialog.mh-settings-dialog { max-width: 540px; }
      #moodle-course-hub .mh-settings-list { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
      #moodle-course-hub .mh-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 13px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; }
      #moodle-course-hub .mh-setting-info { display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1; }
      #moodle-course-hub .mh-setting-icon { width: 22px; height: 22px; flex: 0 0 22px; object-fit: contain; opacity: .82; }
      #moodle-course-hub .mh-setting-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      #moodle-course-hub .mh-setting-title { font-size: .92rem; font-weight: 650; color: #0f172a; line-height: 1.25; }
      #moodle-course-hub .mh-setting-desc { font-size: .78rem; color: #64748b; line-height: 1.3; }
      #moodle-course-hub .mh-dash-group { position: relative; display: inline-flex; gap: 3px; padding: 3px; border-radius: 9px; background: #f1f5f9; border: 1px solid #e2e8f0; flex-shrink: 0; }
      #moodle-course-hub .mh-seg-thumb { position: absolute; top: 3px; bottom: 3px; left: 0; border-radius: 6px; background: #fff; box-shadow: 0 1px 3px #0f172a1a; pointer-events: none; z-index: 0; transition: transform .22s cubic-bezier(0.22, 1, 0.36, 1), width .22s cubic-bezier(0.22, 1, 0.36, 1); }
      #moodle-course-hub .mh-seg-thumb.is-instant { transition: none !important; }
      #moodle-course-hub .mh-dash-pill { position: relative; z-index: 1; border: 0; border-radius: 6px; padding: 4px 9px; background: transparent; color: #475569; font-size: .76rem; font-weight: 600; cursor: pointer; transition: color .18s ease; }
      #moodle-course-hub .mh-dash-pill:hover { color: #0f172a; }
      #moodle-course-hub .mh-dash-pill.is-active { background: transparent; color: #f36f21; }
      #moodle-course-hub.is-reduced-motion .mh-seg-thumb,
      #moodle-course-hub.is-reduced-motion .mh-dash-pill,
      #moodle-course-hub.is-reduced-motion #mh-download-btn,
      #moodle-course-hub.is-reduced-motion .mh-course,
      #moodle-course-hub.is-reduced-motion .mh-hold-tint,
      #moodle-course-hub.is-reduced-motion .mh-course-select-box,
      #moodle-course-hub.is-reduced-motion .mh-select-count { transition: none !important; }
      #moodle-course-hub.is-reduced-motion .mh-course.is-starring .mh-course-header::after,
      #moodle-course-hub.is-reduced-motion .mh-course.is-starring.is-star-delayed .mh-course-header::after { animation: none !important; animation-delay: 0s !important; }
      #moodle-course-hub.is-reduced-motion #mh-download-toast .mh-dl-bars { display: none !important; }
      #moodle-course-hub.is-reduced-motion #mh-download-edge-bar .mh-dl-edge-fill,
      #moodle-course-hub.is-reduced-motion #mh-download-edge-bar .mh-dl-edge-zip-fill { display: none !important; }
      #moodle-course-hub.is-reduced-motion #mh-download-toast.is-fetching .mh-dl-left img { animation: none !important; }
      #moodle-course-hub .mh-task { position: relative; display: flex; flex-direction: column; min-height: 102px; gap: 8px; color: #17243a; text-decoration: none; border-radius: 9px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 11px 12px; margin: 10px 0; transition: background-color .15s ease, border-color .15s ease; }
      #moodle-course-hub .mh-task:hover { background: #eef4ff; border-color: #bfd4f7; color: #0f172a; }
      #moodle-course-hub .mh-task-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      #moodle-course-hub .mh-task-status { width: 18px; height: 18px; object-fit: contain; flex-shrink: 0; }
      #moodle-course-hub .mh-task-body { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 3px; padding: 2px 0; }
      #moodle-course-hub .mh-task-title { display: block; font-weight: 600; }
      #moodle-course-hub .mh-task-meta { display: block; font-size: .78rem; color: #475569; }
      #moodle-course-hub .mh-task-dates { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; font-size: .76rem; color: #334155; }
      #moodle-course-hub .mh-task-date-sep { width: 15px; height: 15px; object-fit: contain; opacity: .8; }
      #moodle-course-hub .mh-badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: .71rem; font-weight: 600; background: #dbeafe; color: #1d4ed8; }
      #moodle-course-hub .mh-task.is-past .mh-badge { background: transparent; color: #334155; }
      #moodle-course-hub .mh-badge.is-quiz { background: #ede9fe; color: #6d28d9; }
      #moodle-course-hub .mh-task.is-past .mh-badge.is-quiz { background: transparent; color: #334155; }

      @media (max-width: 960px) {
        #moodle-course-hub .mh-heading, #moodle-course-hub .mh-courses { width: 100%; max-width: 100%; }
      }
      @media (prefers-reduced-motion: reduce) {
        #moodle-course-hub .mh-plug img, #moodle-course-hub .mh-tab-loading-dot, #moodle-course-hub .mh-course-skeleton::after { animation: none; }
        #moodle-course-hub .mh-course.is-starring .mh-course-header::after { animation: none; transform: translateY(-50%) rotate(30deg) scale(1); opacity: .4; }
        #moodle-course-hub .mh-course.is-unstarring .mh-course-header::after { animation: none; opacity: 0; }
      }
    `;
    document.head.append(style);
  }

  // ---------------------------------------------------------------------------
  // ZIP Export Helpers (PKZIP Store + UTF-8 + CRC-32)
  // ---------------------------------------------------------------------------
  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[i] = c >>> 0;
    }
    return table;
  })();

  async function crc32Async(bytes, onChunk, waitIfPaused = null) {
    let crc = 0xffffffff;
    const CHUNK = 2 * 1024 * 1024;
    let sliceStart = performance.now();
    for (let offset = 0; offset < bytes.length; offset += CHUNK) {
      const end = Math.min(bytes.length, offset + CHUNK);
      for (let i = offset; i < end; i++) {
        crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
      }
      onChunk?.(end - offset);
      if (waitIfPaused) await waitIfPaused();
      if (end < bytes.length && performance.now() - sliceStart >= 12) {
        await new Promise(r => setTimeout(r, 0));
        sliceStart = performance.now();
      }
    }
    if (bytes.length === 0) onChunk?.(0);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function sanitizeZipSegment(name, fallback = 'item') {
    const cleaned = String(name || '')
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/g, '');
    return cleaned || fallback;
  }

  function dedupeZipName(name, usedSet, preserveExt = false) {
    const key = name.toLowerCase();
    if (!usedSet.has(key)) {
      usedSet.add(key);
      return name;
    }
    const dotIdx = preserveExt ? name.lastIndexOf('.') : -1;
    const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
    const ext = dotIdx > 0 ? name.slice(dotIdx) : '';
    let n = 2;
    while (true) {
      const candidate = `${base} (${n})${ext}`;
      const cKey = candidate.toLowerCase();
      if (!usedSet.has(cKey)) {
        usedSet.add(cKey);
        return candidate;
      }
      n++;
    }
  }

  async function buildZipBlobAsync(entries, onProgress = null, waitIfPaused = null) {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const totalBytes = entries.reduce((sum, e) => sum + (e.data?.byteLength ?? e.data?.length ?? 0), 0);
    let processedBytes = 0;
    let lastYield = performance.now();

    for (let idx = 0; idx < entries.length; idx++) {
      const entry = entries[idx];
      const nameBytes = encoder.encode(entry.path);
      const data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
      if (waitIfPaused) await waitIfPaused();
      const crc = await crc32Async(data, delta => {
        processedBytes += delta;
        const pct = totalBytes > 0 ? (processedBytes / totalBytes) * 100 : ((idx + 1) / Math.max(1, entries.length)) * 100;
        onProgress?.(pct, entry.path);
      }, waitIfPaused);
      if (performance.now() - lastYield >= 12) {
        await new Promise(r => setTimeout(r, 0));
        lastYield = performance.now();
      }

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, data);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + data.length;
    }

    const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
  }

  // ---------------------------------------------------------------------------
  // Utilities & Parsers
  // ---------------------------------------------------------------------------
  function safeImage(value) {
    if (!value || value.startsWith('data:image/')) return value || '';
    try {
      const u = new URL(value, location.href);
      return u.origin === location.origin ? u.href : '';
    } catch {
      return '';
    }
  }

  const MOODLE_MONTH_PREFIXES = [
    ['jan', 0], ['янв', 0], ['ene', 0],
    ['feb', 1], ['фев', 1], ['fév', 1],
    ['mar', 2], ['мар', 2], ['mär', 2],
    ['apr', 3], ['апр', 3], ['avr', 3], ['abr', 3],
    ['may', 4], ['май', 4], ['мая', 4], ['mai', 4],
    ['jun', 5], ['июн', 5], ['jui', 5],
    ['jul', 6], ['июл', 6],
    ['aug', 7], ['авг', 7], ['aoû', 7], ['ago', 7],
    ['sep', 8], ['сен', 8], ['set', 8],
    ['oct', 9], ['окт', 9], ['okt', 9],
    ['nov', 10], ['ноя', 10],
    ['dec', 11], ['дек', 11], ['dez', 11], ['déc', 11], ['dic', 11]
  ];

  function resolveMoodleMonth(rawMonth) {
    const clean = String(rawMonth || '').toLowerCase().replace(/\./g, '').trim();
    if (!clean) return undefined;
    if (/^(?:juin|jun)/i.test(clean)) return 5;
    if (/^(?:juil|jul)/i.test(clean)) return 6;
    for (const [prefix, idx] of MOODLE_MONTH_PREFIXES) {
      if (clean.startsWith(prefix)) return idx;
    }
    return undefined;
  }

  function toMoodleTimezoneDate(year, month, day, hour = 0, minute = 0) {
    const targetUtc = Date.UTC(year, month, day, hour, minute);
    try {
      const approx = new Date(targetUtc);
      const tzDate = new Date(approx.toLocaleString('en-US', { timeZone: MOODLE_TZ }));
      const utcDate = new Date(approx.toLocaleString('en-US', { timeZone: 'UTC' }));
      const diff = tzDate - utcDate;
      return Number.isFinite(diff) ? new Date(targetUtc - diff) : new Date(year, month, day, hour, minute);
    } catch {
      return new Date(year, month, day, hour, minute);
    }
  }

  function parseDateInMoodleTimezone(text) {
    if (!text) return null;
    const s = String(text).replace(/\s+/g, ' ').trim();

    // Day Month Year[, Time] (e.g., "Tuesday, 1 September 2026, 12:00 AM" or "вторник, 1 сентября 2026, 23:59" or "1 сент. 2026 г., 23:59")
    let m = s.match(/(\d{1,2})\.?\s+([\p{L}.]+)\s+(\d{4})(?:\s*г\.?)?,?\s+(?:в\s+)?(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/iu);
    if (m) {
      const month = resolveMoodleMonth(m[2]);
      if (month !== undefined) {
        let hour = Number(m[4]);
        const ampm = m[6]?.toUpperCase();
        if (ampm === 'PM' && hour < 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
        return toMoodleTimezoneDate(Number(m[3]), month, Number(m[1]), hour, Number(m[5]));
      }
    }

    // Month Day, Year[, Time] (e.g., "September 1, 2026, 12:00 AM")
    m = s.match(/([\p{L}.]+)\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/iu);
    if (m) {
      const month = resolveMoodleMonth(m[1]);
      if (month !== undefined) {
        let hour = Number(m[4]);
        const ampm = m[6]?.toUpperCase();
        if (ampm === 'PM' && hour < 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
        return toMoodleTimezoneDate(Number(m[3]), month, Number(m[2]), hour, Number(m[5]));
      }
    }

    // Numeric DD.MM.YYYY or DD/MM/YYYY with optional time
    m = s.match(/\b(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})[,\s]+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (m) {
      let hour = Number(m[4]);
      const ampm = m[6]?.toUpperCase();
      if (ampm === 'PM' && hour < 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      return toMoodleTimezoneDate(Number(m[3]), Number(m[2]) - 1, Number(m[1]), hour, Number(m[5]));
    }

    // ISO YYYY-MM-DD with optional time
    m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})(?:[T,\s]+(\d{1,2}):(\d{2}))?/);
    if (m) {
      return toMoodleTimezoneDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0));
    }

    const fallback = new Date(s);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }

  function parseFilenameFromDisposition(header) {
    if (!header) return '';
    const utf8 = header.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i);
    if (utf8) {
      try { return decodeURIComponent(utf8[1].trim().replace(/^["']|["']$/g, '')); } catch { return utf8[1].trim(); }
    }
    const plain = header.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);
    return (plain?.[1] || plain?.[2] || '').trim();
  }

  function filenameFromUrl(urlStr) {
    try {
      const parts = new URL(urlStr, location.href).pathname.split('/').filter(Boolean);
      return decodeURIComponent(parts[parts.length - 1] || '');
    } catch {
      return '';
    }
  }

  function simplifyFolderTitle(title) {
    const clean = title.replace(/\s+/g, ' ').trim();
    const week = clean.match(/\b(Week\s*\d+)\b/i);
    if (week) return week[1].replace(/\s+/, ' ');
    const colon = clean.match(/^([^:]{2,20}):/);
    if (colon) return colon[1].trim();
    return clean;
  }

  function isEduwikiUrl(urlStr) {
    if (!urlStr) return false;
    try {
      const host = new URL(urlStr, location.href).hostname.toLowerCase();
      return host === 'eduwiki.innopolis.university' || host.endsWith('.eduwiki.innopolis.university');
    } catch {
      return /eduwiki\.innopolis\.university/i.test(String(urlStr));
    }
  }

  function stripPdfForceDownload(urlStr) {
    if (!urlStr) return urlStr;
    try {
      const u = new URL(urlStr, location.href);
      if (/\.pdf$/i.test(u.pathname) && u.searchParams.get('forcedownload') === '1') {
        u.searchParams.delete('forcedownload');
      }
      return u.href;
    } catch {
      return String(urlStr).replace(/(\.pdf)\?forcedownload=1\b/i, '$1');
    }
  }

  function getFileExtensionLabel(activity) {
    const urlForCheck = activity?.resolvedUrl || activity?.url || '';
    if (isEduwikiUrl(urlForCheck)) return 'Wiki';
    if (activity?.isUrlLink || activity?.type === 'URL') return 'URL';
    const candidates = [
      activity?.resolvedName,
      filenameFromUrl(activity?.resolvedUrl),
      filenameFromUrl(activity?.url),
      activity?.name
    ].filter(Boolean);
    for (const cand of candidates) {
      const clean = String(cand).split(/[?#]/)[0].trim();
      const ext = clean.match(/\.([a-z0-9]{1,6})$/i)?.[1]?.toUpperCase() || '';
      if (!ext || ext === 'PHP' || ext === 'HTML' || ext === 'HTM' || /^\d+$/.test(ext)) continue;
      if (ext === 'PY') return 'Python';
      return ext;
    }
    return '';
  }

  function truncateActivityLabel(text, maxLen = 48) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trimEnd()}…` : clean;
  }

  const svgMarkupCache = new Map();
  function setSelectionIcon(hostEl, iconUrl) {
    if (!hostEl || hostEl._currentIconUrl === iconUrl) return;
    hostEl._currentIconUrl = iconUrl;

    const renderFallbackImg = () => {
      if (hostEl._currentIconUrl !== iconUrl) return;
      const img = document.createElement('img');
      img.alt = '';
      img.src = iconUrl;
      hostEl.replaceChildren(img);
    };

    const renderInlineSvg = svgText => {
      if (hostEl._currentIconUrl !== iconUrl) return;
      const parsed = new DOMParser().parseFromString(svgText, 'image/svg+xml');
      const svgEl = parsed.querySelector('svg');
      if (!svgEl) {
        renderFallbackImg();
        return;
      }
      svgEl.setAttribute('aria-hidden', 'true');
      svgEl.removeAttribute('width');
      svgEl.removeAttribute('height');
      svgEl.querySelectorAll('[fill], [stroke]').forEach(el => {
        if (el.getAttribute('fill') !== 'none') el.removeAttribute('fill');
        if (el.getAttribute('stroke') !== 'none') el.removeAttribute('stroke');
      });
      hostEl.replaceChildren(svgEl);
    };

    if (!svgMarkupCache.has(iconUrl)) {
      svgMarkupCache.set(
        iconUrl,
        fetch(iconUrl, { mode: 'cors' })
          .then(r => (r.ok ? r.text() : null))
          .catch(() => null)
      );
    }
    const cached = svgMarkupCache.get(iconUrl);
    if (typeof cached === 'string') {
      renderInlineSvg(cached);
    } else {
      renderFallbackImg();
      cached.then(text => {
        if (text) {
          svgMarkupCache.set(iconUrl, text);
          renderInlineSvg(text);
        }
      });
    }
  }

  function createIconLabel(iconUrl, labelText) {
    const img = document.createElement('img');
    img.className = 'mh-activity-icon';
    img.src = iconUrl;
    img.alt = '';
    const text = document.createElement('span');
    text.className = 'mh-activity-label';
    text.textContent = truncateActivityLabel(labelText);
    return [img, text];
  }

  function extractNoteText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('script, style, .accesshide, .sr-only, .icons-collapse-expand, [data-toggle="collapse"], [data-bs-toggle="collapse"]').forEach(node => node.remove());
    clone.querySelectorAll('a, button, span').forEach(node => {
      if (/^(?:свернуть|развернуть|collapse|expand)$/i.test(node.textContent.trim())) node.remove();
    });
    clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    clone.querySelectorAll('p, div, li, tr, h1, h2, h3, h4, h5, h6').forEach(block => {
      block.append('\n');
    });
    return clone.textContent
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function sanitizeNoteHtml(el, baseUrl) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('script, style, iframe, object, embed, form, input, button, textarea, select, .accesshide, .sr-only, .icons-collapse-expand, [data-toggle="collapse"], [data-bs-toggle="collapse"]').forEach(node => node.remove());
    clone.querySelectorAll('a, span').forEach(node => {
      if (/^(?:свернуть|развернуть|collapse|expand)$/i.test(node.textContent.trim())) node.remove();
    });
    clone.querySelectorAll('*').forEach(node => {
      [...node.attributes].forEach(attr => {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();
        if (name.startsWith('on') || name === 'style' || name === 'id') {
          node.removeAttribute(attr.name);
        } else if ((name === 'href' || name === 'src') && val) {
          if (/^javascript:/i.test(val)) {
            node.removeAttribute(attr.name);
          } else {
            try {
              const abs = new URL(val, baseUrl).href;
              node.setAttribute(attr.name, abs);
              if (node.tagName === 'A' && name === 'href') {
                node.setAttribute('target', '_blank');
                node.setAttribute('rel', 'noopener noreferrer');
              }
            } catch {
              node.removeAttribute(attr.name);
            }
          }
        }
      });
    });
    const html = clone.innerHTML.trim();
    const hasMeaningfulContent = Boolean(clone.textContent.replace(/\s+/g, '').trim() || clone.querySelector('img, table, hr'));
    return hasMeaningfulContent ? html : '';
  }

  // ---------------------------------------------------------------------------
  // Activity Classification & Sorting
  // ---------------------------------------------------------------------------
  function isYouTubeUrl(rawUrl) {
    if (!rawUrl) return false;
    try {
      const host = new URL(String(rawUrl), location.href).hostname.toLowerCase().replace(/^www\./, '');
      return host === 'youtu.be'
        || host === 'youtube.com'
        || host.endsWith('.youtube.com')
        || host === 'youtube-nocookie.com'
        || host.endsWith('.youtube-nocookie.com');
    } catch {
      return false;
    }
  }

  function isVideoActivity(name, url, iconSrc = '', contentType = '') {
    if (/^video\//i.test(contentType || '')) return true;
    const iconName = String(iconSrc || '').split(/[?#]/)[0].split('/').pop() || '';
    if (iconName && !/\.php$/i.test(iconName) && /^(?:video|mpeg|mp4|mov|m4v|webm|avi|mkv|ogv)(?:[._-]|$)/i.test(iconName)) return true;
    return /\.(mp4|mov|m4v|mkv|avi|webm|ogv|mpeg|mpg|flv|wmv)(\?|$)/i.test(String(url || ''))
      || /\.(mp4|mov|m4v|mkv|avi|webm|ogv|mpeg|mpg|flv|wmv)\b/i.test(String(name || ''));
  }

  function isMediaActivity(name, url, iconSrc = '', contentType = '') {
    if (/^(video|image)\//i.test(contentType || '')) return true;
    const iconName = String(iconSrc || '').split(/[?#]/)[0].split('/').pop() || '';
    if (iconName && !/\.php$/i.test(iconName) && /^(?:video|mpeg|mp4|mov|m4v|webm|avi|mkv|ogv|image|photo|picture|jpeg|jpg|png|gif|webp)(?:[._-]|$)/i.test(iconName)) return true;
    return /\.(mp4|mov|m4v|mkv|avi|webm|ogv|mpeg|mpg|flv|wmv|jpg|jpeg|png|gif|webp|bmp|heic)(\?|$)/i.test(String(url || ''))
      || /\.(mp4|mov|m4v|mkv|avi|webm|ogv|mpeg|mpg|flv|wmv|jpg|jpeg|png|gif|webp|bmp|heic)\b/i.test(String(name || ''));
  }

  function isFileActivity(name, url) {
    if (/\/mod\/resource\/view\.php/i.test(String(url || ''))) return true;
    return /\.(pdf|docx?|pptx?|xlsx?|csv|txt|md|rtf|odt|ods|odp|zip|rar|7z|tar|gz|py|ipynb|java|cpp|c|h|js|ts|json|xml|html?)(\?|$)/i.test(`${name} ${url}`);
  }

  function normalizeSpecialKind(rawKind) {
    const k = String(rawKind || '').toLowerCase();
    if (k.startsWith('ex')) return 'lab';
    if (k === 'class' || k === 'session' || k === 'section' || k === 'le' || k === 'lec') return 'lecture';
    return k;
  }

  function getLectureNumber(name) {
    const str = String(name || '').trim();
    const kindRe = '(?:ex(?:er|cer)[cs]is(?:e|es)?(?:\\s+sessions?)?|lecture|lec|le|session|section|tutorial|lab|class)';
    const patterns = [
      // Lecture_1-2 -> 2, Lecture_1-3 -> 3 (including Lecture_1-2_notes.pdf)
      new RegExp(`(?:^|[^A-Za-z0-9])${kindRe}[_\\s]+\\d+-(\\d+[A-Za-z]?)(?=$|[^A-Za-z0-9]|_)`, 'i'),
      // Lecture 1, Lec 7, Le 4, Session 4, Section 7, Exercise session 6, Lab 5, Class 1A
      new RegExp(`^\\s*${kindRe}\\b[\\s_:#-]*(\\d+[A-Za-z]?)(?=$|[^A-Za-z0-9]|_)`, 'i'),
      // Presentation for the 9 lecture / 9th lecture -> 9
      new RegExp(`\\b(\\d+[A-Za-z]?)\\s*(?:st|nd|rd|th)?\\s+${kindRe}\\b`, 'i'),
      // Fallback anywhere in text: e.g. "Week 3 - Lecture 2", "chapter1_lec2", "Lab1", "Section 7"
      /(?:^|[^A-Za-z0-9])(?:ex(?:er|cer)[cs]is(?:e|es)?(?:\s+sessions?)?|lecture|lec|le(?=\s*[\s_:#-]*\d)|session|section|tutorial|lab|class)(?!el\b)[a-z]*[\s_:#-]*(\d+[A-Za-z]?)(?=$|[^A-Za-z0-9]|_)/i
    ];
    for (const pattern of patterns) {
      const match = str.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  function classifyActivity(activity, section = null) {
    const activityName = String(activity.name || '').trim();
    const matchText = [activityName, activity.resolvedName || ''].filter(Boolean).join(' ');
    const urlStr = String(activity.url || '');
    const isTelegramChat = /^telegram\b/i.test(activityName);
    const isAnnouncements = /\bannouncements?\b/i.test(activityName) || /(?:^|[^\p{L}\p{N}_])объявления(?=$|[^\p{L}\p{N}_])/iu.test(activityName);
    const isAttendance = /\battendance\b/i.test(activityName);
    const isOfficeHours = /\boffice\s*hours?\b/i.test(activityName);
    const isFeedback = /\bfeedback\b/i.test(activityName) || /\/mod\/feedback\/view\.php/i.test(urlStr);
    const isChoice = /\/mod\/choice\/view\.php/i.test(urlStr);
    const isFlattenedNote = Boolean(activity.isFlattenedNote);
    const isPageNote = /\/mod\/page\/view\.php/i.test(urlStr);
    const isQuiz = activity.type === 'Quiz' || /\/mod\/quiz\/view\.php/i.test(urlStr);
    const isSolution = /solution|answer/i.test(matchText);
    const isAssignment = activity.type === 'Assignment' || /\/mod\/assign\/view\.php/i.test(urlStr) || (!isSolution && /\bproblem\s*sets?\b/i.test(matchText));
    const isSample = /sample|(?:^|[^a-z])demo(?:[^a-z]|$)/i.test(matchText);
    const isGradesRelated = /bonus|evaluation|grade/i.test(matchText);
    const isSyllabus = /\bsyllabus\b/i.test(matchText);
    const isBook = Boolean(activity.fromBooksFolder) || /book/i.test(matchText);
    const isInformation = /\binformation\b/i.test(matchText);
    const isVideo = activity.isVideo || isVideoActivity(matchText, activity.resolvedUrl || activity.url, '', activity.contentType);
    const isMedia = !isVideo && (activity.isMedia || isMediaActivity(matchText, activity.resolvedUrl || activity.url, '', activity.contentType));
    const isHandout = /handout/i.test(matchText);
    const special = matchText.match(/(?:^|[^A-Za-z0-9])(ex(?:er|cer)[cs]is(?:e|es)?(?:\s+sessions?)?|lecture|lec|le(?=\s*[\s_:#-]*\d)|session|section(?:\b|(?=[\s_:#-]*\d))|class(?!room|if)|tutorial|lab(?!el\b))/i);
    const isUrlLink = Boolean(activity.isUrlLink) || activity.type === 'URL' || /\/mod\/url\/view\.php/i.test(urlStr);
    const isYoutubeLink = isUrlLink && isYouTubeUrl(activity.resolvedUrl || activity.url);
    const isFile = activity.isFile || isFileActivity(matchText, activity.resolvedUrl || activity.url);
    const isOtherSpecial = isTelegramChat || isAnnouncements || isAttendance || isOfficeHours
      || isFeedback || isChoice || isQuiz || isGradesRelated || isSyllabus
      || isBook || isVideo || isMedia || isYoutubeLink;
    const rawKind = !isOtherSpecial ? (special ? special[1] : (activity.folderKind || '')).toLowerCase() : '';
    const specialKind = normalizeSpecialKind(rawKind);
    const hasChapter = /chapter/i.test(matchText);
    const weekNumber = section
      ? (String(section.rawTitle || section.title || '').match(/\bweek\s*(\d+[A-Za-z]?)\b/i)?.[1]
        || String(section.title || '').match(/^\s*(\d+[A-Za-z]?)\b/)?.[1]
        || null)
      : null;
    const lectureNumber = hasChapter
      ? weekNumber
      : (getLectureNumber(activityName) || getLectureNumber(matchText));

    return {
      activityName, matchText, isTelegramChat, isAnnouncements, isAttendance,
      isOfficeHours, isFeedback, isChoice, isFlattenedNote, isPageNote, isQuiz,
      isSolution, isAssignment, isSample, isGradesRelated, isSyllabus, isBook,
      isInformation, isVideo, isMedia, isHandout, special, specialKind,
      lectureNumber, isUrlLink, isYoutubeLink, isFile
    };
  }

  function getActivitySortKey(c, isGeneral, hasSingleLecture = false) {
    const solRank = c.isSolution ? 1 : 0;
    if (isGeneral) {
      if (c.isFeedback) return [1, 0, 0, solRank];
      if ((c.isPageNote || c.isFlattenedNote) && !c.isGradesRelated) return [2, 0, 0, solRank];
      if (c.isGradesRelated && !c.isQuiz && !c.isAssignment) return [3, 0, 0, solRank];
      if (c.isTelegramChat) return [4, 0, 0, solRank];
      if (c.isOfficeHours) return [5, 0, 0, solRank];
      if (c.isAnnouncements) return [6, 0, 0, solRank];
      return [7, 0, 0, solRank];
    }
    if (c.isFlattenedNote || c.isPageNote) return [0, 0, 0, solRank];
    if (c.isAssignment) return [1, 0, 0, solRank];
    if (c.specialKind === 'lecture' || c.specialKind === 'tutorial' || c.specialKind === 'lab') {
      const cycle = c.lectureNumber ? (parseInt(c.lectureNumber, 10) || 0) : 0;
      const kindRank = c.specialKind === 'lecture' ? 1 : (c.specialKind === 'tutorial' ? 2 : 3);
      return hasSingleLecture ? [2, kindRank, cycle, solRank] : [2, cycle, kindRank, solRank];
    }
    return [3, 0, 0, solRank];
  }

  // ---------------------------------------------------------------------------
  // Moodle API & Network Fetchers
  // ---------------------------------------------------------------------------
  function collectNativeCards() {
    return [...document.querySelectorAll(COURSE_SELECTOR)].map(card => {
      const id = card.dataset.courseId;
      const name = card.querySelector('.multiline[title]')?.getAttribute('title')
        || card.querySelector('a.coursename')?.textContent.trim()
        || `Course ${id}`;
      const bg = card.querySelector('.card-img-top')?.style.backgroundImage || '';
      const image = bg.match(/^url\(["']?(.*?)["']?\)$/)?.[1] || '';
      const isFavourite = Boolean(card.querySelector('[data-region="is-favourite"]:not(.hidden)'));
      return { id, name, image, url: new URL(`${COURSE_PAGE}${id}`, MOODLE_ROOT).href, isFavourite };
    });
  }

  function getAjax() {
    return new Promise((resolve, reject) => {
      const req = window.requirejs || window.require;
      if (typeof req !== 'function') return reject(new Error('Moodle RequireJS is unavailable'));
      req(['core/ajax'], resolve, reject);
    });
  }

  async function getAllCourses() {
    const fallbackGroup = courseView.dataset.grouping || 'all';
    const sort = courseView.dataset.sort || 'fullname';
    try {
      const Ajax = await getAjax();
      const classifications = ['inprogress', 'future', 'past', 'favourites', 'hidden'];
      const results = await Promise.allSettled(
        classifications.map(classification => Ajax.call([{
          methodname: 'core_course_get_enrolled_courses_by_timeline_classification',
          args: { classification, limit: 500, offset: 0, sort }
        }])[0])
      );
      const byId = new Map();
      results.forEach((result, i) => {
        if (result.status !== 'fulfilled') return;
        const list = Array.isArray(result.value) ? result.value : (result.value?.courses || []);
        const classification = classifications[i];
        list.forEach(c => {
          const id = String(c.id ?? c.courseid ?? '');
          if (!id) return;
          const existing = byId.get(id);
          const groups = existing?.classifications || new Set();
          groups.add(classification);
          if (c.isfavourite || c.isFavourite) groups.add('favourites');
          if (c.hidden) groups.add('hidden');
          byId.set(id, {
            id,
            name: existing?.name || c.fullname || c.shortname || `Course ${id}`,
            url: existing?.url || new URL(`${COURSE_PAGE}${id}`, MOODLE_ROOT).href,
            image: existing?.image || c.courseimage || c.overviewfiles?.[0]?.fileurl || '',
            classifications: groups
          });
        });
      });
      const domCards = nativeCards.length ? nativeCards : collectNativeCards();
      domCards.forEach(c => {
        const existing = byId.get(c.id);
        const groups = existing?.classifications || new Set([fallbackGroup]);
        if (c.isFavourite) groups.add('favourites');
        byId.set(c.id, { ...existing, ...c, classifications: groups });
      });
      if (byId.size) return [...byId.values()];
    } catch (error) {
      console.warn('[Moodle Hub] Could not query Moodle course API; using cards in the current page.', error);
    }
    const domCards = nativeCards.length ? nativeCards : collectNativeCards();
    return domCards.map(c => ({ ...c, classifications: new Set([fallbackGroup, ...(c.isFavourite ? ['favourites'] : [])]) }));
  }

  async function inspectResourceType(activity, signal = null) {
    const key = activity.url;
    if (!key) return null;
    if (!store.resourceCache.has(key)) {
      const fetchOpts = signal ? { signal } : {};
      store.resourceCache.set(key, (async () => {
        try {
          const headRes = await fetch(key, { method: 'HEAD', credentials: 'same-origin', redirect: 'follow', ...fetchOpts });
          let resolvedUrl = headRes.url || key;
          let contentType = headRes.headers.get('content-type') || '';
          let disposition = headRes.headers.get('content-disposition') || '';
          if (headRes.status === 405 || /text\/html/i.test(contentType)) {
            const html = /text\/html/i.test(contentType)
              ? await fetch(key, { credentials: 'same-origin', cache: 'force-cache', ...fetchOpts }).then(r => (r.ok ? r.text() : ''))
              : '';
            if (html) {
              const doc = new DOMParser().parseFromString(html, 'text/html');
              const target = doc.querySelector('.resourceworkaround a[href], .urlworkaround a[href], #region-main object[data], #region-main embed[src], #region-main video source[src], #region-main video[src], #region-main img.resourceimage[src], #region-main a[href*="pluginfile.php"]');
              const rawRef = target?.getAttribute('href') || target?.getAttribute('src') || target?.getAttribute('data') || '';
              if (rawRef) {
                resolvedUrl = new URL(rawRef, resolvedUrl).href;
                if (!disposition) {
                  const innerHead = await fetch(resolvedUrl, { method: 'HEAD', credentials: 'same-origin', ...fetchOpts }).catch(err => {
                    if (err?.name === 'AbortError') throw err;
                    return null;
                  });
                  if (innerHead) {
                    contentType = innerHead.headers.get('content-type') || contentType;
                    disposition = innerHead.headers.get('content-disposition') || disposition;
                  }
                }
              }
            }
          }
          resolvedUrl = stripPdfForceDownload(resolvedUrl);
          const resolvedName = parseFilenameFromDisposition(disposition) || filenameFromUrl(resolvedUrl);
          return {
            resolvedUrl,
            resolvedName,
            contentType,
            isVideo: isVideoActivity(resolvedName, resolvedUrl, activity.iconSrc, contentType),
            isMedia: isMediaActivity(resolvedName, resolvedUrl, activity.iconSrc, contentType)
          };
        } catch (err) {
          if (err?.name === 'AbortError' || signal?.aborted) {
            store.resourceCache.delete(key);
            throw err;
          }
          return null;
        }
      })());
    }
    return store.resourceCache.get(key);
  }

  async function resolveDirectUrl(activityUrl, signal = null) {
    if (!activityUrl) return activityUrl;
    if (!store.urlCache.has(activityUrl)) {
      const fetchOpts = signal ? { signal } : {};
      store.urlCache.set(activityUrl, (async () => {
        try {
          const res = await fetch(activityUrl, { credentials: 'same-origin', redirect: 'follow', ...fetchOpts });
          if (!res.ok) return activityUrl;
          const parsed = new URL(res.url, location.href);
          if (!/\/mod\/url\/view\.php/i.test(parsed.pathname)) return stripPdfForceDownload(parsed.href);
          const html = await res.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const direct = doc.querySelector('.urlworkaround a[href], #region-main .urlworkaround a[href], #region-main a[href^="http"]');
          const href = direct?.getAttribute('href');
          return href ? stripPdfForceDownload(new URL(href, parsed.href).href) : activityUrl;
        } catch (err) {
          if (err?.name === 'AbortError' || signal?.aborted) {
            store.urlCache.delete(activityUrl);
            throw err;
          }
          return activityUrl;
        }
      })());
    }
    return store.urlCache.get(activityUrl);
  }

  function parseFolderFiles(root, baseUrl, course, parentName = '', groupKey = '') {
    const nestedFolderName = String(parentName || '').trim();
    const nestedFolderKey = String(groupKey || nestedFolderName).trim();
    const seen = new Set();
    const folderKind = String(parentName || '').match(/\b(lecture|tutorial|lab)\b/i)?.[1]?.toLowerCase() || '';
    const fromBooksFolder = /\bbooks?\b/i.test(String(parentName || ''));
    return [...root.querySelectorAll('.fp-filename-icon a[href], .folder-content a[href], a[href*="pluginfile.php"], a[href*="/mod/url/view.php"], a[href*="/mod/resource/view.php"]')].map(a => {
      const href = a.getAttribute('href');
      if (!href) return null;
      const url = stripPdfForceDownload(new URL(href, baseUrl).href);
      if (seen.has(url)) return null;
      seen.add(url);
      const name = (a.querySelector('.fp-filename')?.textContent || a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!name) return null;
      const iconSrc = a.querySelector('img')?.getAttribute('src') || a.parentElement?.querySelector('img')?.getAttribute('src') || '';
      const isUrl = /\/mod\/url\/view\.php/i.test(url);
      return {
        name,
        url,
        type: isUrl ? 'URL' : '',
        isFile: !isUrl,
        isUrlLink: isUrl,
        isVideo: isVideoActivity(name, url, iconSrc),
        isMedia: isMediaActivity(name, url, iconSrc),
        folderKind,
        fromBooksFolder,
        nestedFolderName,
        nestedFolderKey,
        courseId: course.id,
        courseName: course.name,
        isAssessment: false,
        start: null,
        end: null
      };
    }).filter(Boolean);
  }

  async function fetchPageNote(pageUrl) {
    if (!pageUrl) return null;
    if (!store.pageCache.has(pageUrl)) {
      store.pageCache.set(pageUrl, (async () => {
        try {
          const html = await fetch(pageUrl, { credentials: 'same-origin' }).then(r => (r.ok ? r.text() : ''));
          if (!html) return null;
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const box = doc.querySelector('#region-main .box.generalbox, #region-main [role="main"] .no-overflow, #region-main .activity-description');
          const text = extractNoteText(box);
          const noteHtml = sanitizeNoteHtml(box, pageUrl);
          return (text || noteHtml) ? { text, html: noteHtml } : null;
        } catch {
          return null;
        }
      })());
    }
    return store.pageCache.get(pageUrl);
  }

  async function fetchFolderItems(activity, course, signal = null) {
    if (!store.folderCache.has(activity.url)) {
      const fetchOpts = signal ? { signal } : {};
      store.folderCache.set(activity.url, (async () => {
        try {
          const html = await fetch(activity.url, { credentials: 'same-origin', ...fetchOpts }).then(r => (r.ok ? r.text() : ''));
          if (!html) return [activity];
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const files = parseFolderFiles(doc.querySelector('#region-main') || doc.body, activity.url, course, activity.name, activity.url || activity.name);
          return files.length ? files : [activity];
        } catch (err) {
          if (err?.name === 'AbortError' || signal?.aborted) {
            store.folderCache.delete(activity.url);
          }
          throw err;
        }
      })());
    }
    return store.folderCache.get(activity.url);
  }

  function extractNestedBlockNote(li, course) {
    const isSubsection = li.classList.contains('modtype_subsection') || Boolean(li.querySelector('.delegated-section, .course-section, ul.section'));
    const titleEl = li.querySelector('.sectionname, h3.sectionname, h4.sectionname, [data-for="section_title"], .subsection-title, .activityname');
    const blockTitle = titleEl ? extractNoteText(titleEl).split('\n')[0].trim() : '';

    if (isSubsection) {
      const clone = li.cloneNode(true);
      clone.querySelectorAll('ul.section, li.activity, .sectionname, h3.sectionname, h4.sectionname, [data-for="section_title"], .subsection-title, .activity-actions, .actions, .icons-collapse-expand, [data-toggle="collapse"], [data-bs-toggle="collapse"]').forEach(n => n.remove());
      const contentBox = clone.querySelector('.summarytext, .summary, .course-content-item-content, .contentwithoutlink, .activity-altcontent, .no-overflow') || clone;
      const text = extractNoteText(contentBox);
      const html = sanitizeNoteHtml(contentBox, course.url);
      if (!text && !html) return null;
      return {
        name: (blockTitle || text.split('\n')[0] || 'Note').slice(0, 48),
        noteText: text,
        noteHtml: html,
        isFlattenedNote: true,
        courseId: course.id,
        courseName: course.name
      };
    }

    const containers = [...li.querySelectorAll('.contentwithoutlink, .activity-altcontent, .no-overflow, .summarytext')]
      .filter((el, _, arr) => !arr.some(other => other !== el && other.contains(el)));
    const source = containers.length <= 1 ? (containers[0] || null) : (() => {
      const wrap = document.createElement('div');
      containers.forEach(c => wrap.append(c.cloneNode(true)));
      return wrap;
    })();
    const text = extractNoteText(source);
    const html = sanitizeNoteHtml(source, course.url);
    if (!text && !html) return null;
    const headingText = source?.querySelector('h1, h2, h3, h4, h5, h6, strong')?.textContent.trim();
    const fallbackTitle = (blockTitle && !/^(?:свернуть|развернуть|collapse|expand)$/i.test(blockTitle))
      ? blockTitle
      : (headingText && !/^(?:свернуть|развернуть|collapse|expand)$/i.test(headingText) ? headingText : text.split('\n')[0]);
    return {
      name: (fallbackTitle || 'Note').slice(0, 48),
      noteText: text,
      noteHtml: html,
      isFlattenedNote: true,
      courseId: course.id,
      courseName: course.name
    };
  }

  const GENERAL_TITLE_RE = /^(?:general|общее|allgemein|général|generalidades|generale|geral|загальне|агульнае)$/iu;
  function isGeneralSection(section) {
    return Boolean(section && (section.isGeneral || GENERAL_TITLE_RE.test(String(section.title || '').trim())));
  }

  function extractActivities(section, course) {
    return [...section.querySelectorAll('li.activity')].map(li => {
      const isFolder = li.classList.contains('modtype_folder');
      const isSubsection = li.classList.contains('modtype_subsection') || Boolean(li.querySelector('.delegated-section, .course-section'));
      const link = isSubsection ? null : li.querySelector('.activityname a[href], a.aalink[href]');
      const folderName = li.querySelector('[data-region="activity-card"]')?.dataset.activityname
        || li.querySelector('.activityname a[href], a.aalink[href]')?.textContent.trim()
        || '';
      const inlineGroupKey = link?.getAttribute('href') ? new URL(link.getAttribute('href'), course.url).href : (folderName ? `inline:${folderName}` : '');
      const inlineFiles = isFolder ? parseFolderFiles(li, course.url, course, folderName, inlineGroupKey) : [];
      if (!link && isFolder && inlineFiles.length) {
        return inlineFiles.map(f => ({ ...f, folderKind: folderName.match(/\b(lecture|tutorial|lab)\b/i)?.[1]?.toLowerCase() || '' }));
      }
      if (!link) {
        return extractNestedBlockNote(li, course);
      }
      const href = link.getAttribute('href');
      if (!href) return null;
      const isQuiz = li.classList.contains('modtype_quiz');
      const isAssign = li.classList.contains('modtype_assign');
      const isAssessment = isQuiz || isAssign || li.classList.contains('modtype_workshop');
      const name = (li.querySelector('[data-region="activity-card"]')?.dataset.activityname || link.textContent).replace(/\s+/g, ' ').trim();
      const rawType = li.querySelector('.activitybadge, .text-uppercase.small')?.textContent.trim() || '';
      const type = rawType || (isQuiz ? 'Quiz' : isAssign ? 'Assignment' : '');
      const dateText = [...li.querySelectorAll('[data-region="activity-dates"] div, .activity-dates div')].map(d => d.textContent.trim()).filter(Boolean);
      const startLabelRe = /^(?:opened|opens|открыт[оа]?|открывается|доступно\s+с|начало|geöffnet|ouvert|apertura)\b/iu;
      const endLabelRe = /^(?:closed|closes|due|закрыт[оа]?|закрывается|срок\s+сдачи|сдать\s+до|крайний\s+срок|доступно\s+до|окончание|fällig|geschlossen|fermé|à\s+rendre|vencimiento|cierre)\b/iu;
      const stripDateLabel = t => t?.replace(/^[^:]+:\s*/, '') || '';
      let start = parseDateInMoodleTimezone(stripDateLabel(dateText.find(t => startLabelRe.test(t))));
      let end = parseDateInMoodleTimezone(stripDateLabel(dateText.find(t => endLabelRe.test(t))));
      if (!start && !end && dateText.length) {
        const parsedDates = dateText
          .map(t => ({ raw: t, date: parseDateInMoodleTimezone(stripDateLabel(t)) }))
          .filter(x => x.date);
        if (parsedDates.length >= 2) {
          start = parsedDates[0].date;
          end = parsedDates[parsedDates.length - 1].date;
        } else if (parsedDates.length === 1) {
          end = parsedDates[0].date;
        }
      }
      const isResource = li.classList.contains('modtype_resource');
      const isUrlLink = li.classList.contains('modtype_url') || /\/mod\/url\/view\.php/i.test(new URL(href, course.url).pathname);
      const iconSrc = li.querySelector('img.activityicon, .activityiconcontainer img')?.getAttribute('src') || '';
      const resolvedUrl = stripPdfForceDownload(new URL(href, course.url).href);
      return {
        name,
        url: resolvedUrl,
        type,
        courseId: course.id,
        courseName: course.name,
        isAssessment,
        start,
        end,
        isFolder,
        isResource,
        isUrlLink,
        iconSrc,
        isVideo: isVideoActivity(name, resolvedUrl, iconSrc),
        isMedia: isMediaActivity(name, resolvedUrl, iconSrc),
        inlineFiles
      };
    }).flat().filter(Boolean);
  }

  async function fetchCourse(course, signal = null) {
    if (!store.cache.has(course.id)) {
      const fetchOpts = signal ? { signal } : {};
      store.cache.set(course.id, (async () => {
        try {
          const html = await fetch(course.url, { credentials: 'same-origin', ...fetchOpts }).then(r => r.text());
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const sectionNodes = [...doc.querySelectorAll('li.section.main[data-sectionid], li.section[id^="section-"]')].filter(s => !s.parentElement?.closest('li.section.main, li.section[id^="section-"]'));
        const sections = [];
        let defaultGeneralTitle = '';
        for (const section of sectionNodes) {
          if (section.classList.contains('hidden')) continue;
          const rawTitle = section.querySelector('.sectionname, h3.sectionname')?.textContent.trim();
          const isGeneralNode = section.id === 'section-0' || section.dataset?.number === '0';
          if (isGeneralNode && rawTitle && !defaultGeneralTitle) {
            defaultGeneralTitle = simplifyFolderTitle(rawTitle);
          }
          const noteEl = section.querySelector('.summarytext, .summary .no-overflow');
          const note = extractNoteText(noteEl);
          const noteHtml = sanitizeNoteHtml(noteEl, course.url);
          const activities = extractActivities(section, course);
          if (!rawTitle || (!activities.length && !note && !noteHtml)) continue;
          sections.push({
            title: simplifyFolderTitle(rawTitle),
            rawTitle,
            isGeneral: isGeneralNode || isGeneralSection({ title: simplifyFolderTitle(rawTitle) }),
            note,
            noteHtml,
            activities
          });
        }
        const isNoteOnlyActivity = a => {
          const c = classifyActivity(a);
          return c.isFlattenedNote || c.isPageNote;
        };
        const isExamFolder = s => /\b(?:test|midterm|final(?:\s+exam)?)\b/i.test(`${s.rawTitle} ${s.title}`);
        const noteOnlyIndices = [];
        sections.forEach((sec, idx) => {
          if (isGeneralSection(sec) || isExamFolder(sec)) return;
          const hasAnyNote = Boolean(sec.note || sec.noteHtml || sec.activities.length);
          if (hasAnyNote && sec.activities.every(isNoteOnlyActivity)) {
            noteOnlyIndices.push(idx);
          }
        });
        if (!settings.keepSingleNoteFolders && noteOnlyIndices.length) {
          let generalSection = sections.find(isGeneralSection);
          if (!generalSection) {
            const fallbackTitle = defaultGeneralTitle || (/^ru\b/i.test(window.M?.cfg?.language || document.documentElement.lang || '') ? 'Общее' : 'General');
            generalSection = { title: fallbackTitle, rawTitle: fallbackTitle, isGeneral: true, note: '', noteHtml: '', activities: [] };
            sections.unshift(generalSection);
            for (let i = 0; i < noteOnlyIndices.length; i++) noteOnlyIndices[i] += 1;
          }
          for (let i = noteOnlyIndices.length - 1; i >= 0; i--) {
            const idx = noteOnlyIndices[i];
            const sec = sections[idx];
            if (sec.note || sec.noteHtml) {
              generalSection.activities.push({
                name: sec.title || 'Note',
                noteText: sec.note || '',
                noteHtml: sec.noteHtml || '',
                isFlattenedNote: true,
                courseId: course.id,
                courseName: course.name
              });
            }
            generalSection.activities.push(...sec.activities);
            sections.splice(idx, 1);
          }
        }
        const tasks = sections.flatMap(s => s.activities).filter(a => a.isAssessment || a.start || a.end);
        return { sections, tasks };
        } catch (err) {
          if (err?.name === 'AbortError' || signal?.aborted) {
            store.cache.delete(course.id);
          }
          throw err;
        }
      })());
    }
    return store.cache.get(course.id);
  }

  // ---------------------------------------------------------------------------
  // FLIP Layout Animator (single reflow + GPU compositor slide)
  // ---------------------------------------------------------------------------
  function animateCourseLayout(coursesRoot, mutateFn, openedCard = null, options = null) {
    const visibleCards = [...coursesRoot.querySelectorAll('.mh-course')].filter(c => !c.hidden);
    const firstTops = new Map();

    visibleCards.forEach(card => {
      card._flipAnim?.cancel();
      card._flipAnim = null;
      card.style.zIndex = '';
      firstTops.set(card, card.getBoundingClientRect().top);
    });
    if (openedCard) {
      const sec = openedCard.querySelector('.mh-sections');
      sec?._revealAnim?.cancel();
      if (sec) sec._revealAnim = null;
    }

    mutateFn();

    if (prefersReducedMotion()) return;

    const starringIds = options?.starringCardIds || null;
    const moves = [];
    visibleCards.forEach(card => {
      if (card.hidden) return;
      const firstTop = firstTops.get(card);
      if (firstTop === undefined) return;
      const deltaY = firstTop - card.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 0.5) return;
      moves.push({ card, firstTop, deltaY });
    });

    const downMoves = starringIds
      ? moves
          .filter(m => !starringIds.has(String(m.card.dataset.courseId || '')) && m.deltaY < -0.5)
          .sort((a, b) => a.firstTop - b.firstTop)
      : [];
    const movedOrder = downMoves.length + 1;
    const starredDuration = Math.round(560 * (movedOrder / 6));
    const downDuration = Math.max(160, Math.min(300, Math.round(starredDuration * 0.65)));
    const maxDownDelay = Math.max(0, Math.min(240, starredDuration - downDuration));
    const downDelayByCard = new Map();
    downMoves.forEach((m, idx) => {
      downDelayByCard.set(m.card, Math.min(idx * 32, maxDownDelay));
    });

    moves.forEach(({ card, deltaY }) => {
      const isStarredMover = Boolean(starringIds?.has(String(card.dataset.courseId || '')));
      const downDelay = downDelayByCard.get(card);
      const hasDownDelay = downDelay !== undefined;
      const duration = isStarredMover ? starredDuration : (hasDownDelay ? downDuration : 220);
      const delay = hasDownDelay ? downDelay : 0;
      if (isStarredMover) card.style.zIndex = '2';

      const easing = (isStarredMover || hasDownDelay) ? 'cubic-bezier(0.68, 0, 0.86, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)';
      const animOpts = { duration, delay, easing };
      if (delay > 0) animOpts.fill = 'backwards';

      const anim = card.animate(
        [{ transform: `translateY(${deltaY}px)` }, { transform: 'translateY(0)' }],
        animOpts
      );
      card._flipAnim = anim;
      const cleanup = () => {
        if (card._flipAnim === anim) card._flipAnim = null;
        if (isStarredMover) card.style.zIndex = '';
      };
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
    });

    const movedIds = new Set(moves.map(m => String(m.card.dataset.courseId || '')));
    movedIds._starredDuration = starredDuration;

    if (openedCard?.classList.contains('is-open')) {
      const sec = openedCard.querySelector('.mh-sections');
      if (sec) {
        const anim = sec.animate(
          [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        sec._revealAnim = anim;
        anim.onfinish = () => { if (sec._revealAnim === anim) sec._revealAnim = null; };
      }
    }
    return movedIds;
  }

  // ---------------------------------------------------------------------------
  // Course Actions & Card UI
  // ---------------------------------------------------------------------------
  function syncNativeCourseCard(courseId, isFav, isHidden) {
    document.querySelectorAll(`${COURSE_SELECTOR}[data-course-id="${CSS.escape(String(courseId))}"]`).forEach(nativeCard => {
      if (typeof isFav === 'boolean') {
        nativeCard.querySelector('[data-region="is-favourite"]')?.classList.toggle('hidden', !isFav);
        nativeCard.querySelector('[data-action="add-favourite"]')?.classList.toggle('hidden', isFav);
        nativeCard.querySelector('[data-action="remove-favourite"]')?.classList.toggle('hidden', !isFav);
      }
      if (typeof isHidden === 'boolean') {
        nativeCard.querySelector('[data-action="hide-course"]')?.classList.toggle('hidden', isHidden);
        nativeCard.querySelector('[data-action="show-course"]')?.classList.toggle('hidden', !isHidden);
      }
    });
  }

  async function setCourseFavourite(course, favourite, coursesRoot, onCourseActionApplied) {
    const Ajax = await getAjax();
    await Ajax.call([{
      methodname: 'core_course_set_favourite_courses',
      args: { courses: [{ id: Number(course.id), favourite }] }
    }])[0];
    course.classifications ||= new Set();
    if (favourite) course.classifications.add('favourites');
    else course.classifications.delete('favourites');
    syncNativeCourseCard(course.id, favourite, undefined);

    const matchingCards = [...coursesRoot.querySelectorAll(`.mh-course[data-course-id="${CSS.escape(String(course.id))}"]`)];
    const reducedMotion = prefersReducedMotion();
    let waitForUnstarFade = false;

    const movedIds = favourite
      ? onCourseActionApplied?.({ starringCardIds: new Set([String(course.id)]) })
      : null;

    matchingCards.forEach(card => {
      if (card._starTimer) { clearTimeout(card._starTimer); card._starTimer = 0; }
      if (card._unstarTimer) { clearTimeout(card._unstarTimer); card._unstarTimer = 0; }

      if (favourite) {
        card.classList.remove('is-unstarring', 'is-star-delayed');
        card.style.removeProperty('--mh-star-delay');
        card.classList.add('is-starred');
        if (!reducedMotion) {
          const didMove = Boolean(movedIds?.has(String(card.dataset.courseId || '')));
          const slideDur = movedIds?._starredDuration || 0;
          const starDelayMs = didMove ? Math.max(250, slideDur - 300) : 0;
          card.classList.add('is-starring');
          if (didMove) {
            card.style.setProperty('--mh-star-delay', `${starDelayMs}ms`);
            card.classList.add('is-star-delayed');
          }
          card._starTimer = setTimeout(() => {
            card._starTimer = 0;
            card.classList.remove('is-starring', 'is-star-delayed');
            card.style.removeProperty('--mh-star-delay');
          }, starDelayMs + 740);
        }
      } else if (!reducedMotion && card.classList.contains('is-starred')) {
        waitForUnstarFade = true;
        card.classList.remove('is-starred', 'is-starring', 'is-star-delayed');
        card.classList.add('is-unstarring');
        card._unstarTimer = setTimeout(() => {
          card._unstarTimer = 0;
          card.classList.remove('is-unstarring');
          onCourseActionApplied?.();
        }, 280);
      } else {
        card.classList.remove('is-starred', 'is-starring', 'is-star-delayed', 'is-unstarring');
      }
    });
    if (!favourite && !waitForUnstarFade) onCourseActionApplied?.();
  }

  async function setCourseHidden(course, hide, onCourseActionApplied) {
    const Ajax = await getAjax();
    await Ajax.call([{
      methodname: 'core_user_update_user_preferences',
      args: { preferences: [{ type: `block_myoverview_hidden_course_${course.id}`, value: hide ? '1' : null }] }
    }])[0];
    course.classifications ||= new Set();
    if (hide) course.classifications.add('hidden');
    else course.classifications.delete('hidden');
    syncNativeCourseCard(course.id, undefined, hide);
    onCourseActionApplied?.();
  }

  function attachSmoothHorizontalScroll(el) {
    let scrollTarget = 0;
    let scrollRaf = 0;
    let edgeDir = 0;
    let edgeReachedAt = 0;
    const EDGE_RELEASE_DELAY_MS = 500;

    el._resetHorizontalScroll = () => {
      if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
      scrollTarget = 0;
      edgeDir = 0;
      edgeReachedAt = 0;
      el.scrollLeft = 0;
    };
    function animate() {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      scrollTarget = Math.max(0, Math.min(maxScroll, scrollTarget));
      const diff = scrollTarget - el.scrollLeft;
      if (Math.abs(diff) < 0.6) {
        el.scrollLeft = scrollTarget;
        scrollRaf = 0;
        return;
      }
      el.scrollLeft += diff * 0.24;
      scrollRaf = requestAnimationFrame(animate);
    }

    el.addEventListener('wheel', event => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;
      const rawDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!rawDelta) return;

      const deltaPx = event.deltaMode === 1 ? rawDelta * 32 : (event.deltaMode === 2 ? rawDelta * el.clientWidth : rawDelta);
      const dir = Math.sign(deltaPx);
      const atStart = el.scrollLeft <= 1 && (scrollTarget <= 1 || !scrollRaf);
      const atEnd = el.scrollLeft >= maxScroll - 1 && (scrollTarget >= maxScroll - 1 || !scrollRaf);

      if ((dir < 0 && atStart) || (dir > 0 && atEnd)) {
        const now = performance.now();
        if (edgeDir !== dir) {
          edgeDir = dir;
          edgeReachedAt = now;
        }
        if (now - edgeReachedAt < EDGE_RELEASE_DELAY_MS) event.preventDefault();
        return;
      }

      edgeDir = 0;
      edgeReachedAt = 0;
      event.preventDefault();
      if (!scrollRaf) scrollTarget = el.scrollLeft;
      scrollTarget = Math.max(0, Math.min(maxScroll, scrollTarget + deltaPx));
      if (!scrollRaf) scrollRaf = requestAnimationFrame(animate);
    }, { passive: false });
  }

  function createModalCloseButton(onDismiss) {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mh-note-close';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close');
    const icon = document.createElement('span');
    icon.className = 'mh-select-icon';
    setSelectionIcon(icon, ICONS.dlClose);
    close.append(icon);
    close.addEventListener('click', onDismiss);
    return close;
  }

  function showNote(app, title, noteData) {
    const noteText = typeof noteData === 'string' ? noteData : (noteData?.text || '');
    const noteHtml = typeof noteData === 'object' ? (noteData?.html || '') : '';
    const overlay = document.createElement('div');
    overlay.className = 'mh-note-overlay';
    const dialog = document.createElement('div');
    dialog.className = 'mh-note-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const close = createModalCloseButton(() => dismiss());
    const heading = document.createElement('h3');
    heading.textContent = title;
    const body = document.createElement('div');
    body.className = 'mh-note-body';
    if (noteHtml) {
      body.innerHTML = noteHtml;
    } else {
      body.classList.add('is-plain');
      body.textContent = noteText;
    }
    const dismiss = () => {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') dismiss();
    };
    overlay.addEventListener('click', event => { if (event.target === overlay) dismiss(); });
    document.addEventListener('keydown', onKeyDown);
    dialog.append(close, heading, body);
    overlay.append(dialog);
    app.append(overlay);
    close.focus();
  }

  function buildActivityList(section, app, opts = {}) {
    const list = document.createElement('ul');
    list.className = 'mh-activities';
    const isGeneral = isGeneralSection(section);

    const lectureCycles = new Set();
    section.activities.forEach(activity => {
      const c = classifyActivity(activity);
      if (c.specialKind !== 'lecture' || c.isUrlLink) return;
      lectureCycles.add(c.lectureNumber ? `number:${c.lectureNumber.toLowerCase()}` : 'unnumbered');
    });
    const hasSingleLecture = lectureCycles.size <= 1;
    const items = [];

    if (section.note || section.noteHtml) {
      const li = document.createElement('li');
      const noteButton = document.createElement('button');
      noteButton.type = 'button';
      noteButton.title = `Note — ${section.title}`;
      noteButton.setAttribute('aria-label', `Read note in ${section.title}`);
      noteButton.append(...createIconLabel(ICONS.note, 'Note'));
      noteButton.addEventListener('click', () => showNote(app, section.title, { text: section.note, html: section.noteHtml }));
      li.append(noteButton);
      items.push({ key: [isGeneral ? 2 : 0, 0, 0, 0], idx: items.length, li });
    }

    const normalizeDiscussionBase = name => String(name || '')
      .replace(/\bdiscussions?\b/gi, '')
      .replace(/[\s\-–—:|]+$/g, '')
      .replace(/^[\s\-–—:|]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    const classified = section.activities.map(a => ({
      a,
      c: classifyActivity(a, section),
      norm: String(a.name || '').replace(/\s+/g, ' ').trim().toLowerCase()
    }));

    const assignmentEntries = classified.filter(x => x.c.isAssignment);
    const discussionByActivity = new Map();
    const consumedDiscussions = new Set();

    classified.forEach(({ a, c }) => {
      if (c.isAssignment || !/\bdiscussions?\b/i.test(c.activityName)) return;
      const base = normalizeDiscussionBase(c.activityName);
      if (!base) return;
      let match = assignmentEntries.find(x => x.norm === base);
      if (!match) {
        match = assignmentEntries
          .filter(x => base.includes(x.norm) || x.norm.includes(base))
          .sort((x, y) => y.norm.length - x.norm.length)[0];
      }
      if (match && !discussionByActivity.has(match.a)) {
        discussionByActivity.set(match.a, a);
        consumedDiscussions.add(a);
      }
    });

    classified.forEach(({ a: activity, c }) => {
      if (consumedDiscussions.has(activity)) return;
      const li = document.createElement('li');
      const el = document.createElement((c.isPageNote || c.isFlattenedNote) ? 'button' : 'a');

      if (activity.isFolder && !activity.denested) {
        const lazyGroup = document.createElement('li');
        lazyGroup.className = 'mh-subfolder-group is-collapsed';
        const label = document.createElement('span');
        label.className = 'mh-subfolder-label';
        label.title = activity.name;
        const labelName = document.createElement('span');
        labelName.className = 'mh-subfolder-name';
        labelName.textContent = activity.name;
        label.append(labelName);
        const collapsedBtn = document.createElement('button');
        collapsedBtn.type = 'button';
        collapsedBtn.className = 'mh-subfolder-collapsed-body';
        collapsedBtn.title = activity.name;
        collapsedBtn.setAttribute('aria-label', `Open folder ${activity.name}`);
        collapsedBtn.append(...createIconLabel(ICONS.folderEmpty, activity.name));
        const emptyImg = collapsedBtn.querySelector('.mh-activity-icon');
        lazyGroup.append(label, collapsedBtn);

        let isLoadingLazy = false;
        const loadAndExpand = async event => {
          event.stopPropagation();
          if (isLoadingLazy) return;
          isLoadingLazy = true;
          collapsedBtn.classList.add('is-loading');
          emptyImg.src = ICONS.loading;
          try {
            const replacement = activity.inlineFiles?.length
              ? activity.inlineFiles
              : await fetchFolderItems(activity, opts.course || { id: activity.courseId, name: activity.courseName, url: '' });
            if (replacement.length === 1 && replacement[0] === activity) {
              activity.denested = true;
            } else {
              const curIdx = section.activities.indexOf(activity);
              if (curIdx !== -1) section.activities.splice(curIdx, 1, ...replacement);
            }
            const loadedKey = activity.url || activity.name;
            section._subfolderExpandedMap ||= new Map();
            section._subfolderExpandedMap.set(loadedKey, true);
            opts.onSubfolderLoaded?.(loadedKey);
          } catch {
            isLoadingLazy = false;
            collapsedBtn.classList.remove('is-loading');
            emptyImg.src = ICONS.folderEmpty;
          }
        };
        lazyGroup.addEventListener('click', loadAndExpand);
        items.push({ key: getActivitySortKey(c, isGeneral, hasSingleLecture), idx: items.length, li: lazyGroup, isLazyFolder: true });
        return;
      }

      if (c.isFlattenedNote) {
        el.type = 'button';
        el.addEventListener('click', () => showNote(app, c.activityName || section.title, { text: activity.noteText, html: activity.noteHtml }));
      } else if (c.isPageNote) {
        el.type = 'button';
        el.addEventListener('click', async () => {
          const noteData = activity.pageNote !== undefined ? activity.pageNote : await fetchPageNote(activity.url);
          activity.pageNote = noteData;
          if (noteData && (noteData.text || noteData.html)) showNote(app, c.activityName || section.title, noteData);
          else window.open(activity.url, '_blank', 'noopener,noreferrer');
        });
      } else {
        el.href = stripPdfForceDownload(activity.url);
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
        if (c.isUrlLink) {
          resolveDirectUrl(activity.url).then(directUrl => {
            const cleanDirectUrl = stripPdfForceDownload(directUrl);
            if (cleanDirectUrl && cleanDirectUrl !== el.href) {
              el.href = cleanDirectUrl;
              activity.url = cleanDirectUrl;
            }
            if (cleanDirectUrl && isYouTubeUrl(cleanDirectUrl)) {
              activity.isYoutubeLink = true;
              const activityIcon = el.querySelector('.mh-activity-icon');
              if (activityIcon) activityIcon.src = ICONS.video;
            }
            if (cleanDirectUrl && isEduwikiUrl(cleanDirectUrl)) {
              const typeEl = el.querySelector('.mh-type');
              if (typeEl && typeEl.textContent === 'URL') {
                typeEl.textContent = 'Wiki';
              }
            }
          });
        }
      }

      if (c.isTelegramChat) {
        el.append(...createIconLabel(ICONS.telegram, 'Chat'));
      } else if (c.isAnnouncements) {
        el.append(...createIconLabel(ICONS.announcements, c.activityName));
      } else if (c.isAttendance) {
        el.append(...createIconLabel(ICONS.attendance, c.activityName));
      } else if (c.isOfficeHours) {
        el.append(...createIconLabel(ICONS.officeHours, c.activityName));
      } else if (c.isFeedback) {
        el.append(...createIconLabel(ICONS.feedback, c.activityName));
      } else if (c.isChoice) {
        el.append(...createIconLabel(ICONS.choice, c.activityName));
      } else if (c.isQuiz) {
        const quizLabel = c.activityName.replace(/\b(?:lecture|tutorial|lab)\b\s*/gi, '').replace(/\s+/g, ' ').trim() || 'Quiz';
        el.append(...createIconLabel(ICONS.quiz, quizLabel));
      } else if (c.isAssignment) {
        el.append(...createIconLabel(ICONS.assignment, c.activityName));
      } else if (c.isSample) {
        el.append(...createIconLabel(ICONS.sample, c.activityName));
      } else if (c.isGradesRelated) {
        el.append(...createIconLabel(ICONS.grades, c.activityName));
      } else if (c.isSyllabus) {
        el.append(...createIconLabel(ICONS.syllabus, c.activityName));
      } else if (c.isBook) {
        el.append(...createIconLabel(ICONS.books, c.activityName));
      } else if (c.isPageNote || c.isFlattenedNote || c.isInformation) {
        el.append(...createIconLabel(ICONS.note, c.activityName));
      } else if (c.isVideo) {
        const videoLabel = (/lecture/i.test(c.matchText) && /\.mp4/i.test(c.matchText)) ? 'Video' : c.activityName;
        el.append(...createIconLabel(ICONS.video, videoLabel));
      } else if (c.isMedia) {
        el.append(...createIconLabel(ICONS.media, c.activityName));
      } else if (c.isSolution) {
        const kind = normalizeSpecialKind(c.special ? c.special[1] : (activity.folderKind || ''));
        let solLabel = c.activityName;
        if (kind === 'lab') {
          solLabel = c.lectureNumber ? `Lab ${c.lectureNumber} (Solutions)` : 'Lab (Solutions)';
        } else if (kind === 'tutorial' || kind === 'lecture') {
          const base = kind[0].toUpperCase() + kind.slice(1);
          solLabel = c.lectureNumber ? `${base} ${c.lectureNumber} (Solution)` : `${base} (Solution)`;
        }
        el.append(...createIconLabel(ICONS.solution, solLabel));
      } else if (c.isHandout) {
        el.append(...createIconLabel(ICONS.handout, c.activityName));
      } else if (c.isUrlLink) {
        const urlLabel = /\blectures?\b/i.test(c.matchText) ? 'Lecture' : c.activityName;
        el.append(...createIconLabel(c.isYoutubeLink ? ICONS.video : ICONS.link, urlLabel));
      } else if (c.special || activity.folderKind) {
        const kind = normalizeSpecialKind(c.special ? c.special[1] : activity.folderKind);
        const iconUrl = kind === 'lecture' ? ICONS.lecture : (kind === 'tutorial' ? ICONS.tutorial : ICONS.lab);
        const baseLabel = kind[0].toUpperCase() + kind.slice(1);
        const labelText = c.lectureNumber ? `${baseLabel} ${c.lectureNumber}` : baseLabel;
        el.append(...createIconLabel(iconUrl, labelText));
      } else if (c.isFile) {
        el.append(...createIconLabel(ICONS.file, c.activityName));
      } else {
        el.textContent = truncateActivityLabel(c.activityName);
      }

      el.title = activity.resolvedName && activity.resolvedName !== c.activityName
        ? `${c.activityName} (${activity.resolvedName})`
        : (c.activityName || activity.resolvedName || '');

      const isOnlineLectureUrl = c.isUrlLink && /\blectures?\b/i.test(c.matchText);
      const isEduwiki = isEduwikiUrl(activity.resolvedUrl || activity.url);
      const subscript = (c.isPageNote || c.isFlattenedNote)
        ? 'Note'
        : (isOnlineLectureUrl
          ? 'ONLINE'
          : (isEduwiki
            ? 'Wiki'
            : ((activity.type && activity.type !== 'Workshop' && !/^(?:file|файл)$/i.test(activity.type))
              ? activity.type
              : getFileExtensionLabel(activity))));
      if (subscript) {
        const type = document.createElement('span');
        type.className = 'mh-type';
        type.textContent = subscript;
        el.append(type);
      }
      li.append(el);

      const linkedDiscussion = discussionByActivity.get(activity);
      if (linkedDiscussion) {
        const discLink = document.createElement('a');
        discLink.className = 'mh-discussion-bubble';
        discLink.href = linkedDiscussion.url;
        discLink.target = '_blank';
        discLink.rel = 'noopener noreferrer';
        discLink.title = `Discussion: ${linkedDiscussion.name}`;
        discLink.setAttribute('aria-label', `Discussion: ${linkedDiscussion.name}`);
        const discImg = document.createElement('img');
        discImg.src = ICONS.discussion;
        discImg.alt = '';
        discLink.append(discImg);
        if (linkedDiscussion.type === 'URL' || /\/mod\/url\/view\.php/i.test(String(linkedDiscussion.url || ''))) {
          resolveDirectUrl(linkedDiscussion.url).then(directUrl => {
            if (directUrl && directUrl !== discLink.href) {
              discLink.href = directUrl;
              linkedDiscussion.url = directUrl;
            }
          });
        }
        li.append(discLink);
      }
      items.push({ key: getActivitySortKey(c, isGeneral, hasSingleLecture), idx: items.length, li, nestedFolderName: activity.nestedFolderName || '', nestedFolderKey: activity.nestedFolderKey || '' });
    });

    const sorted = items
      .sort((a, b) => (a.key[0] - b.key[0]) || (a.key[1] - b.key[1]) || (a.key[2] - b.key[2]) || (a.key[3] - b.key[3]) || (a.idx - b.idx));

    if (!settings.nestedFoldersDisplay) {
      sorted.forEach(({ li }) => list.append(li));
      return list;
    }

    const folderCounts = new Map();
    sorted.forEach(item => {
      if (item.nestedFolderKey && item.nestedFolderName) {
        folderCounts.set(item.nestedFolderKey, (folderCounts.get(item.nestedFolderKey) || 0) + 1);
      }
    });

    const animateSubfolderToggle = (groupLi, collapse) => {
      const labelEl = groupLi.querySelector('.mh-subfolder-label');
      const collapsedEl = groupLi.querySelector('.mh-subfolder-collapsed-body');
      const itemsEl = groupLi.querySelector('.mh-subfolder-items');
      if (collapsedEl) collapsedEl.hidden = !collapse;
      if (prefersReducedMotion()) {
        groupLi.classList.toggle('is-collapsed', collapse);
        return;
      }
      if (groupLi._collapseAnim) {
        groupLi._collapseAnim.cancel();
        groupLi._collapseAnim = null;
      }
      labelEl?.getAnimations().forEach(a => a.cancel());
      collapsedEl?.getAnimations().forEach(a => a.cancel());
      itemsEl?.getAnimations().forEach(a => a.cancel());

      const startW = groupLi.getBoundingClientRect().width;
      groupLi.classList.toggle('is-collapsed', collapse);
      const endW = groupLi.getBoundingClientRect().width;

      if (collapse) {
        labelEl?.animate(
          [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(0)' }],
          { duration: 180, easing: 'ease' }
        );
        collapsedEl?.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 220, easing: 'ease' }
        );
      } else {
        labelEl?.animate(
          [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'translateX(0)' }],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        itemsEl?.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 200, easing: 'ease' }
        );
      }

      if (Math.abs(startW - endW) < 1) return;
      groupLi.style.overflowX = 'clip';
      groupLi.style.overflowY = 'visible';
      const anim = groupLi.animate(
        [{ width: `${startW}px` }, { width: `${endW}px` }],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      groupLi._collapseAnim = anim;
      anim.onfinish = () => {
        if (groupLi._collapseAnim === anim) {
          groupLi._collapseAnim = null;
          groupLi.style.width = '';
          groupLi.style.overflowX = '';
          groupLi.style.overflowY = '';
        }
      };
    };

    const consumedIndices = new Set();
    for (let idx = 0; idx < sorted.length; idx++) {
      if (consumedIndices.has(idx)) continue;
      const cur = sorted[idx];
      if (cur.isLazyFolder) {
        list.append(cur.li);
        continue;
      }
      const key = cur.nestedFolderKey;
      const count = key ? (folderCounts.get(key) || 0) : 0;
      if (count >= 2 && cur.nestedFolderName) {
        const groupLi = document.createElement('li');
        const hasSavedState = Boolean(section._subfolderExpandedMap?.has(key));
        const startCollapsed = hasSavedState
          ? !section._subfolderExpandedMap.get(key)
          : (settings.nestedFoldersCollapsed && opts.expandedSubfolderKey !== key);
        groupLi.className = startCollapsed ? 'mh-subfolder-group is-collapsed' : 'mh-subfolder-group';
        const label = document.createElement('span');
        label.className = 'mh-subfolder-label';
        label.title = cur.nestedFolderName;
        const nameSpan = document.createElement('span');
        nameSpan.className = 'mh-subfolder-name';
        nameSpan.textContent = cur.nestedFolderName;
        label.append(nameSpan);
        const collapsedBtn = document.createElement('button');
        collapsedBtn.type = 'button';
        collapsedBtn.className = 'mh-subfolder-collapsed-body';
        collapsedBtn.hidden = !startCollapsed;
        collapsedBtn.title = cur.nestedFolderName;
        collapsedBtn.setAttribute('aria-label', `Expand ${cur.nestedFolderName}`);
        collapsedBtn.append(...createIconLabel(ICONS.folderEmpty, cur.nestedFolderName));
        const subUl = document.createElement('ul');
        subUl.className = 'mh-subfolder-items';
        for (let j = idx; j < sorted.length; j++) {
          if (sorted[j].nestedFolderKey === key) {
            subUl.append(sorted[j].li);
            consumedIndices.add(j);
          }
        }
        groupLi.append(label, collapsedBtn, subUl);
        groupLi.addEventListener('click', event => {
          if (groupLi.classList.contains('is-collapsed')) {
            event.stopPropagation();
            section._subfolderExpandedMap ||= new Map();
            section._subfolderExpandedMap.set(key, true);
            animateSubfolderToggle(groupLi, false);
          } else if (event.target.closest('.mh-subfolder-label') || !event.target.closest('.mh-subfolder-items li')) {
            event.stopPropagation();
            section._subfolderExpandedMap ||= new Map();
            section._subfolderExpandedMap.set(key, false);
            animateSubfolderToggle(groupLi, true);
          }
        });
        list.append(groupLi);
      } else {
        list.append(cur.li);
      }
    }
    return list;
  }

  function stopElapsedTimer(stateHost) {
    if (!stateHost) return;
    if (stateHost._timerRaf) { cancelAnimationFrame(stateHost._timerRaf); stateHost._timerRaf = 0; }
    if (stateHost._timerDelay) { clearTimeout(stateHost._timerDelay); stateHost._timerDelay = 0; }
  }

  function startElapsedTimer(timerEl, startedAt, stateHost, onTimeout40s = null) {
    stopElapsedTimer(stateHost);
    if (!timerEl || !startedAt) return;
    const tick = () => {
      if (!timerEl.isConnected) return;
      const elapsed = performance.now() - startedAt;
      if (elapsed >= 4000) {
        timerEl.hidden = false;
        timerEl.classList.toggle('is-overdue', elapsed >= 30000);
        if (elapsed >= 40000 && onTimeout40s && !stateHost._retried40s) {
          stateHost._retried40s = true;
          onTimeout40s();
        }
        if (elapsed < 10000) {
          timerEl.textContent = `${(elapsed / 1000).toFixed(3)}s`;
          stateHost._timerRaf = requestAnimationFrame(tick);
        } else {
          timerEl.textContent = `${Math.floor(elapsed / 1000)}s`;
          const nextSecIn = 1000 - (elapsed % 1000) + 16;
          stateHost._timerDelay = setTimeout(() => { stateHost._timerRaf = requestAnimationFrame(tick); }, nextSecIn);
        }
      }
    };
    const initialElapsed = performance.now() - startedAt;
    if (initialElapsed >= 4000) {
      tick();
    } else {
      stateHost._timerDelay = setTimeout(() => { stateHost._timerRaf = requestAnimationFrame(tick); }, 4000 - initialElapsed);
    }
  }

  function renderCourseSections(card, data, app) {
    stopElapsedTimer(card);
    card._sectionsRendered = true;
    card._courseData = data;
    card._sectionRefs = [];
    const pendingSel = store.selectedCourses.get(card._course.id);
    if (pendingSel?.pendingDefaultSelect) {
      pendingSel.pendingDefaultSelect = false;
      data.sections.forEach((sec, idx) => {
        if (!isGeneralSection(sec)) pendingSel.selectedFolders.add(idx);
      });
    }
    const body = card.querySelector('.mh-sections-inner');
    body.replaceChildren();
    if (!data.sections.length) {
      body.textContent = 'No sections were found. Open the course to view it in Moodle.';
      return;
    }

    const rail = document.createElement('div');
    rail.className = 'mh-section-rail';
    rail.setAttribute('role', 'tablist');
    attachSmoothHorizontalScroll(rail);

    const tabPanel = document.createElement('div');
    tabPanel.className = 'mh-tab-panel';
    tabPanel.setAttribute('role', 'tabpanel');
    attachSmoothHorizontalScroll(tabPanel);

    function stopPlaceholderTimer() {
      stopElapsedTimer(tabPanel);
    }

    function showTabPlaceholder(mode = 'idle', startedAt = 0, onTimeout40s = null) {
      stopPlaceholderTimer();
      const loading = mode === 'loading' || mode === true;
      const empty = mode === 'empty';
      if (!loading) tabPanel.classList.remove('has-active');
      tabPanel.scrollLeft = 0;
      const placeholder = document.createElement('div');
      placeholder.className = 'mh-tab-placeholder';
      const wrap = document.createElement('div');
      wrap.className = 'mh-tab-folder-wrap';
      const dot = document.createElement('img');
      dot.className = 'mh-tab-loading-dot';
      dot.src = ICONS.loading;
      dot.alt = loading ? 'Loading folder' : '';
      dot.hidden = !loading;
      const isDownloadPrompt = !empty && !loading && app.classList.contains('has-selection') && card.classList.contains('is-selected');
      const icon = document.createElement('img');
      icon.className = 'mh-tab-folder-icon';
      icon.src = empty ? ICONS.emptyFolder : (loading ? ICONS.folderOpen : (isDownloadPrompt ? ICONS.downloadPrompt : ICONS.folderClosed));
      icon.alt = '';
      wrap.append(dot, icon);
      const text = document.createElement('p');
      text.className = 'mh-tab-placeholder-text';
      text.textContent = empty ? 'Empty folder' : (loading ? 'Opening...' : (isDownloadPrompt ? 'Select folders for download' : 'Open folder to start'));

      if (loading && startedAt) {
        const timerEl = document.createElement('span');
        timerEl.className = 'mh-tab-placeholder-timer';
        timerEl.hidden = true;
        text.append(timerEl);
        placeholder.append(wrap, text);
        tabPanel.replaceChildren(placeholder);
        startElapsedTimer(timerEl, startedAt, tabPanel, onTimeout40s);
        return;
      }

      placeholder.append(wrap, text);
      tabPanel.replaceChildren(placeholder);
    }
    showTabPlaceholder();

    let activeFolder = null;
    let isRestoringScroll = false;
    tabPanel.addEventListener('scroll', () => {
      if (!isRestoringScroll && activeFolder?._scrollKey && !activeFolder._isDenesting && tabPanel.querySelector('.mh-activities')) {
        store.tabScrollMap.set(activeFolder._scrollKey, tabPanel.scrollLeft);
      }
    }, { passive: true });

    data.sections.forEach((section, sectionIndex) => {
      const folder = document.createElement('section');
      folder.className = 'mh-section';
      folder._scrollKey = `${card._course.id}:${sectionIndex}`;
      folder._section = section;
      const heading = document.createElement('button');
      heading.type = 'button';
      heading.className = 'mh-section-title';
      heading.title = section.title;
      const headingFolderIcon = document.createElement('img');
      headingFolderIcon.className = 'mh-section-folder-icon';
      headingFolderIcon.alt = '';
      headingFolderIcon.setAttribute('aria-hidden', 'true');
      const headingTitleText = document.createElement('span');
      headingTitleText.className = 'mh-section-title-text';
      headingTitleText.textContent = section.title;
      const syncFolderTabIcon = () => {
        const hasContents = Boolean(section.note || section.noteHtml || section.activities?.length);
        headingFolderIcon.src = hasContents ? ICONS.folderClosed : ICONS.folderEmpty;
      };
      syncFolderTabIcon();
      heading.append(headingFolderIcon, headingTitleText);
      if (section.title.length > 10) heading.classList.add('mh-title-long');
      if (section.title.length <= 10) heading.classList.add('mh-title-short');
      if (/^assignments$/i.test(section.title.trim())) heading.classList.add('mh-title-assignments');
      heading.setAttribute('role', 'tab');
      heading.setAttribute('aria-selected', 'false');

      const hasPendingWork = () => section.activities.some(a =>
        (a.isFolder && !a.denested && (!settings.lowInternetLoad || a.inlineFiles?.length)) || (a.isResource && !a.inspected) || (a.isUrlLink && !a.urlResolved)
      );

      function renderIntoPanel(expandedSubfolderKey = '') {
        if (activeFolder !== folder) return;
        const shouldHideEmpty = hasPendingWork() || (!section.note && !section.noteHtml && !section.activities.length);
        if (shouldHideEmpty) {
          tabPanel.classList.remove('has-active');
          showTabPlaceholder(hasPendingWork() ? 'loading' : 'empty', folder._denestStartedAt || 0, folder._retryDenest || null);
          return;
        }
        stopPlaceholderTimer();
        if (tabPanel.classList.contains('has-active')) {
          store.tabScrollMap.set(folder._scrollKey, tabPanel.scrollLeft);
        }
        tabPanel.classList.add('has-active');
        tabPanel.replaceChildren(buildActivityList(section, app, {
          course: card._course,
          expandedSubfolderKey,
          onSubfolderLoaded: loadedKey => renderIntoPanel(loadedKey)
        }));
        const savedScroll = store.tabScrollMap.get(folder._scrollKey) || 0;
        isRestoringScroll = true;
        requestAnimationFrame(() => {
          tabPanel.scrollLeft = savedScroll;
          isRestoringScroll = false;
        });
      }

      let denestPromise = null;
      folder._hasPendingWork = hasPendingWork;
      function ensureDenested(preserveStartedAt = false) {
        if (!denestPromise || (!folder._isDenesting && hasPendingWork())) {
          denestPromise = null;
          folder._denestDone = false;
          const folderTasks = section.activities.filter(a => a.isFolder && !a.denested && (!settings.lowInternetLoad || a.inlineFiles?.length));
          const resourceTasks = section.activities.filter(a => a.isResource && !a.inspected);
          const urlTasks = section.activities.filter(a => a.isUrlLink && !a.urlResolved);
          if (!folderTasks.length && !resourceTasks.length && !urlTasks.length) {
            folder._denestDone = true;
            denestPromise = Promise.resolve();
            return denestPromise;
          }
          folder._isDenesting = true;
          if (!preserveStartedAt || !folder._denestStartedAt) {
            folder._denestStartedAt = performance.now();
            tabPanel._retried40s = false;
          }
          if (activeFolder === folder && hasPendingWork()) renderIntoPanel();

          const signal = card._abortCtrl?.signal || null;

          const folderJobs = folderTasks.map(async folderActivity => {
            const idx = section.activities.indexOf(folderActivity);
            if (idx === -1) return;
            const replacement = folderActivity.inlineFiles?.length
              ? folderActivity.inlineFiles
              : await fetchFolderItems(folderActivity, card._course, signal);
            if (replacement.length === 1 && replacement[0] === folderActivity) {
              folderActivity.denested = true;
            } else {
              const curIdx = section.activities.indexOf(folderActivity);
              if (curIdx !== -1) section.activities.splice(curIdx, 1, ...replacement);
            }
          });

          const resourceJobs = resourceTasks.map(async resActivity => {
            const info = await inspectResourceType(resActivity, signal);
            resActivity.inspected = true;
            if (info) {
              resActivity.resolvedUrl = info.resolvedUrl;
              resActivity.resolvedName = info.resolvedName;
              resActivity.contentType = info.contentType;
              resActivity.isVideo = info.isVideo;
              resActivity.isMedia = info.isMedia;
            }
          });

          const urlJobs = urlTasks.map(async urlActivity => {
            const directUrl = await resolveDirectUrl(urlActivity.url, signal);
            urlActivity.urlResolved = true;
            if (directUrl) {
              urlActivity.url = directUrl;
              urlActivity.resolvedUrl = directUrl;
              urlActivity.isYoutubeLink = isYouTubeUrl(directUrl);
            }
          });

          const runPromise = Promise.all([...folderJobs, ...resourceJobs, ...urlJobs])
            .then(() => {
              if (denestPromise !== runPromise) return;
              folder._denestDone = true;
            })
            .catch(err => {
              if (denestPromise !== runPromise) return;
              if (err?.name === 'AbortError' || signal?.aborted) {
                denestPromise = null;
                folder._denestPromise = null;
                return;
              }
              folder._denestDone = true;
            })
            .finally(() => {
              if (denestPromise !== runPromise) return;
              folder._isDenesting = false;
              if (card._activeFolderPromise === runPromise) card._activeFolderPromise = null;
              syncFolderTabIcon();
              if (activeFolder === folder && card.classList.contains('is-open')) renderIntoPanel();
            });
          denestPromise = runPromise;
          folder._denestPromise = runPromise;
          if (activeFolder === folder) card._activeFolderPromise = runPromise;
        }
        return denestPromise;
      }

      folder._retryDenest = () => {
        section.activities.forEach(a => {
          if (a.isFolder && !a.denested) store.folderCache.delete(a.url);
          if (a.isResource && !a.inspected) store.resourceCache.delete(a.url);
          if (a.isUrlLink && !a.urlResolved) store.urlCache.delete(a.url);
        });
        denestPromise = null;
        folder._denestPromise = null;
        ensureDenested(true);
      };

      const resetFolderState = (targetFolder, targetSection) => {
        if (!settings.resetStateOnClose) return;
        if (targetFolder?._scrollKey) store.tabScrollMap.delete(targetFolder._scrollKey);
        targetSection?._subfolderExpandedMap?.clear();
      };
      folder._ensureDenested = ensureDenested;
      heading.addEventListener('click', () => {
        const wasExpanded = folder.classList.contains('is-expanded');
        if (activeFolder && activeFolder !== folder) {
          resetFolderState(activeFolder, activeFolder._section);
          activeFolder.classList.remove('is-expanded');
          activeFolder.querySelector('.mh-section-title')?.setAttribute('aria-selected', 'false');
        }
        if (wasExpanded) {
          resetFolderState(folder, section);
          folder.classList.remove('is-expanded');
          heading.setAttribute('aria-selected', 'false');
          activeFolder = null;
          card._activeFolderPromise = null;
          showTabPlaceholder();
          return;
        }
        activeFolder = folder;
        folder.classList.add('is-expanded');
        heading.setAttribute('aria-selected', 'true');
        renderIntoPanel();
        const p = ensureDenested();
        if (!folder._denestDone && folder._isDenesting) card._activeFolderPromise = p;
      });

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'mh-folder-select-btn';
      selectBtn.setAttribute('aria-label', `Select folder ${section.title} for download`);
      const selectIcon = document.createElement('span');
      selectIcon.className = 'mh-select-icon';
      selectBtn.append(selectIcon);

      let isHovered = false;
      const syncFolderSelectBtn = () => {
        const sel = store.selectedCourses.get(card._course.id);
        const isSelected = Boolean(sel && sel.selectedFolders.has(sectionIndex));
        folder.classList.toggle('is-folder-selected', isSelected);
        selectBtn.classList.toggle('is-folder-selected', isSelected);
        selectBtn.setAttribute('aria-pressed', String(isSelected));
        selectBtn.title = isSelected ? `Deselect ${section.title}` : `Select ${section.title}`;
        const iconUrl = isSelected
          ? (isHovered ? ICONS.folderSelectRemove : ICONS.folderSelectDone)
          : (isHovered ? ICONS.folderSelectAdd : ICONS.folderSelectNone);
        setSelectionIcon(selectIcon, iconUrl);
      };
      selectBtn.addEventListener('mouseenter', () => { isHovered = true; syncFolderSelectBtn(); });
      selectBtn.addEventListener('mouseleave', () => { isHovered = false; syncFolderSelectBtn(); });
      selectBtn.addEventListener('click', event => {
        event.stopPropagation();
        card._onToggleFolderSelection?.(sectionIndex);
      });
      syncFolderSelectBtn();
      card._sectionRefs[sectionIndex] = { folder, section, syncFolderSelectBtn, ensureDenested };

      folder.append(heading, selectBtn);
      rail.append(folder);
    });

    let preloadStarted = false;
    card._denestFolders = () => {
      if (settings.lowInternetLoad) return;
      if (preloadStarted || !card.classList.contains('is-open')) return;
      preloadStarted = true;
      const queue = [...rail.querySelectorAll('.mh-section')];
      (async () => {
        try {
          for (const f of queue) {
            if (!card.classList.contains('is-open')) break;
            if (activeFolder && activeFolder !== f && activeFolder._denestPromise && !activeFolder._denestDone) {
              await activeFolder._denestPromise;
            }
            if (!card.classList.contains('is-open')) break;
            if (!f._denestDone || f._hasPendingWork?.()) {
              await f._ensureDenested?.();
            }
          }
        } finally {
          if (!card.classList.contains('is-open')) preloadStarted = false;
        }
      })();
    };
    card._syncFolderSelectionUI = () => {
      card._sectionRefs?.forEach(ref => ref?.syncFolderSelectBtn?.());
    };
    card._syncSelectionPlaceholder = () => {
      if (!activeFolder && !tabPanel.classList.contains('has-active')) {
        showTabPlaceholder('idle');
      }
    };
    card._rerenderActiveFolder = () => {
      if (activeFolder && card.classList.contains('is-open')) {
        const folderRef = card._sectionRefs?.find(r => r?.folder === activeFolder);
        if (folderRef) {
          const sec = folderRef.section;
          const hasPending = sec.activities.some(a =>
            (a.isFolder && !a.denested && (!settings.lowInternetLoad || a.inlineFiles?.length)) || (a.isResource && !a.inspected) || (a.isUrlLink && !a.urlResolved)
          );
          if (!hasPending && (sec.note || sec.noteHtml || sec.activities.length)) {
            tabPanel.replaceChildren(buildActivityList(sec, app, {
              course: card._course,
              onSubfolderLoaded: () => card._rerenderActiveFolder()
            }));
          }
        }
      }
    };
    card._closeActiveFolder = () => {
      if (activeFolder) {
        if (settings.resetStateOnClose) {
          if (activeFolder._scrollKey) store.tabScrollMap.delete(activeFolder._scrollKey);
          activeFolder._section?._subfolderExpandedMap?.clear();
        }
        activeFolder.classList.remove('is-expanded');
        activeFolder.querySelector('.mh-section-title')?.setAttribute('aria-selected', 'false');
        activeFolder = null;
        card._activeFolderPromise = null;
      }
      showTabPlaceholder('idle');
    };
    card._resetCourseUiState = () => {
      if (!settings.resetStateOnClose) return;
      card._closeActiveFolder?.();
      data.sections.forEach((sec, idx) => {
        sec._subfolderExpandedMap?.clear();
        store.tabScrollMap.delete(`${card._course.id}:${idx}`);
      });
      tabPanel._resetHorizontalScroll ? tabPanel._resetHorizontalScroll() : (tabPanel.scrollLeft = 0);
      rail._resetHorizontalScroll ? rail._resetHorizontalScroll() : (rail.scrollLeft = 0);
      rail.scrollTop = 0;
    };
    if (card.classList.contains('is-open')) {
      if (card.classList.contains('is-selected')) card._closeActiveFolder();
      card._denestFolders();
    }
    card._onSelectionSyncAfterLoad?.();
    body.append(rail, tabPanel);
  }

  // ---------------------------------------------------------------------------
  // Dashboard & Preload Helpers
  // ---------------------------------------------------------------------------
  function formatDashDate(date) {
    const now = new Date();
    const sameYear = date.getFullYear() === now.getFullYear();
    return date.toLocaleString(undefined, {
      ...(sameYear ? {} : { year: 'numeric' }),
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  async function runPool(items, concurrency, fn) {
    const queue = [...items];
    await Promise.all(Array.from({ length: concurrency }, async () => {
      while (queue.length) await fn(queue.shift());
    }));
  }

  // ---------------------------------------------------------------------------
  // Application Bootstrap
  // ---------------------------------------------------------------------------
  async function init() {
    injectStyles();

    const app = document.createElement('section');
    app.id = 'moodle-course-hub';
    app.innerHTML = `
      <div class="mh-heading">
        <div>
          <h2><span class="mh-heading-icon" aria-hidden="true"></span><span>My courses</span></h2>
        </div>
        <div class="mh-controls">
          <button id="mh-settings-btn" type="button" title="Settings" aria-label="Settings">
            <img src="${ICONS.settings}" alt="" aria-hidden="true">
          </button>
          <input id="mh-search" type="search" placeholder="Filter courses…" aria-label="Filter courses">
          <div class="mh-filter">
            <button id="mh-filter-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Filter courses by grouping" title="Filter: All">
              <img src="${ICONS.filter}" alt="" aria-hidden="true">
            </button>
            <ul id="mh-filter-menu" class="mh-filter-menu" role="menu" hidden></ul>
          </div>
          <button id="mh-download-btn" type="button" title="Select courses to download" aria-label="Select courses to download">
            <img src="${ICONS.downloadPrompt}" alt="" aria-hidden="true">
            <span>Download</span>
          </button>
          <button id="mh-dash-open-btn" class="is-loading" type="button" aria-expanded="false" aria-controls="mh-dashboard">
            <img src="${ICONS.dashboard}" alt="" aria-hidden="true">
            <span>Dashboard</span>
          </button>
        </div>
      </div>
      <div class="mh-layout">
        <div id="mh-courses" class="mh-courses">
          <div class="mh-course-skeleton" aria-hidden="true"></div>
          <div class="mh-course-skeleton" aria-hidden="true"></div>
          <div class="mh-course-skeleton" aria-hidden="true"></div>
          <div class="mh-course-skeleton" aria-hidden="true"></div>
        </div>
        <aside id="mh-dashboard" class="mh-side" hidden>
          <div class="mh-side-head">
            <h2>Dashboard</h2>
            <div class="mh-side-head-actions">
              <span id="mh-dash-plug" class="mh-plug" title="Loading courses…"><img src="${ICONS.loading}" alt="Loading"></span>
              <button id="mh-dash-close-btn" type="button" title="Close dashboard" aria-label="Close dashboard"><img src="${ICONS.dashClose}" alt=""></button>
            </div>
          </div>
          <p class="mh-muted">Active, upcoming and past activities from your courses.</p>
          <div class="mh-dash-filters" aria-label="Dashboard filters">
            <div class="mh-dash-group" role="group" aria-label="Activity status">
              <span class="mh-seg-thumb" aria-hidden="true"></span>
              <button type="button" class="mh-dash-pill is-active" data-dash-status="ongoing">Ongoing</button>
              <button type="button" class="mh-dash-pill" data-dash-status="past">Past</button>
              <button type="button" class="mh-dash-pill" data-dash-status="all">All</button>
            </div>
            <div class="mh-dash-group" role="group" aria-label="Timeframe">
              <span class="mh-seg-thumb" aria-hidden="true"></span>
              <button type="button" class="mh-dash-pill" data-dash-range="all">Any time</button>
              <button type="button" class="mh-dash-pill is-active" data-dash-range="week">Week</button>
              <button type="button" class="mh-dash-pill" data-dash-range="month">Month</button>
            </div>
          </div>
          <div id="mh-tasks"><div class="mh-plug mh-plug-block"><img src="${ICONS.loading}" alt="Loading"></div></div>
        </aside>
      </div>
      <div id="mh-download-toast" aria-live="polite" aria-hidden="true">
        <button type="button" class="mh-dl-hide" aria-label="Hide download toast" title="Hide"><span class="mh-select-icon"></span></button>
        <button type="button" class="mh-dl-close" aria-label="Cancel download" title="Cancel download"><span class="mh-select-icon"></span></button>
        <div class="mh-dl-main">
          <button type="button" class="mh-dl-left" aria-label="Pause download" title="Pause download">
            <img src="${ICONS.dlTimer}" alt="">
          </button>
          <div class="mh-dl-right">
            <div class="mh-dl-top">
              <span class="mh-dl-header">Preparing download…</span>
              <span class="mh-dl-pct"><span class="mh-dl-course-pct"></span><span class="mh-dl-total-pct">0%</span></span>
            </div>
            <span class="mh-dl-file">Collecting files…</span>
          </div>
        </div>
        <div class="mh-dl-bars">
          <div class="mh-dl-track"><div class="mh-dl-fill"></div></div>
          <div class="mh-dl-zip-track"><div class="mh-dl-zip-fill"></div></div>
        </div>
      </div>
      <div id="mh-download-edge-bar" role="button" tabindex="0" aria-label="Show download progress" title="Show download progress" aria-hidden="true">
        <div class="mh-dl-edge-track"><div class="mh-dl-edge-fill"></div></div>
        <div class="mh-dl-edge-zip-track"><div class="mh-dl-edge-zip-fill"></div></div>
      </div>
      <div id="mh-download-cancel-toast" role="alertdialog" aria-hidden="true">
        <span class="mh-dl-cancel-msg">Cancel the download?</span>
        <div class="mh-dl-cancel-actions">
          <button type="button" class="mh-dl-btn-continue">Continue</button>
          <button type="button" class="mh-dl-btn-confirm">Cancel</button>
        </div>
      </div>`;

    nativeBlock.hidden = true;
    nativeBlock.insertAdjacentElement('afterend', app);

    app.classList.toggle('is-reduced-motion', prefersReducedMotion());
    syncZenStylesheet(settings.zenMode);
    const headingIconHost = app.querySelector('.mh-heading-icon');
    setSelectionIcon(headingIconHost, ICONS.teacher);
    const settingsBtn = app.querySelector('#mh-settings-btn');
    const coursesRoot = app.querySelector('#mh-courses');
    const tasksRoot = app.querySelector('#mh-tasks');
    const status = app.querySelector('#mh-status');
    const dashPlug = app.querySelector('#mh-dash-plug');
    const dashboardEl = app.querySelector('#mh-dashboard');
    const downloadBtn = app.querySelector('#mh-download-btn');
    const dlToast = app.querySelector('#mh-download-toast');
    const dlHideBtn = dlToast.querySelector('.mh-dl-hide');
    const dlCloseBtn = dlToast.querySelector('.mh-dl-close');
    setSelectionIcon(dlHideBtn.querySelector('.mh-select-icon'), ICONS.dashClose);
    setSelectionIcon(dlCloseBtn.querySelector('.mh-select-icon'), ICONS.dlClose);
    const dlEdgeBar = app.querySelector('#mh-download-edge-bar');
    const dlEdgeFill = dlEdgeBar.querySelector('.mh-dl-edge-fill');
    const dlEdgeZipFill = dlEdgeBar.querySelector('.mh-dl-edge-zip-fill');
    const dlCancelToast = app.querySelector('#mh-download-cancel-toast');
    const dlCancelContinueBtn = dlCancelToast.querySelector('.mh-dl-btn-continue');
    const dlCancelConfirmBtn = dlCancelToast.querySelector('.mh-dl-btn-confirm');
    const dlIconBtn = dlToast.querySelector('.mh-dl-left');
    const dlIcon = dlIconBtn.querySelector('img');
    const dlHeader = dlToast.querySelector('.mh-dl-header');
    const dlCoursePct = dlToast.querySelector('.mh-dl-course-pct');
    const dlTotalPct = dlToast.querySelector('.mh-dl-total-pct');
    const dlFile = dlToast.querySelector('.mh-dl-file');
    const dlFill = dlToast.querySelector('.mh-dl-fill');
    const dlZipFill = dlToast.querySelector('.mh-dl-zip-fill');
    const dashOpenBtn = app.querySelector('#mh-dash-open-btn');
    const dashCloseBtn = app.querySelector('#mh-dash-close-btn');
    const searchInput = app.querySelector('#mh-search');
    const filterBtn = app.querySelector('#mh-filter-btn');
    const filterMenu = app.querySelector('#mh-filter-menu');

    const courseMenu = document.createElement('ul');
    courseMenu.className = 'mh-course-menu';
    courseMenu.setAttribute('role', 'menu');
    courseMenu.hidden = true;
    app.append(courseMenu);

    window.addEventListener('scroll', event => {
      const t = event.target;
      if (t === document || t === document.documentElement || t === document.body || t === window) {
        closeCourseMenu();
        event.stopImmediatePropagation();
      }
    }, { capture: true, passive: true });

    function closeCourseMenu() {
      if (courseMenu.hidden) return;
      courseMenu.hidden = true;
      window.removeEventListener('scroll', closeCourseMenu);
      window.removeEventListener('resize', closeCourseMenu);
      if (store.activeCourseMenuBtn) {
        store.activeCourseMenuBtn.setAttribute('aria-expanded', 'false');
        const btnIcon = store.activeCourseMenuBtn.querySelector('img');
        if (btnIcon) btnIcon.src = ICONS.courseActions;
        store.activeCourseMenuBtn = null;
      }
    }

    function syncSegThumb(group, instant = false) {
      if (!group) return;
      const thumb = group.querySelector('.mh-seg-thumb');
      const active = group.querySelector('.mh-dash-pill.is-active');
      if (!thumb || !active) return;
      const runInstant = instant || prefersReducedMotion();
      if (runInstant) thumb.classList.add('is-instant');
      else thumb.classList.remove('is-instant');
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translateX(${active.offsetLeft}px)`;
      if (runInstant) {
        void thumb.offsetWidth;
        thumb.classList.remove('is-instant');
      }
    }

    function setDashboardOpen(open) {
      dashboardEl.hidden = !open;
      dashOpenBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        requestAnimationFrame(() => {
          dashboardEl.querySelectorAll('.mh-dash-group').forEach(g => syncSegThumb(g, true));
        });
      }
    }

    function setFilterMenuOpen(open) {
      filterMenu.hidden = !open;
      filterBtn.setAttribute('aria-expanded', String(open));
    }

    function updateCourseNotifications() {
      const nowMs = Date.now();
      store.cards.forEach((card, courseId) => {
        const btn = card._notifBtn;
        if (!btn) return;
        const ongoingCount = (store.taskMap.get(courseId) || []).filter(item =>
          item.isAssessment && (item.start || item.end) && !(item.end && item.end.getTime() < nowMs)
        ).length;
        btn.hidden = ongoingCount === 0;
        if (ongoingCount > 0) {
          btn.textContent = `${ongoingCount} ongoing`;
          btn.title = `${ongoingCount} ongoing ${ongoingCount === 1 ? 'activity' : 'activities'} — Click to open Dashboard`;
          btn.setAttribute('aria-label', `${ongoingCount} ongoing ${ongoingCount === 1 ? 'activity' : 'activities'}. Open Dashboard`);
        }
      });
    }

    function renderTasks() {
      dashPlug.hidden = !store.isFetchingCourses;
      dashOpenBtn.classList.toggle('is-loading', store.isFetchingCourses);
      const nowMs = Date.now();
      const rangeDays = store.dashRange === 'week' ? 7 : (store.dashRange === 'month' ? 30 : null);
      const minFuture = nowMs - 86400000 * 30;
      const maxFuture = rangeDays ? nowMs + rangeDays * 86400000 : Infinity;
      const minPast = rangeDays ? nowMs - rangeDays * 86400000 : -Infinity;

      const allItems = [...store.taskMap.values()].flat().filter(item => item.start || item.end);
      const items = allItems
        .filter(item => {
          const refDate = item.end || item.start;
          const refMs = refDate.getTime();
          const isPast = Boolean(item.end && item.end.getTime() < nowMs);
          if (store.dashStatus === 'ongoing') return !isPast && refMs >= minFuture && refMs <= maxFuture;
          if (store.dashStatus === 'past') return isPast && refMs >= minPast;
          return isPast ? refMs >= minPast : (refMs >= minFuture && refMs <= maxFuture);
        })
        .sort((a, b) => {
          const aPast = Boolean(a.end && a.end.getTime() < nowMs);
          const bPast = Boolean(b.end && b.end.getTime() < nowMs);
          if (aPast !== bPast) return aPast ? 1 : -1;
          const aTime = (a.end || a.start).getTime();
          const bTime = (b.end || b.start).getTime();
          return aPast ? bTime - aTime : aTime - bTime;
        });

      updateCourseNotifications();
      tasksRoot.replaceChildren();
      if (!items.length) {
        if (store.isFetchingCourses) {
          tasksRoot.innerHTML = `<div class="mh-plug mh-plug-block"><img src="${ICONS.loading}" alt="Loading"></div>`;
          return;
        }
        const empty = document.createElement('p');
        empty.className = 'mh-muted';
        empty.textContent = 'No matching deadlines or quizzes for the selected filter.';
        tasksRoot.append(empty);
        return;
      }

      for (const item of items) {
        const isPast = Boolean(item.end && item.end.getTime() < nowMs);
        const link = document.createElement('a');
        link.className = `mh-task${isPast ? ' is-past' : ''}`;
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        const top = document.createElement('div');
        top.className = 'mh-task-top';
        const badge = document.createElement('span');
        badge.className = `mh-badge${item.type === 'Quiz' ? ' is-quiz' : ''}`;
        badge.textContent = item.type || 'Activity';
        const statusIcon = document.createElement('img');
        statusIcon.className = 'mh-task-status';
        statusIcon.src = isPast ? ICONS.dashPast : ICONS.dashOngoing;
        statusIcon.alt = isPast ? 'Past' : 'Ongoing';
        statusIcon.title = isPast ? 'Past' : 'Ongoing';
        top.append(badge, statusIcon);

        const body = document.createElement('div');
        body.className = 'mh-task-body';
        const title = document.createElement('span');
        title.className = 'mh-task-title';
        title.textContent = item.name;
        const meta = document.createElement('span');
        meta.className = 'mh-task-meta';
        meta.textContent = item.courseName;
        body.append(title, meta);

        const dates = document.createElement('div');
        dates.className = 'mh-task-dates';
        if (item.start && item.end) {
          const sSpan = document.createElement('span');
          sSpan.textContent = formatDashDate(item.start);
          const sep = document.createElement('img');
          sep.className = 'mh-task-date-sep';
          sep.src = ICONS.dashDateSep;
          sep.alt = 'to';
          const eSpan = document.createElement('span');
          eSpan.textContent = formatDashDate(item.end);
          dates.append(sSpan, sep, eSpan);
        } else {
          const singleSpan = document.createElement('span');
          singleSpan.textContent = item.start ? `Opens: ${formatDashDate(item.start)}` : `Closes: ${formatDashDate(item.end)}`;
          dates.append(singleSpan);
        }

        link.append(top, body, dates);
        tasksRoot.append(link);
      }
    }

    function toggleCourseMenu(course, btn) {
      const sameBtn = store.activeCourseMenuBtn === btn && !courseMenu.hidden;
      closeCourseMenu();
      setFilterMenuOpen(false);
      setDashboardOpen(false);
      if (sameBtn) return;

      const isFav = Boolean(course.classifications?.has('favourites'));
      const isHidden = Boolean(course.classifications?.has('hidden'));
      courseMenu.replaceChildren();

      const makeMenuItem = (label, iconUrl, handler) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'none');
        const itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.setAttribute('role', 'menuitem');
        const itemIcon = document.createElement('img');
        itemIcon.src = iconUrl;
        itemIcon.alt = '';
        itemIcon.setAttribute('aria-hidden', 'true');
        const itemLabel = document.createElement('span');
        itemLabel.textContent = label;
        itemBtn.append(itemIcon, itemLabel);
        itemBtn.addEventListener('click', async event => {
          event.stopPropagation();
          closeCourseMenu();
          try {
            await handler();
          } catch (error) {
            console.error('[Moodle Hub] Course action failed:', error);
          }
        });
        li.append(itemBtn);
        return li;
      };

      courseMenu.append(
        makeMenuItem('Select for download', ICONS.selectAll, () => selectCourse(course)),
        makeMenuItem(isFav ? 'Unstar this course' : 'Star this course', isFav ? ICONS.unstarCourse : ICONS.starCourse, () =>
          setCourseFavourite(course, !isFav, coursesRoot, onCourseActionApplied)
        ),
        makeMenuItem(isHidden ? 'Restore to view' : 'Remove from view', isHidden ? ICONS.restoreCourse : ICONS.hideCourse, () =>
          setCourseHidden(course, !isHidden, onCourseActionApplied)
        )
      );

      courseMenu.hidden = false;
      window.addEventListener('scroll', closeCourseMenu, { passive: true });
      window.addEventListener('resize', closeCourseMenu, { passive: true });
      store.activeCourseMenuBtn = btn;
      btn.setAttribute('aria-expanded', 'true');
      const btnIcon = btn.querySelector('img');
      if (btnIcon) btnIcon.src = ICONS.courseActionsOpen;
      const rect = btn.getBoundingClientRect();
      const menuRect = courseMenu.getBoundingClientRect();
      courseMenu.style.top = `${Math.min(window.innerHeight - menuRect.height - 8, rect.bottom + 6)}px`;
      courseMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.right - menuRect.width))}px`;
    }

    function ensureCourseLoaded(course, isPriority = false) {
      if (!store.courseLoadPromises.has(course.id)) {
        const ctrl = new AbortController();
        const card = store.cards.get(course.id);
        if (card) card._courseFetchCtrl = ctrl;
        const p = (async () => {
          try {
            const data = await fetchCourse(course, ctrl.signal);
            if (store.courseLoadPromises.get(course.id) !== p) return data;
            store.taskMap.set(course.id, data.tasks);
            if (card) renderCourseSections(card, data, app);
            renderTasks();
            return data;
          } catch (error) {
            if (error?.name === 'AbortError' || ctrl.signal.aborted) {
              if (store.courseLoadPromises.get(course.id) === p) {
                store.courseLoadPromises.delete(course.id);
              }
              return null;
            }
            if (card) {
              stopElapsedTimer(card);
              const body = card.querySelector('.mh-sections-inner');
              body.replaceChildren();
              const msg = document.createElement('p');
              msg.className = 'mh-muted';
              msg.textContent = 'Could not load this course automatically. Use Open to view it directly.';
              body.append(msg);
            }
            console.warn('[Moodle Hub] Failed loading course', course.name, error);
            return null;
          } finally {
            p._settled = true;
            if (store.priorityCoursePromise === p) store.priorityCoursePromise = null;
          }
        })();
        store.courseLoadPromises.set(course.id, p);
      }
      const promise = store.courseLoadPromises.get(course.id);
      if (isPriority && !promise._settled) store.priorityCoursePromise = promise;
      return promise;
    }

    function retryCourseLoad(course) {
      const card = store.cards.get(course.id);
      card?._courseFetchCtrl?.abort();
      store.cache.delete(course.id);
      store.courseLoadPromises.delete(course.id);
      return ensureCourseLoaded(course, Boolean(card?.classList.contains('is-open')));
    }

    function getCourseSelectionState(courseId) {
      const sel = store.selectedCourses.get(courseId);
      if (!sel) return 'none';
      if (sel.pendingDefaultSelect) return 'all';
      const card = store.cards.get(courseId);
      const sections = card?._courseData?.sections;
      if (!sections) return sel.selectedFolders.size ? 'all' : 'none';
      if (sel.selectedFolders.size === 0) return 'none';
      const defaultIndices = sections
        .map((sec, idx) => (!isGeneralSection(sec) ? idx : -1))
        .filter(idx => idx !== -1);
      const allDefaultsSelected = defaultIndices.length > 0
        ? defaultIndices.every(idx => sel.selectedFolders.has(idx))
        : sel.selectedFolders.size === sections.length;
      return allDefaultsSelected ? 'all' : 'partial';
    }

    function syncSelectionUI() {
      const hasMode = store.selectionMode;
      const count = store.selectedCourses.size;
      app.classList.toggle('has-selection', hasMode);
      downloadBtn.classList.toggle('is-selection-mode', hasMode);
      downloadBtn.classList.toggle('has-selected', count > 0);
      if (!store.isDownloading) {
        downloadBtn.hidden = false;
        downloadBtn.disabled = false;
        const label = downloadBtn.querySelector('span');
        if (label) label.textContent = (hasMode && count === 0) ? 'Cancel' : 'Download';
        downloadBtn.title = !hasMode
          ? 'Select courses to download'
          : (count === 0 ? 'Click anywhere to cancel selection' : 'Download selected courses');
        downloadBtn.setAttribute('aria-label', downloadBtn.title);
      }
      store.cards.forEach((card, courseId) => {
        const state = getCourseSelectionState(courseId);
        const isSelected = state !== 'none';
        card.classList.toggle('is-selected', isSelected);
        if (card._selectBoxBtn) {
          card._selectBoxBtn.dataset.state = state;
          const iconHost = card._selectBoxBtn.querySelector('.mh-select-icon');
          if (iconHost) {
            const iconUrl = state === 'all'
              ? ICONS.selectAll
              : (state === 'partial' ? ICONS.selectPartial : ICONS.selectNone);
            setSelectionIcon(iconHost, iconUrl);
          }
          const countEl = card._selectBoxBtn.querySelector('.mh-select-count');
          if (countEl) {
            const sections = card._courseData?.sections;
            if (isSelected && sections) {
              const totalCount = sections.filter(s => !isGeneralSection(s)).length;
              const sel = store.selectedCourses.get(courseId);
              const selectedCount = sel.pendingDefaultSelect ? totalCount : sel.selectedFolders.size;
              countEl.textContent = `${selectedCount}/${totalCount}`;
            } else {
              countEl.textContent = '';
            }
          }
          card._selectBoxBtn.title = state === 'none' ? 'Select course for download' : 'Deselect course';
        }
        card._syncFolderSelectionUI?.();
        if (card.classList.contains('is-open')) {
          card._syncSelectionPlaceholder?.();
        }
      });
    }

    function selectCourse(course) {
      const card = store.cards.get(course.id);
      const sections = card?._courseData?.sections;
      const selectedFolders = new Set();
      let pendingDefaultSelect = false;
      if (sections) {
        sections.forEach((sec, idx) => {
          if (!isGeneralSection(sec)) selectedFolders.add(idx);
        });
      } else {
        pendingDefaultSelect = true;
      }
      store.selectionMode = true;
      store.selectedCourses.set(course.id, { pendingDefaultSelect, selectedFolders });
      closeCourseMenu();
      syncSelectionUI();
    }

    function deselectCourse(courseId) {
      store.selectedCourses.delete(courseId);
      syncSelectionUI();
    }

    function clearAllSelections() {
      if (!store.selectionMode && !store.selectedCourses.size) return;
      store.selectionMode = false;
      store.selectedCourses.clear();
      syncSelectionUI();
    }

    function toggleFolderSelection(course, sectionIndex) {
      store.selectionMode = true;
      let sel = store.selectedCourses.get(course.id);
      if (!sel) {
        sel = { pendingDefaultSelect: false, selectedFolders: new Set() };
        store.selectedCourses.set(course.id, sel);
      }
      sel.pendingDefaultSelect = false;
      if (sel.selectedFolders.has(sectionIndex)) {
        sel.selectedFolders.delete(sectionIndex);
        if (sel.selectedFolders.size === 0) {
          store.selectedCourses.delete(course.id);
        }
      } else {
        sel.selectedFolders.add(sectionIndex);
      }
      syncSelectionUI();
    }

    function formatToastCourseName(name) {
      const beforeSlash = String(name || '').split('/')[0].trim();
      const stripped = beforeSlash.replace(/^\[[^\]]+\]\s+/, '').trim();
      const clean = stripped || beforeSlash || String(name || '');
      return clean.length > 20 ? `${clean.slice(0, 20).trimEnd()}…` : clean;
    }

    let activeDownloadAbortCtrl = null;
    let isDownloadCancelled = false;
    let isDownloadPaused = false;
    let isToastIconHovered = false;
    let isToastMinimized = false;
    let currentToastMode = 'fetching';
    const pauseWaiters = [];

    function syncDownloadToastIcon() {
      let targetIcon;
      if (currentToastMode === 'done') {
        targetIcon = ICONS.selectAll;
      } else if (isToastIconHovered) {
        targetIcon = isDownloadPaused ? ICONS.dlPlay : ICONS.dlPause;
      } else if (isDownloadPaused) {
        targetIcon = ICONS.dlPause;
      } else {
        targetIcon = currentToastMode === 'zipping'
          ? ICONS.dlArchive
          : (currentToastMode === 'downloading' ? ICONS.downloadPrompt : ICONS.dlTimer);
      }
      if (dlIcon.getAttribute('src') !== targetIcon) dlIcon.setAttribute('src', targetIcon);
      dlIconBtn.title = currentToastMode === 'done'
        ? ''
        : (isDownloadPaused ? 'Resume download' : 'Pause download');
      dlIconBtn.setAttribute('aria-label', isDownloadPaused ? 'Resume download' : 'Pause download');
    }

    async function waitIfPaused() {
      while (isDownloadPaused && !isDownloadCancelled && !activeDownloadAbortCtrl?.signal?.aborted) {
        await new Promise(resolve => pauseWaiters.push(resolve));
      }
    }

    dlIconBtn.addEventListener('mouseenter', () => {
      isToastIconHovered = true;
      dlToast.classList.add('is-icon-hovered');
      syncDownloadToastIcon();
    });
    dlIconBtn.addEventListener('mouseleave', () => {
      isToastIconHovered = false;
      dlToast.classList.remove('is-icon-hovered');
      syncDownloadToastIcon();
    });
    dlIconBtn.addEventListener('click', event => {
      event.stopPropagation();
      if (!store.isDownloading || currentToastMode === 'done') return;
      isDownloadPaused = !isDownloadPaused;
      dlToast.classList.toggle('is-paused', isDownloadPaused);
      if (!isDownloadPaused) {
        pauseWaiters.splice(0).forEach(resolve => resolve());
      }
      syncDownloadToastIcon();
    });

    function updateDownloadToast({ mode = 'fetching', headerText = '', fileText = '', sizeText = '', totalPct = 0, coursePct = null, zipPct = 0 }) {
      currentToastMode = mode;
      const clampedTotal = Math.max(0, Math.min(100, Math.round(totalPct)));
      const clampedZip = Math.max(0, Math.min(100, Math.round(zipPct)));
      dlToast.classList.toggle('is-fetching', mode === 'fetching');
      dlToast.classList.toggle('is-zipping', mode === 'zipping');
      dlToast.classList.toggle('is-done', mode === 'done');
      dlEdgeBar.classList.toggle('is-zipping', mode === 'zipping');
      syncDownloadToastIcon();

      dlHeader.textContent = headerText;
      dlFile.textContent = fileText;
      if (mode === 'done') {
        dlCoursePct.textContent = '';
        dlTotalPct.textContent = sizeText || '';
        if (isToastMinimized) {
          dlEdgeBar.classList.remove('is-visible');
          dlEdgeBar.setAttribute('aria-hidden', 'true');
        }
      } else if (mode === 'zipping') {
        dlCoursePct.textContent = '';
        dlTotalPct.textContent = `${clampedZip}%`;
        dlZipFill.style.width = `${clampedZip}%`;
        dlEdgeZipFill.style.width = `${clampedZip}%`;
      } else {
        if (coursePct !== null && coursePct !== undefined) {
          const clampedCourse = Math.max(0, Math.min(100, Math.round(coursePct)));
          dlCoursePct.textContent = `${clampedCourse}% ·`;
        } else {
          dlCoursePct.textContent = '';
        }
        dlTotalPct.textContent = `${clampedTotal}%`;
        dlFill.style.width = `${clampedTotal}%`;
        dlEdgeFill.style.width = `${clampedTotal}%`;
      }
    }

    function showCancelConfirmToast() {
      const rect = dlToast.getBoundingClientRect();
      if (rect.height > 0) {
        dlCancelToast.style.bottom = `${Math.max(88, Math.round(window.innerHeight - rect.top + 10))}px`;
      }
      dlCancelToast.setAttribute('aria-hidden', 'false');
      dlCancelToast.classList.add('is-visible');
    }

    function hideCancelConfirmToast() {
      dlCancelToast.classList.remove('is-visible');
      dlCancelToast.setAttribute('aria-hidden', 'true');
    }

    dlHideBtn.addEventListener('click', event => {
      event.stopPropagation();
      if (!store.isDownloading || currentToastMode === 'done') return;
      isToastMinimized = true;
      hideCancelConfirmToast();
      dlToast.classList.remove('is-visible');
      dlToast.setAttribute('aria-hidden', 'true');
      dlEdgeBar.setAttribute('aria-hidden', 'false');
      dlEdgeBar.classList.add('is-visible');
    });
    function restoreDownloadToast() {
      if (!store.isDownloading || !isToastMinimized) return;
      isToastMinimized = false;
      dlEdgeBar.classList.remove('is-visible');
      dlEdgeBar.setAttribute('aria-hidden', 'true');
      dlToast.setAttribute('aria-hidden', 'false');
      dlToast.classList.add('is-visible');
    }
    dlEdgeBar.addEventListener('click', event => {
      event.stopPropagation();
      restoreDownloadToast();
    });
    dlEdgeBar.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        restoreDownloadToast();
      }
    });
    dlCloseBtn.addEventListener('click', event => {
      event.stopPropagation();
      if (!store.isDownloading) return;
      showCancelConfirmToast();
    });
    dlCancelContinueBtn.addEventListener('click', event => {
      event.stopPropagation();
      hideCancelConfirmToast();
    });
    dlCancelConfirmBtn.addEventListener('click', event => {
      event.stopPropagation();
      isDownloadCancelled = true;
      isDownloadPaused = false;
      pauseWaiters.splice(0).forEach(resolve => resolve());
      activeDownloadAbortCtrl?.abort();
      hideCancelConfirmToast();
      hideDownloadToast();
      store.isDownloading = false;
      downloadBtn.disabled = false;
      syncSelectionUI();
    });

    function showDownloadToast() {
      isToastMinimized = false;
      dlFill.style.width = '0%';
      dlZipFill.style.width = '0%';
      dlEdgeFill.style.width = '0%';
      dlEdgeZipFill.style.width = '0%';
      dlEdgeBar.classList.remove('is-visible', 'is-zipping');
      dlEdgeBar.setAttribute('aria-hidden', 'true');
      dlToast.setAttribute('aria-hidden', 'false');
      dlToast.classList.add('is-visible');
    }

    function hideDownloadToast() {
      isToastMinimized = false;
      hideCancelConfirmToast();
      dlEdgeBar.classList.remove('is-visible', 'is-zipping');
      dlEdgeBar.setAttribute('aria-hidden', 'true');
      dlToast.classList.remove('is-visible', 'is-fetching', 'is-zipping', 'is-paused', 'is-icon-hovered');
      dlToast.setAttribute('aria-hidden', 'true');
    }

    async function downloadSelectedCourses() {
      if (store.isDownloading || !store.selectedCourses.size) return;
      store.isDownloading = true;
      isDownloadCancelled = false;
      isDownloadPaused = false;
      pauseWaiters.splice(0);
      dlToast.classList.remove('is-done', 'is-paused');
      activeDownloadAbortCtrl = new AbortController();
      const dlSignal = activeDownloadAbortCtrl.signal;
      downloadBtn.disabled = true;
      updateDownloadToast({
        mode: 'fetching',
        headerText: 'Preparing download…',
        fileText: 'Ordering selected courses…',
        totalPct: 0
      });
      showDownloadToast();

      try {
        const orderedCourseIds = [...coursesRoot.querySelectorAll('.mh-course')]
          .map(card => String(card.dataset.courseId || ''))
          .filter(id => store.selectedCourses.has(id));
        const queue = orderedCourseIds.map(id => {
          const sel = store.selectedCourses.get(id);
          return {
            id,
            course: store.courses.find(c => c.id === id),
            pendingDefaultSelect: sel.pendingDefaultSelect,
            selectedFolders: new Set(sel.selectedFolders)
          };
        }).filter(item => item.course);

        const totalCourses = queue.length;
        const multiCourse = totalCourses > 1;
        const singleCourseMode = totalCourses === 1;
        const usedCourseDirs = new Set();
        const entries = [];

        for (let cIdx = 0; cIdx < totalCourses; cIdx++) {
          await waitIfPaused();
          if (isDownloadCancelled || dlSignal.aborted) break;
          const item = queue[cIdx];
          const course = item.course;
          const shortCourseName = formatToastCourseName(course.name);
          const baseTotalPct = (cIdx / totalCourses) * 100;

          updateDownloadToast({
            mode: 'fetching',
            headerText: shortCourseName,
            fileText: 'Loading course folders…',
            totalPct: baseTotalPct,
            coursePct: multiCourse ? 0 : null
          });

          const data = await ensureCourseLoaded(course);
          if (isDownloadCancelled || dlSignal.aborted) break;
          if (!data?.sections?.length) continue;

          let folderIndices;
          if (item.pendingDefaultSelect) {
            folderIndices = data.sections
              .map((sec, idx) => (!isGeneralSection(sec) ? idx : -1))
              .filter(idx => idx !== -1);
          } else {
            folderIndices = [...item.selectedFolders].filter(idx => idx >= 0 && idx < data.sections.length);
          }
          if (!folderIndices.length) continue;

          const card = store.cards.get(course.id);
          const courseDir = singleCourseMode
            ? ''
            : dedupeZipName(sanitizeZipSegment(course.name, `Course_${course.id}`), usedCourseDirs);
          const usedFolderDirs = new Set();
          const folderBatches = [];
          const noteEntries = [];
          const textEncoder = new TextEncoder();
          const ensureTxtExt = n => (/\.txt$/i.test(n) ? n : `${n}.txt`);

          for (let fIdx = 0; fIdx < folderIndices.length; fIdx++) {
            await waitIfPaused();
            if (isDownloadCancelled || dlSignal.aborted) break;
            const idx = folderIndices[fIdx];
            const section = data.sections[idx];
            const scanPct = ((fIdx + 1) / folderIndices.length) * 100;
            updateDownloadToast({
              mode: 'fetching',
              headerText: `${shortCourseName} - ${section.title}`,
              fileText: 'Scanning files…',
              totalPct: baseTotalPct,
              coursePct: scanPct
            });

            const secRef = card?._sectionRefs?.[idx];
            if (secRef?.ensureDenested) {
              await secRef.ensureDenested();
            }

            const folderDir = dedupeZipName(sanitizeZipSegment(section.title, `Folder_${idx + 1}`), usedFolderDirs);
            const usedFiles = new Set();
            const seenUrls = new Set();
            const folderTasks = [];

            if (section.note) {
              const noteFile = dedupeZipName(ensureTxtExt(sanitizeZipSegment(section.title || 'Note', 'Note')), usedFiles, true);
              noteEntries.push({
                path: courseDir ? `${courseDir}/${folderDir}/${noteFile}` : `${folderDir}/${noteFile}`,
                data: textEncoder.encode(section.note)
              });
            }

            for (const activity of section.activities) {
              if (activity.isFlattenedNote) {
                const noteText = activity.noteText || '';
                if (noteText) {
                  const noteFile = dedupeZipName(ensureTxtExt(sanitizeZipSegment(activity.name || 'Note', 'Note')), usedFiles, true);
                  noteEntries.push({
                    path: courseDir ? `${courseDir}/${folderDir}/${noteFile}` : `${folderDir}/${noteFile}`,
                    data: textEncoder.encode(noteText)
                  });
                }
                continue;
              }
              if (activity.isPageNote) {
                const pageNote = await fetchPageNote(activity.url);
                if (pageNote?.text) {
                  const noteFile = dedupeZipName(ensureTxtExt(sanitizeZipSegment(activity.name || 'Note', 'Note')), usedFiles, true);
                  noteEntries.push({
                    path: courseDir ? `${courseDir}/${folderDir}/${noteFile}` : `${folderDir}/${noteFile}`,
                    data: textEncoder.encode(pageNote.text)
                  });
                }
                continue;
              }
              if (activity.isUrlLink) continue;
              let fileUrl = activity.resolvedUrl || activity.url || '';
              if (!fileUrl || /\/mod\/url\/view\.php/i.test(fileUrl)) continue;
              const isDownloadable = activity.isResource || activity.isFile || /\/pluginfile\.php/i.test(fileUrl);
              if (!isDownloadable) continue;

              if (/\/mod\/resource\/view\.php/i.test(fileUrl) && !activity.inspected) {
                const info = await inspectResourceType(activity, dlSignal);
                activity.inspected = true;
                if (info) {
                  activity.resolvedUrl = info.resolvedUrl;
                  activity.resolvedName = info.resolvedName;
                  fileUrl = info.resolvedUrl || fileUrl;
                }
              }

              if (!fileUrl || seenUrls.has(fileUrl)) continue;
              seenUrls.add(fileUrl);

              const rawName = (activity.isResource
                ? (activity.resolvedName || filenameFromUrl(fileUrl) || activity.name)
                : (activity.name || activity.resolvedName || filenameFromUrl(fileUrl))) || 'file';
              const safeName = dedupeZipName(sanitizeZipSegment(rawName, 'file'), usedFiles, true);
              folderTasks.push({
                url: fileUrl,
                folderName: section.title,
                fileName: safeName,
                totalBytes: 0,
                zipPath: courseDir ? `${courseDir}/${folderDir}/${safeName}` : `${folderDir}/${safeName}`
              });
            }

            if (folderTasks.length) {
              folderBatches.push({ folderName: section.title, tasks: folderTasks });
            }
          }

          if (isDownloadCancelled || dlSignal.aborted) break;
          for (const ne of noteEntries) entries.push(ne);

          const courseTasks = folderBatches.flatMap(b => b.tasks);
          if (!courseTasks.length) continue;

          updateDownloadToast({
            mode: 'fetching',
            headerText: shortCourseName,
            fileText: 'Checking file sizes…',
            totalPct: baseTotalPct,
            coursePct: multiCourse ? 0 : null
          });

          await runPool(courseTasks, 6, async task => {
            if (isDownloadCancelled || dlSignal.aborted) return;
            try {
              const headRes = await fetch(task.url, { method: 'HEAD', credentials: 'same-origin', signal: dlSignal });
              const len = Number(headRes.headers.get('content-length')) || 0;
              task.totalBytes = len;
            } catch {
              task.totalBytes = 0;
            }
          });
          if (isDownloadCancelled || dlSignal.aborted) break;

          const FALLBACK_BYTES = 102400;
          let courseTotalBytes = courseTasks.reduce((sum, t) => sum + (t.totalBytes > 0 ? t.totalBytes : FALLBACK_BYTES), 0);
          let courseBytesDone = 0;
          let lastUiTick = 0;

          const pushProgress = (task, force = false) => {
            const nowTs = performance.now();
            if (!force && nowTs - lastUiTick < 50) return;
            lastUiTick = nowTs;
            const ratio = courseTotalBytes > 0 ? Math.min(1, courseBytesDone / courseTotalBytes) : 1;
            const curCoursePct = ratio * 100;
            const curTotalPct = ((cIdx + ratio) / totalCourses) * 100;
            updateDownloadToast({
              mode: 'downloading',
              headerText: `${shortCourseName} - ${task.folderName}`,
              fileText: task.fileName,
              totalPct: curTotalPct,
              coursePct: multiCourse ? curCoursePct : null
            });
          };

          for (const batch of folderBatches) {
            await waitIfPaused();
            if (isDownloadCancelled || dlSignal.aborted) break;
            await runPool(batch.tasks, 4, async task => {
            await waitIfPaused();
            if (isDownloadCancelled || dlSignal.aborted) return;
            let expected = task.totalBytes > 0 ? task.totalBytes : FALLBACK_BYTES;
            let received = 0;
            pushProgress(task, true);
            try {
              const res = await fetch(task.url, { credentials: 'same-origin', signal: dlSignal });
              if (!res.ok) return;
              const headerLen = Number(res.headers.get('content-length')) || 0;
              if (headerLen > 0 && headerLen !== expected) {
                courseTotalBytes += (headerLen - expected);
                expected = headerLen;
              }
              if (res.body?.getReader) {
                const reader = res.body.getReader();
                const chunks = [];
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  await waitIfPaused();
                  if (isDownloadCancelled || dlSignal.aborted) {
                    reader.cancel().catch(() => {});
                    return;
                  }
                  chunks.push(value);
                  received += value.byteLength;
                  courseBytesDone += value.byteLength;
                  if (received > expected) {
                    courseTotalBytes += (received - expected);
                    expected = received;
                  }
                  pushProgress(task);
                }
                const merged = new Uint8Array(received);
                let offset = 0;
                for (const c of chunks) {
                  merged.set(c, offset);
                  offset += c.byteLength;
                }
                entries.push({ path: task.zipPath, data: merged });
              } else {
                const buf = await res.arrayBuffer();
                if (isDownloadCancelled || dlSignal.aborted) return;
                const data = new Uint8Array(buf);
                received = data.byteLength;
                if (received > expected) {
                  courseTotalBytes += (received - expected);
                  expected = received;
                }
                courseBytesDone += received;
                entries.push({ path: task.zipPath, data });
              }
            } catch (err) {
              if (err?.name !== 'AbortError') {
                console.warn('[Moodle Hub] Failed to download file:', task.url, err);
              }
            } finally {
              if (!isDownloadCancelled && !dlSignal.aborted) {
                if (received < expected) {
                  courseBytesDone += (expected - received);
                }
                pushProgress(task, true);
              }
            }
          });
          }
        }

        if (isDownloadCancelled || dlSignal.aborted) return;

        if (!entries.length) {
          updateDownloadToast({
            mode: 'downloading',
            headerText: 'No downloadable files',
            fileText: 'Selected folders have no files',
            totalPct: 100
          });
          setTimeout(() => {
            if (!isDownloadCancelled) {
              hideDownloadToast();
              store.isDownloading = false;
              downloadBtn.disabled = false;
              syncSelectionUI();
            }
          }, 1400);
          return;
        }

        updateDownloadToast({
          mode: 'zipping',
          headerText: 'Zipping',
          fileText: `${entries.length} files`,
          totalPct: 100,
          zipPct: 0
        });

        const zipBlob = await buildZipBlobAsync(entries, (zipPct, entryPath) => {
          if (isDownloadCancelled || dlSignal.aborted) return;
          const shortFile = entryPath ? entryPath.split('/').pop() : `${entries.length} files`;
          updateDownloadToast({
            mode: 'zipping',
            headerText: 'Zipping',
            fileText: shortFile,
            totalPct: 100,
            zipPct
          });
        }, waitIfPaused);

        if (isDownloadCancelled || dlSignal.aborted) return;

        const finalSizeMb = `${(zipBlob.size / (1024 * 1024)).toFixed(2)} MB`;
        updateDownloadToast({
          mode: 'done',
          headerText: 'Done',
          fileText: '',
          sizeText: finalSizeMb
        });

        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const archiveName = `${yyyy}_${mm}_${dd}_Moodle_courses_export.zip`;

        const blobUrl = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = archiveName;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error('[Moodle Hub] Export failed:', err);
        }
      } finally {
        activeDownloadAbortCtrl = null;
        if (!isDownloadCancelled) {
          setTimeout(() => {
            hideDownloadToast();
            store.isDownloading = false;
            downloadBtn.disabled = false;
            syncSelectionUI();
          }, 1150);
        }
      }
    }

    downloadBtn.addEventListener('click', event => {
      event.stopPropagation();
      if (store.isDownloading) return;
      if (!store.selectionMode) {
        store.selectionMode = true;
        closeCourseMenu();
        syncSelectionUI();
      } else if (store.selectedCourses.size === 0) {
        clearAllSelections();
      } else {
        downloadSelectedCourses();
      }
    });

    function makeCourseCard(course) {
      const details = document.createElement('article');
      details.className = 'mh-course';
      details.classList.toggle('is-starred', Boolean(course.classifications?.has('favourites')));
      details.dataset.courseId = course.id;
      details._course = course;

      const header = document.createElement('div');
      header.className = 'mh-course-header';

      const holdTint = document.createElement('span');
      holdTint.className = 'mh-hold-tint';
      holdTint.setAttribute('aria-hidden', 'true');

      const holdProgress = document.createElement('span');
      holdProgress.className = 'mh-hold-progress';
      holdProgress.setAttribute('aria-hidden', 'true');

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'mh-course-toggle';
      toggle.setAttribute('aria-expanded', 'false');
      const name = document.createElement('span');
      name.className = 'mh-course-name';
      name.textContent = course.name;
      toggle.append(name);

      const actions = document.createElement('span');
      actions.className = 'mh-course-actions';

      const notifBtn = document.createElement('button');
      notifBtn.type = 'button';
      notifBtn.className = 'mh-course-notif';
      notifBtn.hidden = true;
      notifBtn.addEventListener('click', event => {
        event.stopPropagation();
        setDashboardOpen(true);
      });

      const openLink = document.createElement('a');
      openLink.href = course.url;
      openLink.title = 'Open course';
      openLink.setAttribute('aria-label', 'Open course');
      const openIcon = document.createElement('img');
      openIcon.alt = '';
      openIcon.src = ICONS.openCourse;
      openLink.append(openIcon);
      openLink.addEventListener('click', event => event.stopPropagation());

      const gradesLink = document.createElement('a');
      gradesLink.href = new URL(`/grade/report/user/index.php?id=${encodeURIComponent(course.id)}`, MOODLE_ROOT).href;
      gradesLink.title = 'Grades';
      gradesLink.setAttribute('aria-label', 'Grades');
      const gradesIcon = document.createElement('img');
      gradesIcon.alt = '';
      gradesIcon.src = ICONS.grades;
      gradesLink.append(gradesIcon);
      gradesLink.addEventListener('click', event => event.stopPropagation());

      const ctrlBtn = document.createElement('button');
      ctrlBtn.type = 'button';
      ctrlBtn.className = 'mh-course-ctrl';
      ctrlBtn.title = 'Course actions';
      ctrlBtn.setAttribute('aria-label', `Actions for course ${course.name}`);
      ctrlBtn.setAttribute('aria-haspopup', 'menu');
      ctrlBtn.setAttribute('aria-expanded', 'false');
      const ctrlIcon = document.createElement('img');
      ctrlIcon.alt = '';
      ctrlIcon.src = ICONS.courseActions;
      ctrlBtn.append(ctrlIcon);
      ctrlBtn.addEventListener('click', event => {
        event.stopPropagation();
        toggleCourseMenu(course, ctrlBtn);
      });

      actions.append(notifBtn, openLink, gradesLink, ctrlBtn);

      const selectBoxBtn = document.createElement('button');
      selectBoxBtn.type = 'button';
      selectBoxBtn.className = 'mh-course-select-box';
      selectBoxBtn.dataset.state = 'none';
      selectBoxBtn.title = 'Select course for download';
      selectBoxBtn.setAttribute('aria-label', `Select course ${course.name} for download`);
      const selectBoxIcon = document.createElement('span');
      selectBoxIcon.className = 'mh-select-icon';
      setSelectionIcon(selectBoxIcon, ICONS.selectNone);
      const selectBoxCount = document.createElement('span');
      selectBoxCount.className = 'mh-select-count';
      selectBoxBtn.append(selectBoxIcon, selectBoxCount);
      selectBoxBtn.addEventListener('click', event => {
        event.stopPropagation();
        const state = getCourseSelectionState(course.id);
        if (state === 'none') selectCourse(course);
        else deselectCourse(course.id);
      });
      details._selectBoxBtn = selectBoxBtn;
      details._onToggleFolderSelection = idx => toggleFolderSelection(course, idx);
      details._onSelectionSyncAfterLoad = () => syncSelectionUI();

      header.append(holdTint, holdProgress, toggle, actions, selectBoxBtn);

      let holdTimer = 0;
      let holdAnim = null;
      let holdCollapseAnim = null;
      let holdStartX = 0;
      let holdStartY = 0;

      const getHoldVisualScaleX = () => {
        const tf = getComputedStyle(holdProgress).transform;
        const m = tf && tf.match(/^matrix\(([^,]+),/);
        return m ? Math.max(0, Math.min(1, parseFloat(m[1]) || 0)) : 0;
      };

      const resetHoldBarImmediate = () => {
        holdProgress.getAnimations().forEach(a => a.cancel());
        holdCollapseAnim = null;
        holdProgress.style.opacity = '0';
        holdProgress.style.transform = 'scaleX(0)';
      };

      const cancelHold = () => {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = 0;
        }
        if (holdAnim) {
          const curScale = getHoldVisualScaleX();
          holdAnim.onfinish = null;
          holdAnim.cancel();
          holdAnim = null;
          if (curScale >= 0.9) {
            resetHoldBarImmediate();
            details._suppressNextClick = true;
            selectCourse(course);
            return;
          }
          if (curScale > 0.01) {
            holdProgress.style.opacity = '1';
            holdProgress.style.transform = `scaleX(${curScale})`;
            holdCollapseAnim = holdProgress.animate(
              [{ transform: `scaleX(${curScale})` }, { transform: 'scaleX(0)' }],
              { duration: 130, easing: 'cubic-bezier(0.4, 0, 1, 1)' }
            );
            holdCollapseAnim.onfinish = () => {
              holdCollapseAnim = null;
              holdProgress.style.opacity = '0';
              holdProgress.style.transform = 'scaleX(0)';
            };
            return;
          }
        }
        if (!holdCollapseAnim) resetHoldBarImmediate();
      };

      header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || prefersReducedMotion()) return;
        if (event.target.closest('a, button.mh-course-ctrl, button.mh-course-notif, button.mh-course-select-box')) return;
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
        if (holdAnim) { holdAnim.onfinish = null; holdAnim.cancel(); holdAnim = null; }
        resetHoldBarImmediate();
        holdStartX = event.clientX;
        holdStartY = event.clientY;
        holdTimer = setTimeout(() => {
          holdTimer = 0;
          details._suppressNextClick = true;
          resetHoldBarImmediate();
          holdProgress.style.opacity = '1';
          holdProgress.style.transform = 'scaleX(0.02)';
          holdAnim = holdProgress.animate(
            [{ transform: 'scaleX(0.02)' }, { transform: 'scaleX(1)' }],
            { duration: 1000, easing: 'cubic-bezier(0.4, 0, 0.95, 0.85)' }
          );
          holdAnim.onfinish = () => {
            holdAnim = null;
            resetHoldBarImmediate();
            selectCourse(course);
          };
        }, 1000);
      });

      header.addEventListener('pointermove', event => {
        if (!holdTimer && !holdAnim) return;
        if (Math.hypot(event.clientX - holdStartX, event.clientY - holdStartY) > 10) {
          cancelHold();
        }
      });
      header.addEventListener('pointerup', cancelHold);
      header.addEventListener('pointercancel', cancelHold);
      header.addEventListener('pointerleave', cancelHold);

      header.addEventListener('click', () => {
        if (details._suppressNextClick) {
          details._suppressNextClick = false;
          return;
        }
        const opening = !details.classList.contains('is-open');
        animateCourseLayout(coursesRoot, () => {
          if (opening) {
            coursesRoot.querySelectorAll('.mh-course.is-open').forEach(other => {
              if (other === details) return;
              other.classList.remove('is-open');
              other.querySelector('.mh-course-toggle')?.setAttribute('aria-expanded', 'false');
              other._resetCourseUiState?.();
              clearTimeout(other._denestTimer);
              other._abortCtrl?.abort();
              other._abortCtrl = null;
              other._activeFolderPromise = null;
              stopElapsedTimer(other);
            });
          }
          details.classList.toggle('is-open', opening);
          toggle.setAttribute('aria-expanded', String(opening));
        }, opening ? details : null);

        if (opening) {
          if (details.classList.contains('is-selected')) {
            details._closeActiveFolder?.();
          }
          details._abortCtrl?.abort();
          details._abortCtrl = new AbortController();
          if (!details._sectionsRendered && details._loadingTimerEl) {
            details._loadStartedAt ||= performance.now();
            startElapsedTimer(details._loadingTimerEl, details._loadStartedAt, details, () => retryCourseLoad(course));
          }
          ensureCourseLoaded(course, true);
          clearTimeout(details._denestTimer);
          details._denestTimer = setTimeout(() => {
            if (details.classList.contains('is-open')) details._denestFolders?.();
          }, 230);
        } else {
          details._resetCourseUiState?.();
          clearTimeout(details._denestTimer);
          details._abortCtrl?.abort();
          details._abortCtrl = null;
          details._activeFolderPromise = null;
          stopElapsedTimer(details);
        }
      });

      const image = safeImage(course.image);
      if (image) {
        header.style.setProperty('--mh-image', `url("${image.replaceAll('"', '%22')}")`);
        sampleCourseImageColor(image).then(color => {
          if (color) details.style.setProperty('--mh-subfolder-border', color);
        });
      }

      const body = document.createElement('div');
      body.className = 'mh-sections';
      const inner = document.createElement('div');
      inner.className = 'mh-sections-inner';
      const loadingMsg = document.createElement('div');
      loadingMsg.className = 'mh-plug mh-plug-block';
      const loadingWrap = document.createElement('div');
      loadingWrap.className = 'mh-course-loading-wrap';
      const loadingIcon = document.createElement('img');
      loadingIcon.src = ICONS.loading;
      loadingIcon.alt = 'Loading course folders';
      const loadingTimer = document.createElement('span');
      loadingTimer.className = 'mh-course-loading-timer';
      loadingTimer.hidden = true;
      loadingWrap.append(loadingIcon, loadingTimer);
      loadingMsg.append(loadingWrap);
      inner.append(loadingMsg);
      details._loadingTimerEl = loadingTimer;
      body.append(inner);

      details.append(header, body);
      details._notifBtn = notifBtn;
      return details;
    }

    const isStarredCourse = c => Boolean(c.classifications?.has('favourites'));

    function matchesGroup(course, group) {
      const groups = course.classifications;
      if (!groups) return group === 'all';
      if (group === 'all') return !groups.has('hidden');
      return groups.has(group);
    }

    function parseCourseTerm(name) {
      const str = String(name || '');
      const yearMatch = str.match(/\b(20\d{2})\b/) || str.match(/(?:\[|\b)(?:f|sp?|su(?:m)?)(\d{2})(?:\]|\b)/i) || str.match(/(?:\[|\b)(\d{2})(?:f|sp?|su(?:m)?)(?:\]|\b)/i);
      const year = yearMatch ? (yearMatch[1].length === 2 ? 2000 + Number(yearMatch[1]) : Number(yearMatch[1])) : 0;
      let season = 0;
      if (/\bsummer\b|\bsum?\d{2}\b|\b\d{2}su(?:m)?\b|\[su(?:m)?\d{2}\]/i.test(str)) season = 3;
      else if (/\bspring\b|\bsp\d{2}\b|\bs\d{2}\b|\b\d{2}sp?\b|\[sp?\d{2}\]/i.test(str)) season = 2;
      else if (/\bfall\b|\bf\d{2}\b|\b\d{2}f\b|\[f\d{2}\]/i.test(str)) season = 1;
      return { year, season };
    }

    function compareHiddenCourses(a, b) {
      const ta = parseCourseTerm(a.name);
      const tb = parseCourseTerm(b.name);
      if (ta.year !== tb.year) return tb.year - ta.year;
      if (ta.season !== tb.season) return tb.season - ta.season;
      if (ta.year || ta.season) return collator.compare(a.name, b.name);
      return collator.compare(b.name, a.name);
    }

    function reorderCourseCards() {
      const baseList = store.activeGroup === 'hidden'
        ? [...store.courses].sort(compareHiddenCourses)
        : store.courses;
      const orderedCards = [
        ...baseList.filter(isStarredCourse),
        ...baseList.filter(c => !isStarredCourse(c))
      ].map(c => store.cards.get(c.id)).filter(Boolean);
      orderedCards.forEach((card, index) => {
        const cardAtPosition = coursesRoot.children[index] || null;
        if (cardAtPosition !== card) coursesRoot.insertBefore(card, cardAtPosition);
      });
    }

    function applyCourseFilters() {
      reorderCourseCards();
      const q = searchInput.value.trim().toLocaleLowerCase();
      store.cards.forEach(card => {
        const nameMatch = card._course.name.toLocaleLowerCase().includes(q);
        const groupMatch = matchesGroup(card._course, store.activeGroup);
        card.hidden = !(nameMatch && groupMatch);
      });
      const current = FILTER_GROUPS.find(g => g.value === store.activeGroup) || FILTER_GROUPS[0];
      filterBtn.title = `Filter: ${current.label}`;
      filterBtn.classList.toggle('is-filtered', store.activeGroup !== 'all');
      filterMenu.querySelectorAll('.mh-filter-option').forEach(btn => {
        const selected = btn.dataset.value === store.activeGroup;
        btn.setAttribute('aria-checked', String(selected));
      });
    }

    function onCourseActionApplied(options = null) {
      return animateCourseLayout(coursesRoot, () => {
        reorderCourseCards();
        applyCourseFilters();
      }, null, options);
    }

    function isCourseNeededForSelection(course) {
      const groups = course.classifications;
      if (!groups) return true;
      if (groups.has('hidden')) return store.activeGroup === 'hidden';
      if (store.activeGroup === 'past' && groups.has('past')) return true;
      if (groups.has('inprogress') || groups.has('future')) return true;
      if (groups.has('past')) return store.dashStatus === 'past' || store.dashRange === 'all';
      return true;
    }

    const getNextUnloadedNeededCourse = () =>
      store.courses.find(course => !store.courseLoadPromises.has(course.id) && isCourseNeededForSelection(course)) || null;

    async function syncNeededPreloads() {
      if (settings.lowInternetLoad) {
        store.isFetchingCourses = false;
        if (status) if (status) status.textContent = '';
        renderTasks();
        return;
      }
      const hasMore = Boolean(getNextUnloadedNeededCourse());
      if (!hasMore && !store.isPreloadRunning) {
        store.isFetchingCourses = false;
        if (status) if (status) status.textContent = '';
        renderTasks();
        return;
      }
      store.isFetchingCourses = true;
      renderTasks();
      if (store.isPreloadRunning) return;
      store.isPreloadRunning = true;
      try {
        const waitForExpandedPriority = async () => {
          while (true) {
            const priorityCourse = store.priorityCoursePromise;
            if (priorityCourse) {
              await priorityCourse;
              if (store.priorityCoursePromise === priorityCourse) {
                store.priorityCoursePromise = null;
              }
              continue;
            }
            const openCard = coursesRoot.querySelector('.mh-course.is-open');
            const activeFolderP = openCard?._activeFolderPromise;
            if (activeFolderP) {
              await activeFolderP;
              if (openCard._activeFolderPromise === activeFolderP) {
                openCard._activeFolderPromise = null;
              }
              continue;
            }
            break;
          }
        };

        await runPool([0, 1, 2], 3, async () => {
          while (true) {
            await waitForExpandedPriority();
            const openCourse = coursesRoot.querySelector('.mh-course.is-open')?._course;
            const next = (openCourse && !store.courseLoadPromises.has(openCourse.id))
              ? openCourse
              : getNextUnloadedNeededCourse();
            if (!next) break;
            await ensureCourseLoaded(next);
          }
        });
      } finally {
        store.isPreloadRunning = false;
        if (getNextUnloadedNeededCourse()) {
          syncNeededPreloads();
        } else {
          store.isFetchingCourses = false;
          if (status) status.textContent = '';
          renderTasks();
        }
      }
    }

    function openSettingsModal() {
      closeCourseMenu();
      setFilterMenuOpen(false);
      setDashboardOpen(false);
      const overlay = document.createElement('div');
      overlay.className = 'mh-note-overlay';
      const dialog = document.createElement('div');
      dialog.className = 'mh-note-dialog mh-settings-dialog';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-label', 'Settings');
      const close = createModalCloseButton(() => dismiss());
      const heading = document.createElement('h3');
      heading.textContent = 'Settings';
      const body = document.createElement('div');
      body.className = 'mh-note-body';
      const list = document.createElement('div');
      list.className = 'mh-settings-list';

      const settingDefs = [
        {
          key: 'lowInternetLoad',
          title: 'Low Internet load',
          desc: "Don't preload courses or nested folders until you expand them.",
          icon: ICONS.wifi,
          onChange: val => {
            if (!val) {
              store.cards.forEach(card => {
                if (card.classList.contains('is-open')) card._denestFolders?.();
              });
              syncNeededPreloads();
            }
          }
        },
        {
          key: 'nestedFoldersDisplay',
          title: 'Nested folders display',
          desc: 'Group items from subfolders in a labeled frame instead of showing them flat.',
          icon: ICONS.folderConnection,
          offLabel: 'Flat',
          onLabel: 'Show',
          onChange: () => {
            store.cards.forEach(card => card._rerenderActiveFolder?.());
          }
        },
        {
          key: 'nestedFoldersCollapsed',
          title: 'Nested folders default',
          desc: 'Choose whether nested subfolders start expanded or collapsed.',
          icon: ICONS.folderEmpty,
          offLabel: 'Expanded',
          onLabel: 'Collapsed',
          onChange: () => {
            store.cards.forEach(card => {
              card._courseData?.sections?.forEach(sec => { sec._subfolderExpandedMap?.clear(); });
              card._rerenderActiveFolder?.();
            });
          }
        },
        {
          key: 'keepSingleNoteFolders',
          title: 'Single-note folders',
          desc: 'Merge folders containing only notes into General, or keep them separate.',
          icon: ICONS.folderClosed,
          offLabel: 'Merge',
          onLabel: 'Separate',
          onChange: () => {
            store.cache.clear();
            store.courseLoadPromises.clear();
            store.cards.forEach(card => {
              card._sectionsRendered = false;
              card._courseData = null;
              if (card.classList.contains('is-open')) {
                ensureCourseLoaded(card._course, true);
              }
            });
            if (!settings.lowInternetLoad) syncNeededPreloads();
          }
        },
        {
          key: 'zenMode',
          title: 'Zen mode',
          desc: 'Apply a minimal page stylesheet to hide navigation clutter and distractions.',
          icon: ICONS.zenMode,
          onChange: val => {
            syncZenStylesheet(Boolean(val));
          }
        },
        {
          key: 'reducedMotion',
          title: 'Reduced motion',
          desc: 'Disable UI animations and transitions for instant starring, folder toggling, switching, and selection.',
          icon: ICONS.profile,
          onChange: val => {
            app.classList.toggle('is-reduced-motion', Boolean(val));
          }
        },
        {
          key: 'resetStateOnClose',
          title: 'Folder & scroll state',
          desc: 'Preserve or reset scroll position and folder openness when closing folders or collapsing courses.',
          icon: ICONS.resetState,
          offLabel: 'Preserve',
          onLabel: 'Reset'
        }
      ];

      const switchGroups = [];
      settingDefs.forEach(def => {
        const row = document.createElement('div');
        row.className = 'mh-setting-row';
        const info = document.createElement('div');
        info.className = 'mh-setting-info';
        const icon = document.createElement('img');
        icon.className = 'mh-setting-icon';
        icon.src = def.icon;
        icon.alt = '';
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('div');
        text.className = 'mh-setting-text';
        const title = document.createElement('span');
        title.className = 'mh-setting-title';
        title.textContent = def.title;
        const desc = document.createElement('span');
        desc.className = 'mh-setting-desc';
        desc.textContent = def.desc;
        text.append(title, desc);
        info.append(icon, text);

        const group = document.createElement('div');
        group.className = 'mh-dash-group mh-switch-group';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', def.title);
        const thumb = document.createElement('span');
        thumb.className = 'mh-seg-thumb';
        thumb.setAttribute('aria-hidden', 'true');
        const offBtn = document.createElement('button');
        offBtn.type = 'button';
        offBtn.className = 'mh-dash-pill';
        offBtn.textContent = def.offLabel || 'OFF';
        const onBtn = document.createElement('button');
        onBtn.type = 'button';
        onBtn.className = 'mh-dash-pill';
        onBtn.textContent = def.onLabel || 'ON';

        const syncButtons = (instant = false) => {
          const isOn = Boolean(settings[def.key]);
          offBtn.classList.toggle('is-active', !isOn);
          onBtn.classList.toggle('is-active', isOn);
          offBtn.setAttribute('aria-pressed', String(!isOn));
          onBtn.setAttribute('aria-pressed', String(isOn));
          syncSegThumb(group, instant);
        };
        offBtn.addEventListener('click', () => {
          if (!settings[def.key]) return;
          settings[def.key] = false;
          saveSettings();
          syncButtons(false);
          def.onChange?.(false);
        });
        onBtn.addEventListener('click', () => {
          if (settings[def.key]) return;
          settings[def.key] = true;
          saveSettings();
          syncButtons(false);
          def.onChange?.(true);
        });

        group.append(thumb, offBtn, onBtn);
        row.append(info, group);
        list.append(row);
        switchGroups.push(() => syncButtons(true));
      });

      const dismiss = () => {
        document.removeEventListener('keydown', onKeyDown);
        overlay.remove();
      };
      const onKeyDown = event => {
        if (event.key === 'Escape') dismiss();
      };
      overlay.addEventListener('click', event => { if (event.target === overlay) dismiss(); });
      document.addEventListener('keydown', onKeyDown);

      body.append(list);
      dialog.append(close, heading, body);
      overlay.append(dialog);
      app.append(overlay);
      requestAnimationFrame(() => switchGroups.forEach(fn => fn()));
      close.focus();
    }

    settingsBtn.addEventListener('click', event => {
      event.stopPropagation();
      openSettingsModal();
    });

        // Populate courses
    const rawCourses = await getAllCourses();
    if (!rawCourses.length) {
      app.remove();
      nativeBlock.hidden = false;
      return;
    }
    store.courses = [...rawCourses].sort((a, b) => collator.compare(a.name, b.name));
    coursesRoot.replaceChildren(...[
      ...store.courses.filter(isStarredCourse),
      ...store.courses.filter(c => !isStarredCourse(c))
    ].map(c => {
      const card = makeCourseCard(c);
      store.cards.set(c.id, card);
      return card;
    }));

    // Build filter menu
    const initialGroup = courseView.dataset.grouping;
    store.activeGroup = FILTER_GROUPS.some(g => g.value === initialGroup) ? initialGroup : 'all';
    FILTER_GROUPS.forEach(group => {
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mh-filter-option';
      btn.dataset.value = group.value;
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', String(group.value === store.activeGroup));
      const labelSpan = document.createElement('span');
      labelSpan.textContent = group.label;
      btn.append(labelSpan);
      btn.addEventListener('click', () => {
        store.activeGroup = group.value;
        applyCourseFilters();
        syncNeededPreloads();
        setFilterMenuOpen(false);
        filterBtn.focus();
      });
      li.append(btn);
      filterMenu.append(li);
    });



    // Global & control event listeners
    dashOpenBtn.addEventListener('click', event => {
      event.stopPropagation();
      closeCourseMenu();
      setFilterMenuOpen(false);
      setDashboardOpen(dashboardEl.hidden);
    });
    dashCloseBtn.addEventListener('click', () => setDashboardOpen(false));
    filterBtn.addEventListener('click', event => {
      event.stopPropagation();
      closeCourseMenu();
      setDashboardOpen(false);
      setFilterMenuOpen(filterMenu.hidden);
    });
    searchInput.addEventListener('input', applyCourseFilters);

    document.addEventListener('click', event => {
      if (store.selectionMode && !event.target.closest('.mh-course, #mh-download-btn, #mh-download-toast, #mh-download-edge-bar, #mh-download-cancel-toast, .mh-note-overlay')) {
        clearAllSelections();
      }
      if (!courseMenu.hidden && !event.target.closest('.mh-course-menu, .mh-course-ctrl')) closeCourseMenu();
      if (!filterMenu.hidden && !event.target.closest('.mh-filter')) setFilterMenuOpen(false);
      if (!dashboardEl.hidden && !event.target.closest('#mh-dashboard, #mh-dash-open-btn, .mh-course-notif')) {
        setDashboardOpen(false);
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!courseMenu.hidden) {
        const btn = store.activeCourseMenuBtn;
        closeCourseMenu();
        btn?.focus();
      } else if (!filterMenu.hidden) {
        setFilterMenuOpen(false);
        filterBtn.focus();
      } else if (!dashboardEl.hidden) {
        setDashboardOpen(false);
        dashOpenBtn.focus();
      }
    });



    app.querySelectorAll('[data-dash-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        store.dashStatus = btn.dataset.dashStatus;
        app.querySelectorAll('[data-dash-status]').forEach(b => b.classList.toggle('is-active', b === btn));
        syncSegThumb(btn.closest('.mh-dash-group'), false);
        renderTasks();
        syncNeededPreloads();
      });
    });
    app.querySelectorAll('[data-dash-range]').forEach(btn => {
      btn.addEventListener('click', () => {
        store.dashRange = btn.dataset.dashRange;
        app.querySelectorAll('[data-dash-range]').forEach(b => b.classList.toggle('is-active', b === btn));
        syncSegThumb(btn.closest('.mh-dash-group'), false);
        renderTasks();
        syncNeededPreloads();
      });
    });

    applyCourseFilters();
    await syncNeededPreloads();
  }

  init().catch(error => {
    console.error('[Moodle Hub] Startup failed:', error);
    nativeBlock.hidden = false;
    const status = document.querySelector('#mh-status');
    if (status) {
      status.textContent = 'Could not initialise the course hub. The original Moodle block is still available; reload the page if needed.';
    }
  });
})();