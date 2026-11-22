// Shared sheet lifecycle & drag-to-dismiss hook (Settings & Feedback).
// Phone (<960px): 1:1 pointer tracking, backdrop opacity linked to drag
// progress, rubber-band upward, velocity/distance dismiss, SPRINGS.sheet
// snap-back with release velocity. Wide (>=960px): centred card, no drag.
import { useCallback, useEffect, useRef, useState } from 'react';
import { reducedMotion } from './motion.js';
import { SPRINGS, animateSpring, makeSpring, project, rubberband, rubberbandVelocity } from './spring.js';

const WIDE_MIN_PX = 960;
const DRAG_SLOP_PX = 8;
const DISMISS_RATIO = 0.35;
const DISMISS_VELOCITY_PX_MS = 0.5;
const UPWARD_RESIST = 0.35;
const SHEET_SPRING = makeSpring(SPRINGS.sheet);
const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="radio"], [role="switch"], [contenteditable], [data-no-drag]';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function isWideSheet() {
  return typeof window !== 'undefined' && window.innerWidth >= WIDE_MIN_PX;
}

// Decide on release whether a phone bottom-sheet drag should dismiss or snap back.
// velocityY is in px/s (positive = downward).
export function shouldDismissSheet({ offsetY, velocityY = 0, height }) {
  if (!height || height <= 0 || offsetY <= 0) return false;
  const vMs = velocityY / 1000;
  if (offsetY >= height * DISMISS_RATIO && vMs > -0.3) return true;
  if (vMs > DISMISS_VELOCITY_PX_MS) return true;
  if (vMs > 0.25 && offsetY + project(velocityY, 0.99) >= height * 0.45) return true;
  return false;
}

// Read the live vertical translation of an element mid-transition without DOMMatrix (Safari 12+ safe).
function currentTranslateY(el) {
  if (!el || typeof getComputedStyle === 'undefined') return 0;
  const tr = getComputedStyle(el).transform;
  if (!tr || tr === 'none') return 0;
  const m3d = tr.match(/^matrix3d\(([^)]+)\)$/);
  if (m3d) {
    const parts = m3d[1].split(',');
    return Number(parts[13]) || 0;
  }
  const m2d = tr.match(/^matrix\(([^)]+)\)$/);
  if (m2d) {
    const parts = m2d[1].split(',');
    return Number(parts[5]) || 0;
  }
  return 0;
}

// Shared open/close transition state. Starts closed for one frame so the CSS
// transition enters cleanly, and exits over the token duration before unmount.
export function useSheetState(onClose) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef(0);
  const closedRef = useRef(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setOpen(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timerRef.current);
    };
  }, []);

  const dismissNow = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    clearTimeout(timerRef.current);
    onClose();
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (closing || closedRef.current) return;
    setClosing(true);
    const ms = reducedMotion() ? 140 : isWideSheet() ? 190 : 230;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (closedRef.current) return;
      closedRef.current = true;
      onClose();
    }, ms);
  }, [closing, onClose]);

  return { open, closing, requestClose, dismissNow };
}

