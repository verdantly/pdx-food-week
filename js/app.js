/* ── PDX Food Week App (ES Module Entrypoint) ── */
import { State, loadState, saveState, checkWeekVisited, getWeekFile, migrateWeekSavedState, clearUserDataState, backupGuestUserData, restoreGuestUserData, getDishKey } from './modules/state.js';
import { esc, debounce, showToast, getWeekTiming, shuffleArray, activateModalFocusTrap, deactivateModalFocusTrap } from './modules/utils.js';
import { getRestaurants, getSaved, updateBrowseBadge, dismissNewBanner } from './modules/data.js';
import {
  openDetail, closeDetail, shareDish, toggleSave, setRating, setNote, handleNoteInput,
  openPhotoZoom, closePhotoZoom, showMetricDetails, closeMetricModal, getActiveFriends, getCurrentContextList,
  toggleSheetScheduleDropdown
} from './modules/ui.js';
import {
  toggleFilter, setSort, toggleDistanceSort, useMyLocation, applyZipCode,
  toggleSavedFilter, clearAllSavedFilters, setSavedSort, toggleSavedDistanceSort,
  applySavedZipCode, moveSavedItem, toggleSavedRankingMode, clearAllFilters, openFilterDrawer,
  applyFilterDrawer, closeFilterDrawer, renderSavedFilters, setDayFilter,
  toggleSavedBulkEdit, toggleBulkEditItem, selectAllBulkEdit, deselectAllBulkEdit,
  confirmBulkRemove, closeBulkRemoveConfirm, executeBulkRemove,
  toggleDayFilter, clearAllDayFilters, toggleDayFilterDropdown, closeDayFilterDropdown,
  updateMobileFabBadge
} from './modules/filters.js';
import { renderMap, refreshMapLayout, handleCrawlPinClick } from './modules/map.js';
import { buildSwipeQueue, renderSwipe, swipe, undoSwipe, skipSwipe, resetSwipe, swipeOpenDetail, attachSwipeGestures } from './modules/swipe.js';
import {
  exportSavedToClipboard, exportSavedKML, renderFriends, generateShareLink,
  copyTextFromElement, shareNative, addFriend, renameFriend, removeFriend,
  viewFriendList, exitFriendView, mergeFriendList
} from './modules/friends.js';
import {
  toggleCrawlMode, clearCrawl, updateCrawlFab, syncCrawlButtons, generateCrawlItinerary,
  renderItinerarySheet, openCrawlMapsUrl, closeCrawlModal,
  toggleSavedCrawlMode, handleCrawlCardClick, handleMapPlanCrawlClick,
  openCrawlOptionsModal, closeCrawlOptionsModal, startMapPinCrawlMode,
  openSavedCrawlPicker, closeSavedPickerModal, toggleSavedPickerItem,
  selectAllSavedForCrawl, clearAllSavedFromCrawl, submitSavedPickerForCrawl,
  openCrawlItineraryModal, closeCrawlItineraryModal, moveCrawlItem,
  removeCrawlItem, optimizeCurrentCrawl, viewCrawlOnMap
} from './modules/crawl.js';
import { renderBrowse, renderSaved, renderFilters, renderHeader, applyWeekTheme, renderAll, renderWeekSwitchers, renderDayFilters } from './modules/render.js';
import { exportTopPicksCard } from './modules/picks_exporter.js';
import {
  initInstallPrompt, triggerInstall, openInstallModal, closeInstallModal,
  dismissInstallBanner, updateInstallUI
} from './modules/install.js';
import {
  initAuth, openAccountModal, closeAccountModal, signInWithGoogle,
  sendMagicLink, signInWithPassword, registerWithPassword, sendPasswordReset,
  handleSignOut, updateAuthUI, showAuthSubView,
  handleMagicLinkSubmit, handlePasswordLoginSubmit, handlePasswordSignupSubmit,
  handlePasswordResetSubmit, togglePasswordVisibility,
  openDeleteAccountConfirm, closeDeleteAccountConfirm, executeDeleteAccount,
  openResetGuestDataConfirm, closeResetGuestDataConfirm, executeResetGuestData
} from './modules/auth.js';
import { pushLocalToCloud, queueCloudSync, subscribeToWeekRatings, syncPublicWeekRatings } from './modules/sync.js';
import {
  openRatingModal, closeRatingModal, selectRatingTier,
  handleComparisonChoice, handleComparisonTie, startRerateFlow,
  removeDishRating
} from './modules/ratings.js';
import { refreshDetailRatingUI } from './modules/ui.js';

// Firebase init reference
if (window.firebase) {
  try {
    const firebaseConfig = {
      apiKey: "AIzaSyBRqAcWvXkQHF52VRP23agkfIufWrOf0rA",
      authDomain: "pdx-food-week.firebaseapp.com",
      projectId: "pdx-food-week",
      storageBucket: "pdx-food-week.firebasestorage.app",
      messagingSenderId: "641950496269",
      appId: "1:641950496269:web:1e6b06112b9bd1f4d08744",
      measurementId: "G-YY5J6DF5TW"
    };
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    window.db = firebase.firestore();
    window.db.enablePersistence({ synchronizeTabs: true }).catch(err => {
      if (err.code === 'failed-precondition') {
        console.warn('Firestore multi-tab offline persistence not enabled: multiple tabs open');
      } else if (err.code === 'unimplemented') {
        console.warn('Firestore offline persistence unsupported in this browser');
      }
    });
    if (firebase.analytics) {
      window.analytics = firebase.analytics();
    }
  } catch (e) {
    console.error("Firebase initialization failed:", e);
  }
}

function hideCompactDropdowns() {
  const compactSearchDropdown = document.getElementById('compact-search-dropdown');
  if (compactSearchDropdown) compactSearchDropdown.style.display = 'none';
}

function switchTab(name, fromPopState = false) {
  if (State.filterDrawerOpen) {
    closeFilterDrawer();
  }
  hideCompactDropdowns();
  State.activeTab = name;
  document.querySelectorAll('.nav-tab, .bottom-nav-item').forEach(el => {
    const isActive = el.dataset.tab === name;
    el.classList.toggle('active', isActive);
    if (el.classList.contains('nav-tab')) {
      el.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
  });
  document.querySelectorAll('.view').forEach(el => {
    el.classList.toggle('active', el.id === `view-${name}`);
  });
  if (name !== 'saved') {
    if (State.bulkEditActive) {
      State.bulkEditActive = false;
      if (State.bulkEditSelection) State.bulkEditSelection.clear();
      document.body.classList.remove('bulk-edit-active');
    }
    if (State.rankingModeActive) {
      State.rankingModeActive = false;
    }
  }
  if (name === 'swipe' || name === 'share' || name === 'landing') {
    closeDetail(true);
  } else if (name !== 'map') {
    const sheetContent = document.getElementById('detail-sheet-content');
    if (sheetContent && sheetContent.innerHTML.includes('Your Food Crawl')) {
      closeDetail(true);
    }
  }
  if (name === 'map') {
    renderMap();
    requestAnimationFrame(refreshMapLayout);
  }
  if (name === 'swipe') {
    if (!State.swipeQueue) buildSwipeQueue();
    renderSwipe();
  }

  document.body.classList.toggle('is-landing', name === 'landing');

  const appContainer = document.getElementById('app');
  const fabButton = document.getElementById('mobile-filter-fab');
  if (appContainer) appContainer.classList.remove('compact-header');
  if (fabButton) {
    if (name === 'browse' || (name === 'saved' && State.saved.size > 0)) {
      fabButton.classList.add('show-fab');
      fabButton.classList.remove('hide-fab-scroll');
    } else {
      fabButton.classList.remove('show-fab');
    }
  }

  const crawlFab = document.getElementById('crawl-fab');
  if (crawlFab) {
    crawlFab.style.display = ((name === 'map' || name === 'saved') && State.crawlModeActive) ? 'block' : 'none';
  }

  const backToTopBtn = document.getElementById('back-to-top-btn');
  if (backToTopBtn) {
    backToTopBtn.classList.remove('show-btn');
  }

  if (window.App && window.App.updateMobileFabBadge) window.App.updateMobileFabBadge();
  State.lastScrollTop = 0;

  if (!fromPopState) {
    const url = new URL(window.location);
    if (name === 'browse') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', name);
    }

    const newState = { ...history.state, tab: name };
    delete newState.dishOpenedHere;
    if (appContainer && appContainer.classList.contains('detail-open')) {
      history.replaceState(newState, '', url);
    } else {
      history.pushState(newState, '', url);
    }
  }
}

function renderShimmer() {
  const container = document.getElementById('cards-browse');
  if (!container) return;
  container.innerHTML = `
    <div class="shimmer-card">
      <div class="shimmer-emoji"></div>
      <div class="shimmer-body">
        <div class="shimmer-line title"></div>
        <div class="shimmer-line sub"></div>
        <div class="shimmer-line desc"></div>
        <div class="shimmer-line desc2"></div>
      </div>
    </div>
    <div class="shimmer-card">
      <div class="shimmer-emoji"></div>
      <div class="shimmer-body">
        <div class="shimmer-line title"></div>
        <div class="shimmer-line sub"></div>
        <div class="shimmer-line desc"></div>
        <div class="shimmer-line desc2"></div>
      </div>
    </div>
    <div class="shimmer-card">
      <div class="shimmer-emoji"></div>
      <div class="shimmer-body">
        <div class="shimmer-line title"></div>
        <div class="shimmer-line sub"></div>
        <div class="shimmer-line desc"></div>
        <div class="shimmer-line desc2"></div>
      </div>
    </div>
  `;
}

let lastMetadataCheckTime = 0;

