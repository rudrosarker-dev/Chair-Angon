import { useEffect, useRef } from 'react';

let activeOverlayLocks = 0;
let lockedScrollY = 0;
let lockedPathname = '';

function lockBodyScroll(): void {
  if (typeof window === 'undefined') return;
  if (activeOverlayLocks === 0) {
    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    lockedPathname = window.location.pathname;
    const scrollbarComp = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    if (scrollbarComp > 0) {
      document.body.style.paddingRight = `${scrollbarComp}px`;
    }
  }
  activeOverlayLocks += 1;
}

function unlockBodyScroll(): void {
  if (typeof window === 'undefined' || activeOverlayLocks <= 0) return;
  activeOverlayLocks -= 1;
  if (activeOverlayLocks === 0) {
    const restoreY = lockedScrollY;
    document.documentElement.style.overscrollBehavior = '';
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    const samePage = window.location.pathname === lockedPathname;
    window.scrollTo({ top: samePage ? restoreY : 0, behavior: 'instant' as ScrollBehavior });
  }
}

/**
 * Permanently locks background page scrolling (iOS Safari + Android Chrome + Desktop)
 * AND intercepts Android swipe-back / hardware back button + Escape key to close the active overlay
 * instead of leaving the page.
 */
export function useOverlayBehavior(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    lockBodyScroll();

    const instanceId = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let closedByPopState = false;

    // Push a lightweight history entry on the current URL so Android back button closes this overlay
    const prevState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    window.history.pushState({ ...prevState, __overlayId: instanceId }, '', window.location.href);

    const handlePopState = () => {
      closedByPopState = true;
      onCloseRef.current();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      unlockBodyScroll();

      // If closed via UI button/backdrop (and NOT via a route navigation that already pushed a new state),
      // pop our temporary overlay history entry cleanly.
      if (!closedByPopState && window.history.state?.__overlayId === instanceId) {
        window.history.back();
      }
    };
  }, [isOpen]);
}