// Plain pointer-event drag-to-dismiss for phone bottom sheets.
// Zero React state updates per move: writes transform and backdrop opacity directly.
export function useSheetDrag({ layerRef, sheetRef, backdropRef, bodyRef, closing, onDismiss }) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const closingRef = useRef(closing);
  closingRef.current = closing;

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return undefined;

    let drag = null;
    let spring = null;

    const clearInline = () => {
      sheet.style.transform = '';
      if (backdropRef.current) backdropRef.current.style.opacity = '';
      if (layerRef.current) {
        delete layerRef.current.dataset.dragging;
        delete layerRef.current.dataset.springing;
      }
    };

    const paint = (y, height) => {
      sheet.style.transform = `translateY(${y}px)`;
      if (backdropRef.current && height > 0) {
        backdropRef.current.style.opacity = String(1 - clamp(y / height, 0, 1));
      }
    };

    const stopSpring = () => {
      if (!spring) return null;
      const state = spring.stop();
      spring = null;
      return state;
    };

    const onPointerDown = (e) => {
      if (closingRef.current || isWideSheet()) return;
      if (!e.isPrimary || e.button !== 0 || drag) return;
      if (e.target.closest?.(INTERACTIVE_SELECTOR)) return;

      const inGrab = Boolean(e.target.closest?.('[data-sheet-grab]'));
      const body = bodyRef?.current;
      if (!inGrab && (!body || body.scrollTop > 0)) return;

      const caught = stopSpring();
      const startOffset = caught ? caught.value : currentTranslateY(sheet);
      const height = sheet.getBoundingClientRect().height || window.innerHeight * 0.6;

      drag = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        dx: 0,
        dy: 0,
        rawY: startOffset,
        y: startOffset,
        startOffset,
        height,
        inGrab,
        decided: false,
        samples: [{ y: e.clientY, t: performance.now() }],
      };
    };

    const onPointerMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dxRaw = e.clientX - drag.x0;
      const dyRaw = e.clientY - drag.y0;
      drag.dx = dxRaw;
      drag.dy = dyRaw;

      if (!drag.decided) {
        if (Math.abs(dxRaw) < DRAG_SLOP_PX && Math.abs(dyRaw) < DRAG_SLOP_PX) return;
        if (Math.abs(dxRaw) >= Math.abs(dyRaw)) {
          drag = null;
          return;
        }
        const body = bodyRef?.current;
        if (!drag.inGrab && (dyRaw <= 0 || (body && body.scrollTop > 0))) {
          drag = null;
          return;
        }
        drag.decided = true;
        drag.y0 = e.clientY;
        try {
          sheet.setPointerCapture(e.pointerId);
        } catch {
          /* Synthetic pointer events may not have an active pointer to capture. */
        }
        if (layerRef.current) {
          delete layerRef.current.dataset.springing;
          layerRef.current.dataset.dragging = '';
        }
      }

      const now = performance.now();
      drag.samples.push({ y: e.clientY, t: now });
      while (drag.samples.length > 2 && now - drag.samples[0].t > 100) drag.samples.shift();

      const rawY = drag.startOffset + (e.clientY - drag.y0);
      drag.rawY = rawY;
      const reduce = reducedMotion();
      const y = rawY >= 0 ? rawY : reduce ? 0 : rubberband(rawY, drag.height, UPWARD_RESIST);
      drag.y = y;
      paint(y, drag.height);
    };

    const onPointerUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.decided) return;
      if (sheet.hasPointerCapture?.(e.pointerId)) {
        try {
          sheet.releasePointerCapture(e.pointerId);
        } catch {
          /* Ignore if capture was already released. */
        }
      }

      const cancelled = e.type === 'pointercancel';
      const sm = d.samples;
      const now = performance.now();
      const stale = !sm.length || now - sm[sm.length - 1].t > 80;
      if (!cancelled && !stale) sm.push({ y: e.clientY, t: now });
      while (sm.length > 2 && now - sm[0].t > 100) sm.shift();
      const elapsed = sm.length > 1 ? (sm.at(-1).t - sm[0].t) / 1000 : 0;
      const v = cancelled || stale || elapsed === 0 ? 0 : (sm.at(-1).y - sm[0].y) / elapsed;
      const reduce = reducedMotion();

      if (!cancelled && shouldDismissSheet({ offsetY: d.y, velocityY: v, height: d.height })) {
        if (reduce) {
          clearInline();
          onDismissRef.current?.();
          return;
        }
        if (layerRef.current) {
          delete layerRef.current.dataset.dragging;
          layerRef.current.dataset.springing = '';
        }
        spring = animateSpring({
          from: d.y,
          to: d.height,
          velocity: Math.max(0, v),
          spring: SHEET_SPRING,
          restDelta: 1,
          restSpeed: 10,
          onUpdate: (x) => {
            if (x >= d.height - 1) {
              paint(d.height, d.height);
              stopSpring();
              onDismissRef.current?.();
              return;
            }
            paint(x, d.height);
          },
          onDone: () => {
            spring = null;
            onDismissRef.current?.();
          },
        });
        return;
      }

      // Snap back to rest.
      if (reduce) {
        clearInline();
        return;
      }
      if (layerRef.current) {
        delete layerRef.current.dataset.dragging;
        layerRef.current.dataset.springing = '';
      }
      const releaseV =
        d.rawY < 0 ? rubberbandVelocity(d.rawY, v, d.height, UPWARD_RESIST) : v;
      spring = animateSpring({
        from: d.y,
        to: 0,
        velocity: releaseV,
        spring: SHEET_SPRING,
        restDelta: 0.5,
        restSpeed: 5,
        onUpdate: (x) => paint(x, d.height),
        onDone: () => {
          spring = null;
          clearInline();
        },
      });
    };

    const onTouchMove = (e) => {
      if (!drag) return;
      if (drag.decided && e.cancelable) e.preventDefault();
    };

    sheet.addEventListener('pointerdown', onPointerDown);
    sheet.addEventListener('pointermove', onPointerMove);
    sheet.addEventListener('pointerup', onPointerUp);
    sheet.addEventListener('pointercancel', onPointerUp);
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      stopSpring();
      sheet.removeEventListener('pointerdown', onPointerDown);
      sheet.removeEventListener('pointermove', onPointerMove);
      sheet.removeEventListener('pointerup', onPointerUp);
      sheet.removeEventListener('pointercancel', onPointerUp);
      sheet.removeEventListener('touchmove', onTouchMove);
    };
  }, [layerRef, sheetRef, backdropRef, bodyRef]);
}