async function refreshActiveWeekData(weekId) {
  if (!weekId || !State.loadedWeeks.has(weekId)) return false;
  const dataFile = getWeekFile(weekId);
  if (!dataFile) return false;

  try {
    const res = await fetch(`data/${dataFile}`, { cache: 'no-cache' });
    if (!res || !res.ok) return false;
    const code = await res.text();

    // Evaluate the week data file in an isolated sandbox to extract its dishes without mutating globals prematurely
    const sandbox = { FOOD_WEEKS: [], RESTAURANTS: [] };
    const fn = new Function('window', code);
    fn.call(sandbox, sandbox);

    const freshItems = (sandbox.RESTAURANTS || []).filter(r => r && r.weekId === weekId);
    if (freshItems.length === 0) return false;

    const currentItems = (window.RESTAURANTS || []).filter(r => r && r.weekId === weekId);
    const hasChanged =
      freshItems.length !== currentItems.length ||
      JSON.stringify(freshItems) !== JSON.stringify(currentItems);

    if (!hasChanged) return false;

    console.log(`[refreshActiveWeekData] Updated dish lineup detected for ${weekId} (${currentItems.length} -> ${freshItems.length}). Refreshing UI...`);
    const otherItems = (window.RESTAURANTS || []).filter(r => !r || r.weekId !== weekId);
    window.RESTAURANTS = [...otherItems, ...freshItems];

    // Also sync totalLocations on window.FOOD_WEEKS if present in sandbox
    const freshWeekMeta = (sandbox.FOOD_WEEKS || []).find(w => w && w.id === weekId);
    if (freshWeekMeta && window.FOOD_WEEKS) {
      const targetMeta = window.FOOD_WEEKS.find(w => w && w.id === weekId);
      if (targetMeta && freshWeekMeta.totalLocations) {
        targetMeta.totalLocations = freshWeekMeta.totalLocations;
      }
    }

    migrateWeekSavedState(weekId);
    if (State.currentWeekId === weekId) {
      renderHeader();
      renderFilters();
      renderSavedFilters();
      renderAll();
      updateBrowseBadge();
      if (freshItems.length > currentItems.length) {
        const diff = freshItems.length - currentItems.length;
        showToast(`${diff} new ${diff === 1 ? 'dish' : 'dishes'} added!`, 3000);
      }
    } else if (!State.currentWeekId) {
      renderLanding();
    }
    return true;
  } catch (err) {
    return false;
  }
}

async function checkMetadataUpdate(force = false) {
  const now = Date.now();
  if (!force && now - lastMetadataCheckTime < 5000) return;
  lastMetadataCheckTime = now;

  try {
    const res = await fetch('js/meta.js', { cache: 'no-cache' });
    if (res && res.ok) {
      const text = await res.text();

      // Evaluate fresh meta in a safe sandbox or context to extract window.FOOD_WEEKS and UPCOMING_FOOD_WEEKS
      const match = text.match(/window\.FOOD_WEEKS\s*=\s*(\[[\s\S]*?\]);\s*(?:window\.UPCOMING_FOOD_WEEKS\s*=\s*(\[[\s\S]*?\]);\s*)?window\.getWeekMeta/);
      if (match) {
        let freshWeeks;
        let upcomingChanged = false;
        try {
          freshWeeks = (new Function(`return ${match[1]}`))();
          if (match[2]) {
            const freshUpcoming = (new Function(`return ${match[2]}`))();
            if (Array.isArray(freshUpcoming)) {
              if (JSON.stringify(window.UPCOMING_FOOD_WEEKS || []) !== JSON.stringify(freshUpcoming)) {
                window.UPCOMING_FOOD_WEEKS = freshUpcoming;
                upcomingChanged = true;
              }
            }
          }
        } catch (e) {
          freshWeeks = null;
        }

        if (Array.isArray(freshWeeks) && freshWeeks.length > 0) {
          const currentIds = (window.FOOD_WEEKS || []).map(w => w.id).join(',');
          const freshIds = freshWeeks.map(w => w.id).join(',');
          const metaSignature = list => JSON.stringify((list || []).map(w => ({
            id: w.id,
            name: w.name,
            dates: w.dates,
            startDate: w.startDate,
            endDate: w.endDate,
            totalLocations: w.totalLocations,
            pricePills: w.pricePills,
            dataFile: w.dataFile
          })));
          const metaChanged = metaSignature(window.FOOD_WEEKS) !== metaSignature(freshWeeks);

          if (currentIds !== freshIds || metaChanged || upcomingChanged) {
            const hadNewWeek = currentIds !== freshIds;
            const mergedWeeks = [...freshWeeks];
            (window.FOOD_WEEKS || []).forEach(w => {
              if (!mergedWeeks.some(f => f.id === w.id)) {
                mergedWeeks.push(w);
              }
            });
            window.FOOD_WEEKS = mergedWeeks;
            renderWeekSwitchers();
            if (!State.currentWeekId) {
              renderLanding();
            } else {
              renderHeader();
              if (hadNewWeek) {
                showToast('New food weeks added to PDX Food Week!');
              }
            }
          }
        }
      }
    }
  } catch (err) {
    // Silently ignore network failures (e.g. offline)
  }

  // Also check if the currently viewed (or landing-featured) food week has newly added or updated dishes
  const targetWeekId = State.currentWeekId || landingCarouselState.weekId;
  if (targetWeekId && State.loadedWeeks.has(targetWeekId)) {
    await refreshActiveWeekData(targetWeekId);
  }
}

async function loadWeekData(weekId, callback) {
  const dataFile = getWeekFile(weekId);
  if (!weekId || !dataFile) {
    console.warn(`[loadWeekData] Unknown or missing dataFile for weekId: "${weekId}"`);
    showToast('Error loading data for this week');
    State.currentWeekId = null;
    applyWeekTheme(null);
    document.body.classList.add('is-landing');
    switchTab('landing', true);
    renderLanding();
    if (callback) callback();
    return;
  }

  if (State.loadedWeeks.has(weekId)) {
    migrateWeekSavedState(weekId);
    if (callback) callback();
    return;
  }

  const finalizeLoad = () => {
    State.loadedWeeks.add(weekId);
    migrateWeekSavedState(weekId);

    const uniqueWeeks = [];
    const seen = new Set();
    for (const w of (window.FOOD_WEEKS || [])) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        uniqueWeeks.push(w);
      }
    }
    window.FOOD_WEEKS = uniqueWeeks;

    if (callback) callback();
  };

  const handleError = () => {
    showToast('Error loading data for this week');
    State.currentWeekId = null;
    applyWeekTheme(null);
    document.body.classList.add('is-landing');
    switchTab('landing', true);
    renderLanding();
    if (callback) callback();
  };

  // Modern fetch with fallback to script injection
  try {
    const res = await fetch(`data/${dataFile}`, { cache: 'no-cache' });
    if (res && res.ok) {
      const code = await res.text();
      const fn = new Function(code);
      fn.call(window);
      finalizeLoad();
      return;
    }
  } catch (fetchErr) {
    // Fall back to script injection (e.g. for file:// or offline fallback)
  }

  const script = document.createElement('script');
  script.src = `data/${dataFile}`;
  script.onload = finalizeLoad;
  script.onerror = handleError;
  document.body.appendChild(script);
}

function switchWeek(weekId, fromPopState = false, targetDishId = null) {
  if (!window.FOOD_WEEKS || !window.FOOD_WEEKS.some(w => w.id === weekId)) return;

  if (State.currentWeekId) {
    State.weekFilters[State.currentWeekId] = {
      activeFilters: Array.from(State.activeFilters),
      activeSort: State.activeSort
    };
  }

  State.currentWeekId = weekId;
  checkWeekVisited(State.currentWeekId);

  const savedWeekState = State.weekFilters[weekId];
  if (savedWeekState) {
    State.activeFilters = new Set(savedWeekState.activeFilters || []);
    State.activeSort = savedWeekState.activeSort || 'restaurant';
  } else {
    State.activeFilters.clear();
    State.activeSort = 'restaurant';
  }
  // Search query and crawl selection should not persist across week switches
  State.searchQuery = '';
  State.savedSearchQuery = '';
  State.mapSearchQuery = '';
  State.crawlSelection = [];
  if (State.crawlModeActive) {
    toggleCrawlMode();
  }

  saveState();

  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.value = '';
    const searchClearBtn = document.getElementById('search-clear-btn');
    if (searchClearBtn) searchClearBtn.style.display = 'none';
  }
  const compactSearchInput = document.getElementById('compact-search-input');
  if (compactSearchInput) {
    compactSearchInput.value = '';
    const compactSearchClearBtn = document.getElementById('compact-search-clear-btn');
    if (compactSearchClearBtn) compactSearchClearBtn.style.display = 'none';
  }

  // Reset dropdown selects so they never stay stuck on the selected week
  document.querySelectorAll('.week-switcher-select').forEach(sel => {
    sel.selectedIndex = 0;
  });

  State.activeSavedFilters.clear();
  State.savedSearchQuery = '';
  const savedSearchInput = document.getElementById('saved-search-input');
  if (savedSearchInput) {
    savedSearchInput.value = '';
    const savedSearchClearBtn = document.getElementById('saved-search-clear-btn');
    if (savedSearchClearBtn) savedSearchClearBtn.style.display = 'none';
  }

  State.mapSearchQuery = '';
  const mapSearchInput = document.getElementById('map-search-input');
  if (mapSearchInput) {
    mapSearchInput.value = '';
    const mapSearchClearBtn = document.getElementById('map-search-clear-btn');
    if (mapSearchClearBtn) mapSearchClearBtn.style.display = 'none';
  }
  const mapStatsRow = document.getElementById('map-stats-row');
  if (mapStatsRow) mapStatsRow.style.display = 'none';

  const sortLabelMap = { rating: 'Highest Rated', restaurant: 'Restaurant', dish: 'Dish', distance: 'Distance', id: 'Default' };
  const activeSortLabel = sortLabelMap[State.activeSort] || 'Restaurant';
  document.querySelectorAll('#sort-row button.filter-chip, #sort-section button.filter-chip').forEach(btn => {
    if (btn.textContent.includes(activeSortLabel)) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  State.activeSavedSort = 'restaurant';
  document.querySelectorAll('#saved-sort-section button.filter-chip').forEach(btn => {
    if (btn.textContent.includes('Restaurant')) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  const zipContainer = document.getElementById('zip-code-container');
  if (zipContainer) zipContainer.style.display = 'none';
  const savedZipContainer = document.getElementById('saved-zip-code-container');
  if (savedZipContainer) savedZipContainer.style.display = 'none';

  State.swipeQueue = null;

  refreshMapLayout();

  const week = window.FOOD_WEEKS.find(w => w.id === State.currentWeekId);
  applyWeekTheme(week);
  renderWeekSwitchers();
  renderHeader();
  renderFilters();
  renderSavedFilters();

  if (!fromPopState) {
    const url = new URL(window.location);
    url.searchParams.set('week', weekId);
    url.searchParams.delete('tab');
    if (targetDishId) {
      url.searchParams.set('dish', targetDishId);
    } else {
      url.searchParams.delete('dish');
    }
    history.pushState({ ...history.state, week: weekId, tab: 'browse', detailDishId: targetDishId || undefined }, '', url);
  }
  document.body.classList.remove('is-landing');

  switchTab('browse', true);

  const loadDataAndRender = () => {
    subscribeToWeekRatings(State.currentWeekId);
    renderAll();
    updateBrowseBadge();
    showToast(`Switched to ${week.name}!`);
    if (targetDishId) {
      openDetail(targetDishId, true);
    }
  };

  if (State.loadedWeeks.has(weekId)) {
    loadWeekData(weekId, loadDataAndRender);
  } else {
    renderShimmer();
    loadWeekData(weekId, () => {
      setTimeout(loadDataAndRender, 150);
    });
  }
}

let landingCarouselState = {
  currentIndex: 0,
  timer: null,
  spots: [],
  weekId: null
};

function initLandingCarousel(spots, weekId) {
  landingCarouselState.spots = spots || [];
  landingCarouselState.weekId = weekId;
  landingCarouselState.currentIndex = 0;
  if (landingCarouselState.timer) {
    clearInterval(landingCarouselState.timer);
    landingCarouselState.timer = null;
  }
  updateLandingCarouselDOM();
  // Check prefers-reduced-motion before starting timer
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    startLandingCarouselTimer();
  }
}

function startLandingCarouselTimer() {
  if (landingCarouselState.timer) clearInterval(landingCarouselState.timer);
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion || landingCarouselState.spots.length <= 1) return;
  landingCarouselState.timer = setInterval(() => {
    moveLandingCarousel(1);
  }, 5000);
}

function stopLandingCarouselTimer() {
  if (landingCarouselState.timer) {
    clearInterval(landingCarouselState.timer);
    landingCarouselState.timer = null;
  }
}

function moveLandingCarousel(delta) {
  const count = landingCarouselState.spots.length;
  if (count <= 1) return;
  landingCarouselState.currentIndex = (landingCarouselState.currentIndex + delta + count) % count;
  updateLandingCarouselDOM();
}

function setLandingCarouselIndex(index) {
  const count = landingCarouselState.spots.length;
  if (index < 0 || index >= count) return;
  landingCarouselState.currentIndex = index;
  updateLandingCarouselDOM();
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    startLandingCarouselTimer();
  }
}

