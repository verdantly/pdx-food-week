/* ── Onboarding & Feature Announcement Modals ── */
import {
  hasSeenWhatsNew,
  markWhatsNewSeen,
  markRatingTutorialSeen
} from './state.js';
import {
  activateModalFocusTrap,
  deactivateModalFocusTrap
} from './utils.js';

export const WHATS_NEW_VERSION = '2026-12-ratings';

let pendingRatingTarget = null;

export function maybeShowWhatsNew() {
  if (typeof document === 'undefined' || !document.getElementById) return false;
  if (hasSeenWhatsNew(WHATS_NEW_VERSION)) return false;

  // Avoid stacking on top of an already-open modal or detail sheet
  const openOverlay = document.querySelector(
    '.crawl-modal-overlay.open, .filter-drawer-overlay.open, .detail-overlay.open'
  );
  if (openOverlay) return false;

  return openWhatsNewModal();
}

export function openWhatsNewModal() {
  if (typeof document === 'undefined' || !document.getElementById) return false;
  const modal = document.getElementById('whats-new-modal');
  if (!modal) return false;

  modal.classList.add('open');
  activateModalFocusTrap('whats-new-modal', closeWhatsNewModal);
  return true;
}

export function closeWhatsNewModal() {
  markWhatsNewSeen(WHATS_NEW_VERSION);
  if (typeof document !== 'undefined' && document.getElementById) {
    const modal = document.getElementById('whats-new-modal');
    if (modal) modal.classList.remove('open');
    deactivateModalFocusTrap('whats-new-modal');
  }
}

export function openRatingTutorialModal(dishId = null, weekId = null) {
  pendingRatingTarget = dishId != null ? { dishId, weekId } : null;
  if (typeof document === 'undefined' || !document.getElementById) return false;
  const modal = document.getElementById('rating-tutorial-modal');
  if (!modal) return false;

  modal.classList.add('open');
  activateModalFocusTrap('rating-tutorial-modal', () => closeRatingTutorialModal(false));
  return true;
}

export function closeRatingTutorialModal(proceedToRating = false) {
  markRatingTutorialSeen();
  const target = pendingRatingTarget;
  pendingRatingTarget = null;

  if (typeof document !== 'undefined' && document.getElementById) {
    const modal = document.getElementById('rating-tutorial-modal');
    if (modal) modal.classList.remove('open');
    deactivateModalFocusTrap('rating-tutorial-modal');
  }

  if (
    proceedToRating &&
    target &&
    target.dishId != null &&
    typeof window !== 'undefined' &&
    window.App &&
    typeof window.App.openRatingModal === 'function'
  ) {
    window.App.openRatingModal(target.dishId, target.weekId);
  }
}