function updateLandingCarouselDOM() {
  const track = document.getElementById('landing-carousel-track');
  const dots = document.querySelectorAll('.landing-carousel-dot');
  const liveStatus = document.getElementById('landing-carousel-live-status');
  if (!track || !landingCarouselState.spots.length) return;

  const currentIdx = landingCarouselState.currentIndex;
  track.style.transform = `translateX(-${currentIdx * 100}%)`;

  dots.forEach((dot, idx) => {
    dot.classList.toggle('active', idx === currentIdx);
    dot.setAttribute('aria-current', idx === currentIdx ? 'true' : 'false');
  });

  // Update live status for screen reader announcement
  if (liveStatus && landingCarouselState.spots[currentIdx]) {
    const spot = landingCarouselState.spots[currentIdx];
    liveStatus.textContent = `Special ${currentIdx + 1} of ${landingCarouselState.spots.length}: ${spot.dish} at ${spot.restaurant}`;
  }
}

function renderLanding() {
  applyWeekTheme(null);
  const grid = document.getElementById('landing-grid');
  if (!grid || !window.FOOD_WEEKS) return;

  const now = new Date();
  let currentWeeks = [];
  let nextWeek = null;
  let minDiff = Infinity;

  window.FOOD_WEEKS.forEach(w => {
    const timing = getWeekTiming(w);
    if (timing.status === 'active') {
      currentWeeks.push(w);
    } else if (timing.status === 'upcoming') {
      const diff = timing.start - now;
      if (diff < minDiff) {
        minDiff = diff;
        nextWeek = w;
      }
    }
  });

  const activeSortedWeeks = [...window.FOOD_WEEKS].sort((a, b) => {
    const dateA = a.startDate ? new Date(a.startDate) : new Date(0);
    const dateB = b.startDate ? new Date(b.startDate) : new Date(0);
    return dateB - dateA;
  });

  // When multiple events are active simultaneously, prioritize shorter-duration events
  // (e.g. 7-day food weeks) over month-long events for the primary showcase so 1-week
  // events aren't eclipsed during their limited run.
  if (currentWeeks.length > 1) {
    currentWeeks.sort((a, b) => {
      const durA = (a.startDate && a.endDate) ? (new Date(a.endDate) - new Date(a.startDate)) : Infinity;
      const durB = (b.startDate && b.endDate) ? (new Date(b.endDate) - new Date(b.startDate)) : Infinity;
      return durA - durB;
    });
  }

  // Determine featured week: currently active, or next upcoming, or first sorted week
  let featuredWeek = currentWeeks[0] || nextWeek || activeSortedWeeks[0];
  const otherActiveWeeks = activeSortedWeeks.filter(w => w.id !== featuredWeek.id);

  // Collect upcoming food weeks (marked as upcoming/unreleased)
  const upcomingWeeks = (window.UPCOMING_FOOD_WEEKS || []).map(w => ({ ...w, isUpcomingOnly: true }));

  // Separate upcoming weeks into nearest/future order, then past active weeks
  const upcomingSorted = [...upcomingWeeks].sort((a, b) => {
    const dateA = a.startDate ? new Date(a.startDate) : new Date(9999, 0, 1);
    const dateB = b.startDate ? new Date(b.startDate) : new Date(9999, 0, 1);
    return dateA - dateB;
  });

  // Filter upcoming weeks to the next 3 upcoming events
  const next3Upcoming = upcomingSorted.slice(0, 3);

  // Prioritize any other currently active events at the very top of "More Food Weeks"
  const concurrentActiveWeeks = otherActiveWeeks.filter(w => getWeekTiming(w).status === 'active');
  const upcomingActiveWeeks = otherActiveWeeks.filter(w => {
    const s = getWeekTiming(w).status;
    return s === 'next' || s === 'upcoming';
  });
  const pastActiveWeeks = otherActiveWeeks.filter(w => {
    const s = getWeekTiming(w).status;
    return s !== 'active' && s !== 'next' && s !== 'upcoming';
  });

  // Merge full-data upcoming weeks with upcoming-only placeholders, sorted chronologically by startDate
  const allUpcoming = [...upcomingActiveWeeks, ...next3Upcoming].sort((a, b) =>
    (a.startDate || '9999-12-31').localeCompare(b.startDate || '9999-12-31')
  );

  // Combined list: any other currently active weeks first, then upcoming food weeks, then past/historical weeks
  const otherWeeks = [...concurrentActiveWeeks, ...allUpcoming, ...pastActiveWeeks];

  const featuredTiming = getWeekTiming(featuredWeek);
  const isFeaturedActive = featuredTiming.status === 'active';
  const featuredBadgeHTML = featuredTiming.badgeHTML;

  const featuredPriceText = (featuredWeek.pricePills && featuredWeek.pricePills.length > 0)
    ? esc(featuredWeek.pricePills[0])
    : (featuredWeek.priceSlice ? `${esc(featuredWeek.priceSlice)} slice` : '');

  const featuredActualCount = (window.RESTAURANTS || []).filter(r => r.weekId === featuredWeek.id).length;
  const featuredTotalLocations = featuredActualCount > 0 ? featuredActualCount : featuredWeek.totalLocations;
  const featuredCountText = featuredTotalLocations ? `${featuredTotalLocations} spots` : '';
  const featuredMetaParts = [featuredPriceText, featuredCountText].filter(Boolean).join(' • ');

  const featuredThemeColor = featuredWeek.color || 'var(--pizza)';

  // Render other weeks list items
  const otherWeeksHTML = otherWeeks.map((w, index) => {
    const timing = getWeekTiming(w);
    const badgeHTML = w.isUpcomingOnly
      ? (timing.status === 'upcoming' ? timing.badgeHTML : '<div class="landing-status-badge upcoming">Upcoming</div>')
      : timing.badgeHTML;
    const isActive = !w.isUpcomingOnly && timing.status === 'active';

    const priceText = (w.pricePills && w.pricePills.length > 0)
      ? esc(w.pricePills[0])
      : (w.priceSlice ? `${esc(w.priceSlice)} slice` : '');

    let countText = '';
    if (w.isUpcomingOnly) {
      countText = 'Lineup pending';
    } else {
      const actualCount = (window.RESTAURANTS || []).filter(r => r.weekId === w.id).length;
      const totalLocations = actualCount > 0 ? actualCount : w.totalLocations;
      countText = totalLocations ? `${totalLocations} spots` : '';
    }

    const metaParts = [priceText, countText].filter(Boolean).join(' • ');
    const metaHTML = metaParts ? `<span class="landing-card-subinfo">${metaParts}</span>` : '';
    const themeColor = w.color || 'var(--pizza)';
    const displayName = (w.name || '').replace(/\s+\d{4}\b/, '');
    const isHiddenMobile = index >= 4 ? ' landing-card-hidden-mobile' : '';
    const pageSize = 5;
    const desktopPage = Math.floor(index / pageSize);
    const isHiddenDesktop = desktopPage > 0 ? ' landing-card-hidden-desktop' : '';

    const clickHandler = w.isUpcomingOnly
      ? `event.preventDefault(); App.openUpcomingWeekModal('${w.id}');`
      : `event.preventDefault(); App.switchWeek('${w.id}');`;
    const cardHref = w.isUpcomingOnly ? `weeks/${w.id}.html` : `?week=${w.id}`;

    return `
      <a href="${cardHref}" class="landing-card ${w.isUpcomingOnly ? 'is-upcoming-food-week' : ''} ${isActive ? 'is-active-food-week' : ''}${isHiddenMobile}${isHiddenDesktop}" data-desktop-page="${desktopPage}" style="--week-brand: ${themeColor};" onclick="${clickHandler}">
        <div class="landing-emoji">${w.emoji || '🍽️'}</div>
        <div class="landing-card-main">
          <div class="landing-card-title-row">
            <h3>${esc(displayName)}</h3>
            ${badgeHTML}
          </div>
          <div class="landing-card-dates-row">
            <span class="landing-card-dates">${esc(w.dates)}</span>
          </div>
          ${metaHTML ? `<div class="landing-card-meta-row">${metaHTML}</div>` : ''}
        </div>
        <div class="landing-card-arrow" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </div>
      </a>
    `;
  }).join('');

  const totalOtherPages = Math.ceil(otherWeeks.length / 5);

  // Assemble full 3-column / 4-row landing grid
  grid.innerHTML = `
    <!-- Visually Unified Featured Week Showcase (Columns 1 & 2, Rows 1-4 on desktop) -->
    <div class="landing-featured-showcase ${isFeaturedActive ? 'is-active-food-week' : ''}" style="--week-brand: ${featuredThemeColor};" 
         onmouseenter="App.stopLandingCarouselTimer()" onmouseleave="App.startLandingCarouselTimer()"
         onfocusin="App.stopLandingCarouselTimer()" onfocusout="App.startLandingCarouselTimer()"
         role="region" aria-roledescription="carousel" aria-label="Featured ${esc(featuredWeek.name)} specials">
      <div class="featured-showcase-header">
        <a href="?week=${featuredWeek.id}" class="featured-showcase-title-link" onclick="event.preventDefault(); App.switchWeek('${featuredWeek.id}');">
          <div class="featured-card-info">
            <div class="landing-card-title-row">
              <h3 class="featured-title">${esc(featuredWeek.name)}</h3>
            </div>
            <div class="landing-card-dates-row">
              <span class="landing-card-dates">${esc(featuredWeek.dates)}</span>
            </div>
            ${featuredMetaParts ? `<div class="landing-card-meta-row"><span class="landing-card-subinfo">${featuredMetaParts}</span></div>` : ''}
          </div>
        </a>
        <div class="featured-showcase-header-right">
          ${featuredBadgeHTML}
        </div>
      </div>

      <!-- Screen reader live region for slide announcements -->
      <span class="sr-only" id="landing-carousel-live-status" aria-live="polite" aria-atomic="true"></span>

      <!-- Carousel Viewport with Large Photos and Overlay Navigation Arrows -->
      <div class="landing-carousel-viewport" id="landing-carousel-viewport">
        <button type="button" class="landing-carousel-arrow-overlay prev" onclick="event.stopPropagation(); App.moveLandingCarousel(-1)" aria-label="Previous special">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <button type="button" class="landing-carousel-arrow-overlay next" onclick="event.stopPropagation(); App.moveLandingCarousel(1)" aria-label="Next special">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
        <div class="landing-carousel-track" id="landing-carousel-track">
          <!-- Populated with random spots -->
          <div class="landing-carousel-loading">Loading specials...</div>
        </div>
      </div>
      <div class="landing-carousel-dots" id="landing-carousel-dots"></div>
    </div>

    <!-- Right Column: Other Food Weeks List (Rows 1-4, Column 3 on desktop) -->
    <div class="landing-others-column">
      <div class="landing-others-title">More Food Weeks</div>
      <div class="landing-others-list" id="landing-others-list">
        ${otherWeeksHTML}
      </div>
      ${totalOtherPages > 1 ? `
        <div class="landing-others-pagination" id="landing-others-pagination">
          <button type="button" class="landing-others-nav-btn" id="landing-others-prev" onclick="App.stepOtherWeeksPage(-1)" aria-label="Previous food weeks page" disabled>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span class="landing-others-page-num" id="landing-others-page-num">1 / ${totalOtherPages}</span>
          <button type="button" class="landing-others-nav-btn" id="landing-others-next" onclick="App.stepOtherWeeksPage(1)" aria-label="Next food weeks page">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      ` : ''}
      ${otherWeeks.length > 4 ? `
        <button type="button" class="landing-see-more-btn" id="landing-see-more-btn" onclick="App.toggleMoreWeeksMobile()" aria-expanded="false" aria-controls="landing-others-list">
          <span class="see-more-label">See all ${otherWeeks.length} food weeks</span>
          <svg class="see-more-arrow" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
        </button>
      ` : ''}
    </div>
  `;

  // Attach touch gestures for mobile carousel swipe
  attachLandingCarouselTouch();

  // Load spots for featured week if needed
  ensureFeaturedSpotsLoaded(featuredWeek.id);

  // Initialize Global Cross-Week Search
  initLandingSearch();

  // Initialize PWA Install Banner
  initPwaInstallPrompt();
}

function toggleMoreWeeksMobile() {
  const list = document.getElementById('landing-others-list');
  const btn = document.getElementById('landing-see-more-btn');
  if (!list || !btn) return;

  const isExpanded = list.classList.toggle('is-expanded');
  btn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  const label = btn.querySelector('.see-more-label');
  const totalWeeks = list.querySelectorAll('.landing-card').length;
  if (label) {
    label.textContent = isExpanded ? 'See fewer food weeks' : `See all ${totalWeeks} food weeks`;
  }
}

let otherWeeksCurrentPage = 0;

function setOtherWeeksPage(pageIdx) {
  const list = document.getElementById('landing-others-list');
  if (!list) return;

  const cards = list.querySelectorAll('.landing-card');
  const totalPages = Math.ceil(cards.length / 5);
  if (pageIdx < 0) pageIdx = 0;
  if (pageIdx >= totalPages) pageIdx = totalPages - 1;

  otherWeeksCurrentPage = pageIdx;

  cards.forEach(card => {
    const cardPage = parseInt(card.getAttribute('data-desktop-page') || '0', 10);
    if (cardPage === pageIdx) {
      card.classList.remove('landing-card-hidden-desktop');
    } else {
      card.classList.add('landing-card-hidden-desktop');
    }
  });

  const pageNumEl = document.getElementById('landing-others-page-num');
  if (pageNumEl) {
    pageNumEl.textContent = `${pageIdx + 1} / ${totalPages}`;
  }

  const prevBtn = document.getElementById('landing-others-prev');
  const nextBtn = document.getElementById('landing-others-next');
  if (prevBtn) prevBtn.disabled = pageIdx === 0;
  if (nextBtn) nextBtn.disabled = pageIdx >= totalPages - 1;
}

function stepOtherWeeksPage(delta) {
  setOtherWeeksPage(otherWeeksCurrentPage + delta);
}

// ── Global Cross-Week Search ──
let allWeeksLoadedPromise = null;

function ensureAllWeeksLoaded() {
  if (allWeeksLoadedPromise) return allWeeksLoadedPromise;

  allWeeksLoadedPromise = new Promise((resolve) => {
    const weeks = window.FOOD_WEEKS || [];
    const unloaded = weeks.filter(w => !State.loadedWeeks.has(w.id));
    if (unloaded.length === 0) return resolve();

    const CONCURRENCY = 3;
    let index = 0;
    let active = 0;
    let completed = 0;

    function next() {
      if (completed >= unloaded.length) {
        resolve();
        return;
      }
      while (active < CONCURRENCY && index < unloaded.length) {
        const w = unloaded[index++];
        active++;
        loadWeekData(w.id, () => {
          active--;
          completed++;
          next();
        });
      }
    }

    next();
  });

  return allWeeksLoadedPromise;
}

function initLandingSearch() {
  const searchInput = document.getElementById('landing-global-search');
  const clearBtn = document.getElementById('landing-search-clear');
  const resultsContainer = document.getElementById('landing-search-results');
  if (!searchInput || !resultsContainer) return;

  if (searchInput.dataset.searchInitialized === 'true') return;
  searchInput.dataset.searchInitialized = 'true';

  let activeIndex = -1;

  // Pre-load remaining datasets in background when user focuses search
  searchInput.addEventListener('focus', () => {
    ensureAllWeeksLoaded();
  });

  const performSearch = () => {
    const query = (searchInput.value || '').trim().toLowerCase();
    if (clearBtn) clearBtn.hidden = !query;
    activeIndex = -1;

    if (query.length < 2) {
      resultsContainer.hidden = true;
      resultsContainer.innerHTML = '';
      return;
    }

    ensureAllWeeksLoaded().then(() => {
      const currentQuery = (searchInput.value || '').trim().toLowerCase();
      if (currentQuery.length < 2) {
        resultsContainer.hidden = true;
        resultsContainer.innerHTML = '';
        return;
      }

      const allDishes = window.RESTAURANTS || [];
      const allWeeks = window.FOOD_WEEKS || [];
      const weekMap = new Map(allWeeks.map(w => [w.id, w]));
      const queryWords = currentQuery.split(/\s+/).filter(Boolean);

      // Match food weeks
      const matchingWeeks = allWeeks.filter(w => {
        if (!w._searchText) {
          w._searchText = `${w.name || ''} ${w.organizer || ''} ${w.dates || ''} ${w.id || ''}`.toLowerCase();
        }
        return queryWords.every(word => w._searchText.includes(word));
      });

      // Match dishes (search dish name, restaurant, neighborhood, desc, plus food week name and organizer)
      const matches = allDishes.filter(r => {
        if (!r._searchText) {
          const week = weekMap.get(r.weekId);
          const weekName = week ? (week.name || '') : '';
          const weekOrg = week ? (week.organizer || '') : '';
          r._searchText = `${r.dish || ''} ${r.restaurant || ''} ${r.neighborhood || r.address || ''} ${r.desc || r.whatsOnIt || r.whatTheySay || ''} ${weekName} ${weekOrg} ${r.weekId || ''}`.toLowerCase();
        }
        return queryWords.every(word => r._searchText.includes(word));
      });

      if (matchingWeeks.length === 0 && matches.length === 0) {
        resultsContainer.hidden = false;
        resultsContainer.innerHTML = `
          <div class="search-no-results">
            <p>No results matching "<strong>${esc(currentQuery)}</strong>"</p>
            <span style="font-size: 13px; color: var(--ink-60);">Try searching for pizza, tacos, smash burgers, dumplings, vegan, or a neighborhood.</span>
          </div>
        `;
        return;
      }

      const topMatches = matches.slice(0, 15);
      let html = '';

      if (matchingWeeks.length > 0) {
        html += `
          <div class="search-results-header">
            <span>${matchingWeeks.length} Food Week${matchingWeeks.length === 1 ? '' : 's'}</span>
          </div>
          <div class="search-results-list">
            ${matchingWeeks.map(w => `
              <a href="?week=${w.id}" class="search-result-week-row" data-search-item="true"
                 onclick="event.preventDefault(); const rc=document.getElementById('landing-search-results'); if(rc) rc.hidden=true; App.switchWeek('${w.id}');">
                <span class="search-result-week-emoji">${esc(w.emoji || '🍽️')}</span>
                <div class="search-result-info">
                  <div class="search-result-dish">${esc(w.name)}</div>
                  <div class="search-result-meta">
                    <span class="search-result-restaurant">${esc(w.organizer || 'Food Week')}</span>
                    ${w.dates ? ` &bull; <span>${esc(w.dates)}</span>` : ''}
                  </div>
                </div>
                <div class="search-result-badge" style="--badge-color: ${w.color || 'var(--pizza)'};">
                  View Week &rarr;
                </div>
              </a>
            `).join('')}
          </div>
        `;
      }

      if (topMatches.length > 0) {
        html += `
          <div class="search-results-header">
            <span>${matches.length} special${matches.length === 1 ? '' : 's'} across Portland Food Weeks</span>
          </div>
          <div class="search-results-list">
            ${topMatches.map(r => {
          const week = weekMap.get(r.weekId);
          const weekName = week ? week.name.replace(/\s+\d{4}\b/, '') : '';
          const weekColor = week ? week.color : 'var(--pizza)';
          const weekEmoji = week ? week.emoji : '🍽️';

          return `
                <a href="?week=${r.weekId}&dish=${r.id}" class="search-result-row" data-search-item="true"
                   onclick="event.preventDefault(); const rc=document.getElementById('landing-search-results'); if(rc) rc.hidden=true; App.switchWeek('${r.weekId}', false, ${r.id});">
                  <div class="search-result-media">
                    ${r.image
              ? `<img src="${esc(r.image)}" alt="" class="search-result-thumb" onerror="this.style.display='none'">`
              : `<span class="search-result-emoji">${esc(r.emoji || weekEmoji)}</span>`}
                  </div>
                  <div class="search-result-info">
                    <div class="search-result-dish">${esc(r.dish)}</div>
                    <div class="search-result-meta">
                      <span class="search-result-restaurant">${esc(r.restaurant)}</span>
                      ${r.neighborhood ? ` &bull; <span class="search-result-hood">${esc(r.neighborhood)}</span>` : ''}
                    </div>
                  </div>
                  <div class="search-result-badge" style="--badge-color: ${weekColor};">
                    ${weekEmoji} ${esc(weekName)}
                  </div>
                </a>
              `;
        }).join('')}
          </div>
        `;
      }

      resultsContainer.hidden = false;
      resultsContainer.innerHTML = html;
    });
  };

  searchInput.addEventListener('input', debounce(performSearch, 150));

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.hidden = true;
      resultsContainer.hidden = true;
      resultsContainer.innerHTML = '';
      searchInput.focus();
    });
  }

  // Keyboard navigation for dropdown results
  searchInput.addEventListener('keydown', (e) => {
    if (resultsContainer.hidden) return;
    const items = resultsContainer.querySelectorAll('[data-search-item="true"]');
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % items.length;
      updateActiveItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + items.length) % items.length;
      updateActiveItem(items);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = activeIndex >= 0 ? items[activeIndex] : items[0];
      if (target) target.click();
    }
  });

  function updateActiveItem(items) {
    items.forEach((item, idx) => {
      if (idx === activeIndex) {
        item.classList.add('is-selected');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('is-selected');
      }
    });
  }

  // Close search results on Outside Click or Escape
  document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !resultsContainer.contains(e.target)) {
      resultsContainer.hidden = true;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !resultsContainer.hidden) {
      resultsContainer.hidden = true;
    }
  });
}

// ── PWA Install & Notifications ──
export async function triggerPwaInstall(event) {
  if (event && event.preventDefault) event.preventDefault();
  return triggerInstall();
}

function initPwaInstallPrompt() {
  updateInstallUI();
}

// ── More Options Modal ──
export function openMoreModal() {
  const modal = document.getElementById('more-modal-overlay');
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  activateModalFocusTrap('more-modal-overlay', closeMoreModal);
}

export function closeMoreModal() {
  const modal = document.getElementById('more-modal-overlay');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  deactivateModalFocusTrap('more-modal-overlay');
}

export function openUpcomingWeekModal(weekId) {
  const meta = (typeof window !== 'undefined' && typeof window.getUpcomingWeekMeta === 'function')
    ? window.getUpcomingWeekMeta(weekId)
    : (window.UPCOMING_FOOD_WEEKS || []).find(w => w.id === weekId);
  if (!meta) return;

  const modal = document.getElementById('upcoming-week-modal-overlay');
  if (!modal) return;

  const emojiEl = document.getElementById('upcoming-modal-emoji');
  const titleEl = document.getElementById('upcoming-modal-title');
  const badgeDatesEl = document.getElementById('upcoming-modal-badge-dates');
  const badgePriceEl = document.getElementById('upcoming-modal-badge-price');
  const orgEl = document.getElementById('upcoming-modal-organizer');
  const descEl = document.getElementById('upcoming-modal-desc');
  const guideLink = document.getElementById('upcoming-modal-guide-link');
  const orgLink = document.getElementById('upcoming-modal-org-link');

  if (emojiEl) emojiEl.textContent = meta.emoji || '🍽️';
  if (titleEl) titleEl.textContent = meta.name || 'Upcoming Food Week';
  if (badgeDatesEl) badgeDatesEl.textContent = meta.dates || 'Dates Pending';
  if (badgePriceEl) {
    const priceText = (meta.pricePills && meta.pricePills[0]) ? meta.pricePills[0] : 'Event specials';
    badgePriceEl.textContent = priceText;
  }
  if (orgEl) orgEl.textContent = meta.organizer || 'Local Organizers';
  if (descEl) {
    descEl.textContent = meta.aboutText || meta.description || 'Participating restaurants and menus are currently being finalized. Check back soon for the complete interactive crawl map and dishes!';
  }
  if (guideLink) {
    guideLink.href = `weeks/${meta.id}.html`;
  }
  if (orgLink) {
    if (meta.url) {
      orgLink.href = meta.url;
      orgLink.style.display = 'inline-flex';
    } else {
      orgLink.style.display = 'none';
    }
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  activateModalFocusTrap('upcoming-week-modal-overlay', closeUpcomingWeekModal);
}

export function closeUpcomingWeekModal() {
  const modal = document.getElementById('upcoming-week-modal-overlay');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  deactivateModalFocusTrap('upcoming-week-modal-overlay');
}

// ── Notification Preferences Modal ──
export function openNotificationsModal() {
  const modal = document.getElementById('notifications-modal');
  if (!modal) return;
  
  const weekAlertsCheckbox = document.getElementById('notif-pref-week-alerts');
  const menuDropsCheckbox = document.getElementById('notif-pref-menu-drops');
  if (weekAlertsCheckbox) weekAlertsCheckbox.checked = !!State.notificationPrefs.weekAlerts;
  if (menuDropsCheckbox) menuDropsCheckbox.checked = !!State.notificationPrefs.menuDrops;

  updateNotifPermissionStatus();
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  activateModalFocusTrap('notifications-modal', closeNotificationsModal);
}

export function closeNotificationsModal() {
  const modal = document.getElementById('notifications-modal');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
  deactivateModalFocusTrap('notifications-modal');
}

export async function toggleNotificationPref(key, enabled) {
  State.notificationPrefs[key] = enabled;
  saveState();

  if (enabled && 'Notification' in window) {
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      updateNotifPermissionStatus();
      if (perm === 'granted') {
        showToast('Notifications enabled!');
      } else if (perm === 'denied') {
        showToast('Notifications blocked in browser settings.');
      }
    }
  }
}

function updateNotifPermissionStatus() {
  const statusEl = document.getElementById('notif-permission-status');
  if (!statusEl) return;
  if (!('Notification' in window)) {
    statusEl.textContent = 'Push notifications are not supported on this browser.';
  } else if (Notification.permission === 'denied') {
    statusEl.innerHTML = '⚠️ Notifications blocked in browser settings.<br>Enable in site permissions to receive alerts.';
  } else if (Notification.permission === 'granted') {
    statusEl.textContent = '✓ Browser permission granted.';
  } else {
    statusEl.textContent = 'Enabling alerts will request browser notification permission.';
  }
}

function attachLandingCarouselTouch() {
  const viewport = document.getElementById('landing-carousel-viewport');
  if (!viewport) return;

  let startX = 0;
  let startY = 0;
  let isSwiping = false;

  viewport.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches[0]) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    isSwiping = true;
    stopLandingCarouselTimer();
  }, { passive: true });

  viewport.addEventListener('touchend', (e) => {
    if (!isSwiping || !e.changedTouches || !e.changedTouches[0]) return;
    isSwiping = false;
    const diffX = e.changedTouches[0].clientX - startX;
    const diffY = e.changedTouches[0].clientY - startY;

    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) {
        moveLandingCarousel(1);
      } else {
        moveLandingCarousel(-1);
      }
    }
    startLandingCarouselTimer();
  }, { passive: true });
}

function ensureFeaturedSpotsLoaded(weekId) {
  const existingSpots = (window.RESTAURANTS || []).filter(r => r.weekId === weekId);
  if (existingSpots.length > 0) {
    populateLandingCarousel(existingSpots, weekId);
    return;
  }

  loadWeekData(weekId, () => {
    const loadedSpots = (window.RESTAURANTS || []).filter(r => r.weekId === weekId);
    populateLandingCarousel(loadedSpots, weekId);
  });
}

function populateLandingCarousel(spots, weekId) {
  const track = document.getElementById('landing-carousel-track');
  const dotsContainer = document.getElementById('landing-carousel-dots');
  if (!track || !dotsContainer) return;

  if (!spots || spots.length === 0) {
    track.innerHTML = `<div class="landing-carousel-empty">Specials coming soon!</div>`;
    dotsContainer.innerHTML = '';
    return;
  }

  // Pick up to 8 randomized spots using unbiased Fisher-Yates shuffle
  const shuffled = shuffleArray(spots);
  const selected = shuffled.slice(0, 8);

  track.innerHTML = selected.map((r, idx) => {
    const thumb = r.image
      ? `<div class="card-emoji card-thumb"><img src="${esc(r.image)}" alt="Photo of ${esc(r.dish)}" loading="lazy" onerror="this.parentElement.style.display='none'"></div>`
      : `<div class="card-emoji">${esc(r.emoji || '🍽️')}</div>`;

    const locationText = r.neighborhood || r.address || '';
    const descText = r.desc || r.whatsOnIt || '';
    const priceText = r.price ? (r.price.includes('·') || r.price.includes('/') ? r.price.replace(/·.*/, '').trim() : r.price) : '';

    return `
      <div class="landing-carousel-slide" role="group" aria-roledescription="slide" aria-label="${idx + 1} of ${selected.length}">
        <a href="?week=${weekId}&dish=${r.id}" class="dish-card landing-spot-card" onclick="event.preventDefault(); App.switchWeek('${weekId}', false, ${r.id});">
          <div class="landing-spot-media">
            ${thumb}
          </div>
          <div class="card-body">
            <div class="card-dish">${esc(r.dish)}${priceText ? ` <span class="dish-price-badge">${esc(priceText)}</span>` : ''}</div>
            <div class="card-restaurant">${esc(r.restaurant)}</div>
            ${locationText ? `<div class="card-neighborhood">📍 ${esc(locationText)}</div>` : ''}
            ${descText ? `<div class="card-desc">${esc(descText)}</div>` : ''}
          </div>
        </a>
      </div>
    `;
  }).join('');

  dotsContainer.innerHTML = selected.map((_, idx) => `
    <button type="button" class="landing-carousel-dot ${idx === 0 ? 'active' : ''}" onclick="App.setLandingCarouselIndex(${idx})" aria-label="Go to special ${idx + 1}"></button>
  `).join('');

  initLandingCarousel(selected, weekId);
}

export function scrollToTop() {
  const viewBrowse = document.getElementById('view-browse');
  const viewSaved = document.getElementById('view-saved');
  const viewMap = document.getElementById('view-map');
  const activeTab = State.activeTab;
  const currentView = activeTab === 'browse' ? viewBrowse : (activeTab === 'saved' ? viewSaved : (activeTab === 'map' ? viewMap : null));

  if (currentView) {
    currentView.scrollTo({ top: 0, behavior: 'smooth' });
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
  if (document.body) {
    document.body.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function setupMobileScrollListener() {
  const viewBrowse = document.getElementById('view-browse');
  const viewSaved = document.getElementById('view-saved');
  const viewMap = document.getElementById('view-map');
  if (!viewBrowse || !viewSaved) return;

  const onScroll = () => {
    const isFoodWeek = State.activeTab === 'browse' || State.activeTab === 'saved' || State.activeTab === 'map';
    const currentView = State.activeTab === 'browse' ? viewBrowse : (State.activeTab === 'saved' ? viewSaved : (State.activeTab === 'map' ? viewMap : null));
    const viewScroll = currentView ? currentView.scrollTop : 0;
    const docScroll = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    const st = Math.max(viewScroll, docScroll);
    const backToTopBtn = document.getElementById('back-to-top-btn');

    // Back-to-top button visibility (both mobile and desktop, food week views only)
    if (backToTopBtn) {
      if (isFoodWeek && !document.body.classList.contains('is-landing') && st > 250) {
        backToTopBtn.classList.add('show-btn');
      } else {
        backToTopBtn.classList.remove('show-btn');
      }
    }

    if (window.innerWidth >= 1024) {
      document.getElementById('app').classList.remove('compact-header');
      const fab = document.getElementById('mobile-filter-fab');
      if (fab) fab.classList.remove('show-fab');
      return;
    }

    if (State.activeTab !== 'browse' && State.activeTab !== 'saved') return;

    const appContainer = document.getElementById('app');
    const fabButton = document.getElementById('mobile-filter-fab');

    if (State.activeTab === 'saved' && State.saved.size === 0) {
      if (fabButton) fabButton.classList.remove('show-fab');
      return;
    }

    let scrollHeight, clientHeight;
    if (currentView && currentView.scrollHeight > currentView.clientHeight) {
      scrollHeight = currentView.scrollHeight;
      clientHeight = currentView.clientHeight;
    } else {
      scrollHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      clientHeight = window.innerHeight;
    }

    const isScrollable = scrollHeight > clientHeight + 10;
    const isNearBottom = isScrollable && st > 50 && (st + clientHeight >= scrollHeight - 40);

    if (fabButton) {
      if (isNearBottom) {
        fabButton.classList.add('hide-fab-scroll');
      } else {
        fabButton.classList.remove('hide-fab-scroll');
      }
    }

    const delta = st - State.lastScrollTop;

    if (st <= 40) {
      appContainer.classList.remove('compact-header');
    } else if (delta > 10 && st > 80) {
      appContainer.classList.add('compact-header');
    } else if (delta < -15) {
      appContainer.classList.remove('compact-header');
    }
    State.lastScrollTop = st <= 0 ? 0 : st;
  };

  viewBrowse.addEventListener('scroll', onScroll, { passive: true });
  viewSaved.addEventListener('scroll', onScroll, { passive: true });
  if (viewMap) viewMap.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('scroll', onScroll, { passive: true });
}

function setupSavedDragEvents() {
  const cards = document.querySelectorAll('#cards-saved .dish-card');
  let draggedCardId = null;
  cards.forEach(card => {
    card.addEventListener('dragstart', (e) => {
      if (State.activeSavedSort !== 'custom' && !State.rankingModeActive) return;
      draggedCardId = Number(card.getAttribute('data-id'));
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(draggedCardId));
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      cards.forEach(c => {
        c.classList.remove('drag-over-top');
        c.classList.remove('drag-over-bottom');
      });
      draggedCardId = null;
    });

    card.addEventListener('dragover', (e) => {
      if ((State.activeSavedSort !== 'custom' && !State.rankingModeActive) || draggedCardId === null) return;
      const targetId = Number(card.getAttribute('data-id'));
      if (targetId === draggedCardId) return;

      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const rect = card.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        card.classList.add('drag-over-top');
        card.classList.remove('drag-over-bottom');
      } else {
        card.classList.add('drag-over-bottom');
        card.classList.remove('drag-over-top');
      }
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('drag-over-top');
      card.classList.remove('drag-over-bottom');
    });

    card.addEventListener('drop', (e) => {
      if ((State.activeSavedSort !== 'custom' && !State.rankingModeActive) || draggedCardId === null) return;
      e.preventDefault();
      const targetId = Number(card.getAttribute('data-id'));
      card.classList.remove('drag-over-top');
      card.classList.remove('drag-over-bottom');
      if (targetId === draggedCardId) return;

      const currentSavedItems = getSaved();
      const savedKeys = currentSavedItems.map(r => getDishKey(r.id, r.weekId));
      const draggedKey = getDishKey(draggedCardId, State.currentWeekId);
      const targetKey = getDishKey(targetId, State.currentWeekId);

      const fromIdx = savedKeys.indexOf(draggedKey);
      let toIdx = savedKeys.indexOf(targetKey);
      if (fromIdx === -1 || toIdx === -1) return;

      const rect = card.getBoundingClientRect();
      const dropAfter = e.clientY >= (rect.top + rect.height / 2);

      savedKeys.splice(fromIdx, 1);
      toIdx = savedKeys.indexOf(targetKey);
      const insertIdx = dropAfter ? toIdx + 1 : toIdx;
      savedKeys.splice(insertIdx, 0, draggedKey);

      const remainingKeys = [...State.saved].filter(x => !savedKeys.includes(x));
      State.customSavedOrder = [...savedKeys, ...remainingKeys];
      saveState();
      renderSaved();
    });
  });
}

function initThemePreference() {
  const pref = localStorage.getItem('pdxfw_theme') || 'system';
  applyThemePreference(pref);

  if (window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', () => {
        const currentPref = localStorage.getItem('pdxfw_theme') || 'system';
        if (currentPref === 'system') {
          applyThemePreference('system');
        }
      });
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(() => {
        const currentPref = localStorage.getItem('pdxfw_theme') || 'system';
        if (currentPref === 'system') {
          applyThemePreference('system');
        }
      });
    }
  }
}

export function setThemePreference(pref) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('pdxfw_theme', pref);
    }
  } catch (e) { }
  applyThemePreference(pref);
  showToast(pref === 'dark' ? 'Night mode enabled 🌙' : (pref === 'light' ? 'Light mode enabled ☀️' : 'System theme matched ⚡'));
}

export function cycleThemePreference() {
  let currentPref = 'system';
  try {
    if (typeof localStorage !== 'undefined') {
      currentPref = localStorage.getItem('pdxfw_theme') || 'system';
    }
  } catch (e) { }
  const nextPref = currentPref === 'system' ? 'dark' : (currentPref === 'dark' ? 'light' : 'system');
  setThemePreference(nextPref);
}

function applyThemePreference(pref) {
  if (typeof document === 'undefined') return;

  const isSystemDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effectiveTheme = (pref === 'dark' || (pref === 'system' && isSystemDark)) ? 'dark' : 'light';

  document.documentElement.setAttribute('data-theme', effectiveTheme);
  document.documentElement.setAttribute('data-theme-mode', pref);
  if (document.body) {
    document.body.setAttribute('data-theme', effectiveTheme);
    document.body.setAttribute('data-theme-mode', pref);
  }

  const targetColor = effectiveTheme === 'dark' ? '#141414' : '#1A1208';
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    meta.setAttribute('content', targetColor);
  });

  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.themeVal === pref);
  });

  // Re-apply week theme so translucent tints adapt to the newly active light/dark mode
  if (State && State.currentWeekId && window.FOOD_WEEKS) {
    const currentWeek = window.FOOD_WEEKS.find(w => w.id === State.currentWeekId);
    applyWeekTheme(currentWeek || null);
  } else {
    applyWeekTheme(null);
  }

  // Update landing hero theme toggle button icon & accessible label
  const heroToggleBtn = document.getElementById('landing-theme-toggle-btn');
  if (heroToggleBtn) {
    const iconEl = heroToggleBtn.querySelector('.theme-toggle-icon');
    const labelEl = heroToggleBtn.querySelector('.theme-toggle-label');
    let iconSvg = '';
    let labelText = '';
    let tooltip = '';

    if (pref === 'dark') {
      iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12.3 2a10 10 0 0 0 9.7 13.7 10 10 0 1 1-13.4-13.4 9.9 9.9 0 0 0 3.7-.3z"/></svg>`;
      labelText = 'Night';
      tooltip = 'Current theme: Night (click to switch to Light)';
    } else if (pref === 'light') {
      iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
      labelText = 'Light';
      tooltip = 'Current theme: Light (click to switch to Auto)';
    } else {
      iconSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0 0 20V2z"/><path d="M12 2a10 10 0 0 1 0 20 10 10 0 0 1 0-20z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
      labelText = 'Auto';
      tooltip = 'Current theme: Auto (system matched; click to switch to Night)';
    }

    if (iconEl) iconEl.innerHTML = iconSvg;
    if (labelEl) labelEl.textContent = labelText;
    heroToggleBtn.setAttribute('title', tooltip);
    heroToggleBtn.setAttribute('aria-label', tooltip);
  }
}

function init() {
  loadState();
  initThemePreference();
  initInstallPrompt();
  initAuth();

  const urlParams = new URLSearchParams(window.location.search);
  const urlWeekId = urlParams.get('week');

  window.addEventListener('popstate', e => {
    closePhotoZoom();
    closeFilterDrawer();
    closeMetricModal();

    if (e.state && e.state.detailDishId !== undefined) {
      openDetail(e.state.detailDishId, true);
    } else if (State.selectedDish) {
      closeDetail(true);
    }

    const currentUrlParams = new URLSearchParams(window.location.search);
    const targetWeekId = currentUrlParams.get('week');

    if (!targetWeekId) {
      document.body.classList.add('is-landing');
      State.currentWeekId = null;
      renderLanding();
      switchTab('landing', true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (targetWeekId !== State.currentWeekId) {
      switchWeek(targetWeekId, true);
    } else {
      let tab = (e.state && e.state.tab) || currentUrlParams.get('tab') || 'browse';
      if (tab === 'friends') tab = 'share';
      if (State.activeTab !== tab) {
        switchTab(tab, true);
      }
    }
  });

  const detailOverlay = document.getElementById('detail-overlay');
  if (detailOverlay) {
    detailOverlay.addEventListener('click', e => {
      if (e.target === e.currentTarget) closeDetail();
    });
  }

  const detailSheet = document.getElementById('detail-sheet-content');
  if (detailSheet) {
    let sheetStartY = 0;
    let sheetCurrentY = 0;
    let sheetIsDragging = false;
    let sheetCanDrag = false;

    detailSheet.addEventListener('touchstart', e => {
      if (window.innerWidth > 768) return;
      const isHandle = e.target.closest('.sheet-handle');
      const isAtTop = detailSheet.scrollTop <= 2;
      sheetStartY = e.touches[0].clientY;
      sheetCurrentY = sheetStartY;
      sheetCanDrag = !!(isHandle || isAtTop);
      sheetIsDragging = true;
      if (sheetCanDrag) {
        detailSheet.style.transition = 'none';
      }
    }, { passive: false });

    detailSheet.addEventListener('touchmove', e => {
      if (!sheetIsDragging || !sheetCanDrag || window.innerWidth > 768) return;
      sheetCurrentY = e.touches[0].clientY;
      const deltaY = sheetCurrentY - sheetStartY;
      if (deltaY > 0) {
        if (e.cancelable) e.preventDefault();
        detailSheet.style.transform = `translateY(${deltaY}px)`;
      }
    }, { passive: false });

    detailSheet.addEventListener('touchend', e => {
      if (!sheetIsDragging || window.innerWidth > 768) return;
      sheetIsDragging = false;
      detailSheet.style.transition = '';
      const deltaY = sheetCurrentY - sheetStartY;
      if (sheetCanDrag && deltaY > 80) {
        closeDetail();
        setTimeout(() => { detailSheet.style.transform = ''; }, 300);
      } else {
        detailSheet.style.transform = '';
      }
      sheetCanDrag = false;
    });
  }

  const searchInput = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear-btn');
  if (searchInput && searchClearBtn) {
    const debouncedSearch = debounce(e => {
      State.searchQuery = e.target.value;
      renderBrowse();
      renderFilters();
    }, 150);
    searchInput.addEventListener('input', e => {
      searchClearBtn.style.display = e.target.value ? 'flex' : 'none';
      debouncedSearch(e);
    });
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      State.searchQuery = '';
      searchClearBtn.style.display = 'none';
      searchInput.focus();
      renderBrowse();
      renderFilters();
    });
  }

  const savedSearchInput = document.getElementById('saved-search-input');
  const savedSearchClearBtn = document.getElementById('saved-search-clear-btn');
  if (savedSearchInput && savedSearchClearBtn) {
    const debouncedSavedSearch = debounce(e => {
      State.savedSearchQuery = e.target.value;
      renderSaved();
    }, 150);
    savedSearchInput.addEventListener('input', e => {
      savedSearchClearBtn.style.display = e.target.value ? 'flex' : 'none';
      debouncedSavedSearch(e);
    });
    savedSearchClearBtn.addEventListener('click', () => {
      savedSearchInput.value = '';
      State.savedSearchQuery = '';
      savedSearchClearBtn.style.display = 'none';
      savedSearchInput.focus();
      renderSaved();
    });
  }

  const mapSearchInput = document.getElementById('map-search-input');
  const mapSearchClearBtn = document.getElementById('map-search-clear-btn');
  if (mapSearchInput && mapSearchClearBtn) {
    const debouncedMapSearch = debounce(e => {
      State.mapSearchQuery = e.target.value;
      renderMap();
    }, 150);
    mapSearchInput.addEventListener('input', e => {
      mapSearchClearBtn.style.display = e.target.value ? 'flex' : 'none';
      debouncedMapSearch(e);
    });
    mapSearchClearBtn.addEventListener('click', () => {
      mapSearchInput.value = '';
      State.mapSearchQuery = '';
      mapSearchClearBtn.style.display = 'none';
      mapSearchInput.focus();
      renderMap();
    });
  }

  const compactSearchBtn = document.getElementById('compact-search-btn');
  const compactSearchDropdown = document.getElementById('compact-search-dropdown');
  const compactSearchInput = document.getElementById('compact-search-input');
  const compactSearchClearBtn = document.getElementById('compact-search-clear-btn');

  if (compactSearchBtn) {
    compactSearchBtn.addEventListener('click', () => {
      const isHidden = compactSearchDropdown.style.display === 'none';
      compactSearchDropdown.style.display = isHidden ? 'block' : 'none';
      if (isHidden && compactSearchInput) {
        compactSearchInput.value = (State.activeTab === 'saved') ? State.savedSearchQuery : (State.activeTab === 'map' ? State.mapSearchQuery : State.searchQuery);
        if (compactSearchClearBtn) {
          compactSearchClearBtn.style.display = compactSearchInput.value ? 'flex' : 'none';
        }
        compactSearchInput.focus();
      }
    });
  }

  if (compactSearchInput && compactSearchClearBtn) {
    compactSearchInput.addEventListener('input', e => {
      const val = e.target.value;
      compactSearchClearBtn.style.display = val ? 'flex' : 'none';

      if (State.activeTab === 'browse') {
        State.searchQuery = val;
        const mainSearchInput = document.getElementById('search-input');
        if (mainSearchInput) mainSearchInput.value = val;
        renderBrowse();
      } else if (State.activeTab === 'saved') {
        State.savedSearchQuery = val;
        const mainSavedSearchInput = document.getElementById('saved-search-input');
        if (mainSavedSearchInput) mainSavedSearchInput.value = val;
        renderSaved();
      } else if (State.activeTab === 'map') {
        State.mapSearchQuery = val;
        const mainMapSearchInput = document.getElementById('map-search-input');
        if (mainMapSearchInput) mainMapSearchInput.value = val;
        renderMap();
      }
    });

    compactSearchClearBtn.addEventListener('click', () => {
      compactSearchInput.value = '';
      compactSearchClearBtn.style.display = 'none';
      if (State.activeTab === 'browse') {
        State.searchQuery = '';
        const mainSearchInput = document.getElementById('search-input');
        if (mainSearchInput) mainSearchInput.value = '';
        renderBrowse();
      } else if (State.activeTab === 'saved') {
        State.savedSearchQuery = '';
        const mainSavedSearchInput = document.getElementById('saved-search-input');
        if (mainSavedSearchInput) mainSavedSearchInput.value = '';
        renderSaved();
      } else if (State.activeTab === 'map') {
        State.mapSearchQuery = '';
        const mainMapSearchInput = document.getElementById('map-search-input');
        if (mainMapSearchInput) mainMapSearchInput.value = '';
        renderMap();
      }
      compactSearchInput.focus();
    });
  }

  const tabletSearchInput = document.getElementById('tablet-header-search-input');
  const tabletSearchClearBtn = document.getElementById('tablet-header-search-clear');
  if (tabletSearchInput && tabletSearchClearBtn) {
    const debouncedTabletSearch = debounce(val => {
      if (State.activeTab === 'browse') {
        State.searchQuery = val;
        const mainSearchInput = document.getElementById('search-input');
        if (mainSearchInput) mainSearchInput.value = val;
        renderBrowse();
        renderFilters();
      } else if (State.activeTab === 'saved') {
        State.savedSearchQuery = val;
        const mainSavedSearchInput = document.getElementById('saved-search-input');
        if (mainSavedSearchInput) mainSavedSearchInput.value = val;
        renderSaved();
      } else if (State.activeTab === 'map') {
        State.mapSearchQuery = val;
        const mainMapSearchInput = document.getElementById('map-search-input');
        if (mainMapSearchInput) mainMapSearchInput.value = val;
        renderMap();
      }
    }, 150);

    tabletSearchInput.addEventListener('input', e => {
      const val = e.target.value;
      tabletSearchClearBtn.style.display = val ? 'flex' : 'none';
      debouncedTabletSearch(val);
    });

    tabletSearchClearBtn.addEventListener('click', () => {
      tabletSearchInput.value = '';
      tabletSearchClearBtn.style.display = 'none';
      if (State.activeTab === 'browse') {
        State.searchQuery = '';
        const mainSearchInput = document.getElementById('search-input');
        if (mainSearchInput) mainSearchInput.value = '';
        renderBrowse();
        renderFilters();
      } else if (State.activeTab === 'saved') {
        State.savedSearchQuery = '';
        const mainSavedSearchInput = document.getElementById('saved-search-input');
        if (mainSavedSearchInput) mainSavedSearchInput.value = '';
        renderSaved();
      } else if (State.activeTab === 'map') {
        State.mapSearchQuery = '';
        const mainMapSearchInput = document.getElementById('map-search-input');
        if (mainMapSearchInput) mainMapSearchInput.value = '';
        renderMap();
      }
      tabletSearchInput.focus();
    });
  }

  document.addEventListener('click', e => {
    const isCompactClick = e.target.closest('.compact-app-bar') || e.target.closest('.compact-dropdown');
    if (!isCompactClick && compactSearchDropdown) {
      compactSearchDropdown.style.display = 'none';
    }

    const isSavedDropdownClick = e.target.closest('#saved-more-dropdown-wrap');
    if (!isSavedDropdownClick) {
      closeSavedMoreMenu();
    }

    const isDayDropdownClick = e.target.closest('#day-filter-dropdown-wrap');
    if (!isDayDropdownClick) {
      closeDayFilterDropdown();
    }
  });

  const shareListId = urlParams.get('list');
  const shareFallback = urlParams.get('fallback');
  if (shareListId || shareFallback) {
    setTimeout(async () => {
      const input = document.getElementById('friend-code-input');
      if (input) input.value = window.location.href;
      await addFriend();
      window.history.replaceState({}, document.title, window.location.pathname + '?week=' + State.currentWeekId);
      if (State.activeTab !== 'share') switchTab('share');
    }, 500);
  }

  const friendInput = document.getElementById('friend-code-input');
  if (friendInput) {
    friendInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') addFriend();
    });
  }

  const zipCodeInput = document.getElementById('zip-code-input');
  if (zipCodeInput) {
    zipCodeInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') applyZipCode();
    });
  }
  const savedZipCodeInput = document.getElementById('saved-zip-code-input');
  if (savedZipCodeInput) {
    savedZipCodeInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') applySavedZipCode();
    });
  }

  attachSwipeGestures();
  document.addEventListener('keydown', e => {
    const overlay = document.getElementById('detail-overlay');
    if (overlay && overlay.classList.contains('open')) {
      if (e.target && /INPUT|TEXTAREA/i.test(e.target.tagName)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDetail();
      } else if (e.key === 'ArrowLeft') {
        const list = getCurrentContextList();
        const idx = State.selectedDish ? list.findIndex(x => x.id === State.selectedDish.id) : -1;
        const prevId = idx > 0 ? list[idx - 1].id : null;
        if (prevId) {
          e.preventDefault();
          openDetail(prevId);
        }
      } else if (e.key === 'ArrowRight') {
        const list = getCurrentContextList();
        const idx = State.selectedDish ? list.findIndex(x => x.id === State.selectedDish.id) : -1;
        const nextId = idx !== -1 && idx < list.length - 1 ? list[idx + 1].id : null;
        if (nextId) {
          e.preventDefault();
          openDetail(nextId);
        }
      }
      return;
    }

    const moreModal = document.getElementById('more-modal-overlay');
    if (moreModal && moreModal.classList.contains('open') && e.key === 'Escape') {
      e.preventDefault();
      closeMoreModal();
      return;
    }

    if (State.activeTab !== 'swipe') return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); swipe('right'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); swipe('left'); }
  });

  function updateSearchPlaceholders() {
    const width = window.innerWidth;
    let placeholder = 'Search restaurants, dishes, neighborhoods...';
    if (width < 480) {
      placeholder = 'Search dishes, restaurants, etc...';
    } else if (width < 768) {
      placeholder = 'Search dishes, restaurants, areas...';
    }

    ['search-input', 'saved-search-input', 'map-search-input', 'compact-search-input', 'tablet-header-search-input', 'landing-global-search'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.placeholder = placeholder;
    });
  }

  window.addEventListener('resize', () => {
    if (State.activeTab === 'swipe') renderSwipe();
    if (window.innerWidth >= 1024 && State.filterDrawerOpen) {
      closeFilterDrawer();
    }
    updateSearchPlaceholders();
  });

  const mql = window.matchMedia('(min-width: 768px)');
  if (mql.addEventListener) {
    mql.addEventListener('change', updateSearchPlaceholders);
  } else if (mql.addListener) {
    mql.addListener(updateSearchPlaceholders);
  }
  updateSearchPlaceholders();

  // ── Network Connectivity Listeners ──
  window.addEventListener('offline', () => {
    showToast('📡 You are offline. Menus and saved spots remain available.', 4000, 'toast-offline');
  });

  window.addEventListener('online', () => {
    showToast('⚡ Back online. Reconnected to live data.', 3000, 'toast-online');
    if (typeof queueCloudSync === 'function') {
      queueCloudSync();
    }
  });
  setupMobileScrollListener();
  renderWeekSwitchers();

  // Background SWR check for newly published food weeks & updated dish lineups
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkMetadataUpdate();
    }
  });
  window.addEventListener('pageshow', () => {
    checkMetadataUpdate();
  });
  window.addEventListener('focus', () => {
    checkMetadataUpdate();
  });
  window.addEventListener('online', () => {
    checkMetadataUpdate(true);
  });
  checkMetadataUpdate();

  const isValidWeek = urlWeekId && window.FOOD_WEEKS && window.FOOD_WEEKS.some(w => w.id === urlWeekId);

  if (!isValidWeek) {
    State.currentWeekId = null;
    applyWeekTheme(null);
    document.body.classList.add('is-landing');
    history.replaceState({ week: null, tab: 'landing' }, '', window.location.pathname);
    switchTab('landing', true);
    renderLanding();
    return;
  }

  State.currentWeekId = urlWeekId;
  checkWeekVisited(State.currentWeekId);
  document.body.classList.remove('is-landing');

  const week = (window.FOOD_WEEKS || []).find(w => w.id === State.currentWeekId);
  applyWeekTheme(week);
  renderHeader();
  renderFilters();

  let initialTab = urlParams.get('tab');
  if (initialTab === 'friends') initialTab = 'share';
  if (initialTab && ['browse', 'swipe', 'saved', 'share', 'map'].includes(initialTab)) {
    switchTab(initialTab, true);
  } else {
    switchTab('browse', true);
  }

  subscribeToWeekRatings(State.currentWeekId);
  loadWeekData(State.currentWeekId, () => {
    renderAll();
    updateBrowseBadge();
    const initialDishId = urlParams.get('dish');
    if (initialDishId) {
      openDetail(parseInt(initialDishId, 10), true);
    }
  });
}

function toggleSavedMoreMenu(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById('saved-actions-menu');
  const btn = document.getElementById('saved-more-btn');
  if (!menu) return;
  const isOpen = menu.classList.contains('open');
  if (isOpen) {
    menu.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  } else {
    menu.classList.add('open');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
}

function closeSavedMoreMenu() {
  const menu = document.getElementById('saved-actions-menu');
  const btn = document.getElementById('saved-more-btn');
  if (menu && menu.classList.contains('open')) {
    menu.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}

// Assemble the App object for window.App
const App = {
  init,
  switchTab,
  toggleFilter,
  setSort,
  toggleSave,
  openDetail,
  closeDetail,
  shareDish,
  addFriend,
  renameFriend,
  removeFriend,
  viewFriendList,
  exitFriendView,
  mergeFriendList,
  swipe,
  undoSwipe,
  resetSwipe,
  swipeOpenDetail,
  skipSwipe,
  switchWeek,
  exportSavedToClipboard,
  exportSavedKML,
  showMetricDetails,
  closeMetricModal,
  setRating,
  setNote,
  toggleDistanceSort,
  applyZipCode,
  useMyLocation,
  generateShareLink,
  copyTextFromElement,
  shareNative,
  dismissNewBanner,
  openFilterDrawer,
  applyFilterDrawer,
  closeFilterDrawer,
  handleNoteInput,
  toggleSavedFilter,
  setSavedSort,
  toggleSavedDistanceSort,
  applySavedZipCode,
  moveSavedItem,
  toggleSavedRankingMode,
  goToLanding: (e) => {
    if (e) e.preventDefault();
    if (!State.currentWeekId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const url = new URL(window.location);
    url.searchParams.delete('week');
    url.searchParams.delete('tab');
    url.searchParams.delete('dish');
    history.pushState({}, '', url);
    State.currentWeekId = null;
    applyWeekTheme(null);
    document.body.classList.add('is-landing');
    switchTab('landing', true);
    renderLanding();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  clearAllFilters,
  clearAllSavedFilters,
  openPhotoZoom,
  closePhotoZoom,
  toggleCrawlMode,
  generateCrawlItinerary,
  closeCrawlModal,
  renderItinerarySheet,
  openCrawlMapsUrl,
  handleCrawlPinClick,
  clearCrawl,
  updateCrawlFab,
  syncCrawlButtons,
  clearUserDataState,
  backupGuestUserData,
  restoreGuestUserData,
  toggleSavedCrawlMode,
  handleCrawlCardClick,
  handleMapPlanCrawlClick,
  openCrawlOptionsModal,
  closeCrawlOptionsModal,
  startMapPinCrawlMode,
  openSavedCrawlPicker,
  closeSavedPickerModal,
  toggleSavedPickerItem,
  selectAllSavedForCrawl,
  clearAllSavedFromCrawl,
  submitSavedPickerForCrawl,
  openCrawlItineraryModal,
  closeCrawlItineraryModal,
  moveCrawlItem,
  removeCrawlItem,
  optimizeCurrentCrawl,
  viewCrawlOnMap,
  renderBrowse,
  renderSaved,
  renderFilters,
  renderDayFilters,
  setDayFilter,
  toggleDayFilter,
  clearAllDayFilters,
  toggleDayFilterDropdown,
  closeDayFilterDropdown,
  exportTopPicksCard,
  triggerPwaInstall,
  openNotificationsModal,
  closeNotificationsModal,
  toggleNotificationPref,
  renderSavedFilters,
  renderFriends,
  renderAll,
  renderWeekSwitchers,
  setupSavedDragEvents,
  getActiveFriends,
  hideCompactDropdowns,
  openMoreModal,
  closeMoreModal,
  openUpcomingWeekModal,
  closeUpcomingWeekModal,
  triggerInstall,
  openInstallModal,
  closeInstallModal,
  dismissInstallBanner,
  updateInstallUI,
  openAccountModal,
  closeAccountModal,
  signInWithGoogle,
  sendMagicLink,
  signInWithPassword,
  registerWithPassword,
  sendPasswordReset,
  handleSignOut,
  updateAuthUI,
  showAuthSubView,
  handleMagicLinkSubmit,
  handlePasswordLoginSubmit,
  handlePasswordSignupSubmit,
  handlePasswordResetSubmit,
  togglePasswordVisibility,
  pushLocalToCloud,
  queueCloudSync,
  checkMetadataUpdate,
  refreshActiveWeekData,
  moveLandingCarousel,
  setLandingCarouselIndex,
  startLandingCarouselTimer,
  stopLandingCarouselTimer,
  toggleMoreWeeksMobile,
  setOtherWeeksPage,
  stepOtherWeeksPage,
  toggleSavedMoreMenu,
  closeSavedMoreMenu,
  toggleSavedBulkEdit,
  toggleBulkEditItem,
  selectAllBulkEdit,
  deselectAllBulkEdit,
  confirmBulkRemove,
  closeBulkRemoveConfirm,
  executeBulkRemove,
  toggleSheetScheduleDropdown,
  showToast,
  updateMobileFabBadge,
  refreshMapLayout,
  openDeleteAccountConfirm,
  closeDeleteAccountConfirm,
  executeDeleteAccount,
  openResetGuestDataConfirm,
  closeResetGuestDataConfirm,
  executeResetGuestData,
  setThemePreference,
  cycleThemePreference,
  scrollToTop,
  openRatingModal,
  closeRatingModal,
  selectRatingTier,
  handleComparisonChoice,
  handleComparisonTie,
  startRerateFlow,
  removeDishRating,
  refreshDetailRatingUI,
  subscribeToWeekRatings,
  syncPublicWeekRatings
};

if (typeof window !== 'undefined') {
  window.App = App;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', App.init);
    } else {
      App.init();
    }
  }
}
