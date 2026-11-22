import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useHoldWakeLock } from './Awake.jsx';
import { reducedMotion } from './motion.js';
import { Checkers, CheckIcon, CloseIcon, Cupcake, TimerIcon } from './ornaments.jsx';
import { StepBody, setStepDone, toggleStepDone, useDoneSteps, useRecipeText } from './pages.jsx';
import { SPRINGS, animateSpring, makeSpring, rubberband } from './spring.js';
import { formatRemaining, parseDuration } from './timer.js';
import { useRecipeTimers } from './useTimer.js';
import './cook.css';

const SNAP_SPRING = makeSpring(SPRINGS.snap);
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const DUR_IN = 220; // --dur-small
const DUR_OUT = 180; // --dur-exit
const DUR_REDUCED = 140;
const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function StepContent({ recipe, r, textLang, t, stepIndex, isCurrentDone, onToggleDone, ghost = false, doneHeadingRef }) {
  const totalSteps = r.steps.length;
  if (stepIndex >= totalSteps) {
    return (
      <div className="cook-pane-inner cook-pane-inner--done">
        <Cupcake className="cook-done-cupcake" />
        <h2 ref={ghost ? undefined : doneHeadingRef} tabIndex={ghost ? undefined : -1} className="cook-done-title">
          {t.cookDoneTitle}
        </h2>
        <p className="cook-done-body">{t.cookDoneBody}</p>
      </div>
    );
  }
  const step = r.steps[stepIndex];
  return (
    <div className={`cook-pane-inner${isCurrentDone ? ' cook-pane-inner--step-done' : ''}`} lang={textLang}>
      <div className="cook-step-head">
        {ghost ? (
          <span className="cook-step-num" aria-hidden="true">
            <span>{stepIndex + 1}</span>
            {isCurrentDone && <CheckIcon className="cook-step-check" />}
          </span>
        ) : (
          <button
            type="button"
            className="cook-step-num"
            aria-pressed={isCurrentDone}
            aria-label={t.cookToggleDone(stepIndex + 1, isCurrentDone)}
            onClick={onToggleDone}
          >
            <span aria-hidden="true">{stepIndex + 1}</span>
            {isCurrentDone && <CheckIcon className="cook-step-check" />}
          </button>
        )}
      </div>
      <StepBody recipe={recipe} step={step} stepIndex={stepIndex} t={t} headingLevel={2} measure={ghost} />
    </div>
  );
}

export default function CookMode({ recipe, lang, initialStep = 0, onClose }) {
  const { r, textLang, t } = useRecipeText(recipe, lang);
  const totalSteps = r.steps.length;
  const [stepIndex, setStepIndex] = useState(() => Math.min(Math.max(0, initialStep), totalSteps));
  const [ghost, setGhost] = useState(null); // { stepIndex, dir, fromX, id }
  const doneSteps = useDoneSteps(recipe.slug);
  const recipeTimers = useRecipeTimers(recipe.slug);

  const dialogRef = useRef(null);
  const stageRef = useRef(null);
  const paneRef = useRef(null);
  const ghostRef = useRef(null);
  const doneHeadingRef = useRef(null);
  const dirRef = useRef(0);
  const swipeRef = useRef(null);
  const ghostIdRef = useRef(0);
  const mountedRef = useRef(false);
  const springRef = useRef(null);
  const stepAnimRef = useRef(null);
  const ghostAnimRef = useRef(null);
  const dragRef = useRef(null);

  // Hold a screen wake lock for as long as Cook mode is open; release on close.
  useHoldWakeLock(true);

  const isDoneScreen = stepIndex >= totalSteps;
  const isLastStep = stepIndex === totalSteps - 1;
  const currentStep = !isDoneScreen ? r.steps[stepIndex] : null;
  const nextStep = !isDoneScreen && stepIndex + 1 < totalSteps ? r.steps[stepIndex + 1] : null;
  const nextDuration = nextStep ? parseDuration(nextStep.text, nextStep.cue) : null;
  const isCurrentDone = !isDoneScreen && doneSteps.has(stepIndex);
  const otherTimers = recipeTimers.filter((item) => item.stepIndex !== stepIndex);

  const stopMotion = useCallback(() => {
    springRef.current?.stop();
    springRef.current = null;
    stepAnimRef.current?.cancel();
    stepAnimRef.current = null;
    ghostAnimRef.current?.cancel();
    ghostAnimRef.current = null;
    if (paneRef.current) {
      paneRef.current.style.transform = '';
      paneRef.current.style.opacity = '';
    }
  }, []);

  const transitionTo = useCallback(
    (target, { instant = false, markCurrentDone = false, swipe = null } = {}) => {
      setStepIndex((cur) => {
        const clamped = Math.min(Math.max(0, target), totalSteps);
        if (clamped === cur) return cur;
        if (markCurrentDone && cur < totalSteps) {
          setStepDone(recipe.slug, cur, true);
        }
        if (instant) {
          dirRef.current = 0;
          swipeRef.current = null;
          setGhost(null);
        } else {
          const dir = clamped > cur ? 1 : -1;
          dirRef.current = dir;
          swipeRef.current = swipe;
          ghostIdRef.current += 1;
          setGhost({
            stepIndex: cur,
            dir,
            fromX: swipe ? swipe.offsetX : 0,
            id: ghostIdRef.current,
          });
        }
        return clamped;
      });
    },
    [recipe.slug, totalSteps],
  );

  const goNext = useCallback(
    ({ instant = false, swipe = null } = {}) => {
      setStepIndex((cur) => {
        if (cur >= totalSteps) return cur;
        setStepDone(recipe.slug, cur, true);
        if (instant) {
          dirRef.current = 0;
          swipeRef.current = null;
          setGhost(null);
        } else {
          dirRef.current = 1;
          swipeRef.current = swipe;
          ghostIdRef.current += 1;
          setGhost({
            stepIndex: cur,
            dir: 1,
            fromX: swipe ? swipe.offsetX : 0,
            id: ghostIdRef.current,
          });
        }
        return cur + 1;
      });
    },
    [recipe.slug, totalSteps],
  );

  const goPrev = useCallback(({ instant = false, swipe = null } = {}) => {
    setStepIndex((cur) => {
      if (cur <= 0) return cur;
      if (instant) {
        dirRef.current = 0;
        swipeRef.current = null;
        setGhost(null);
      } else {
        dirRef.current = -1;
        swipeRef.current = swipe;
        ghostIdRef.current += 1;
        setGhost({
          stepIndex: cur,
          dir: -1,
          fromX: swipe ? swipe.offsetX : 0,
          id: ghostIdRef.current,
        });
      }
      return cur - 1;
    });
  }, []);

  const jumpToStep = useCallback(
    (target) => {
      transitionTo(target);
    },
    [transitionTo],
  );

  // Move focus into the dialog on open.
  useEffect(() => {
    dialogRef.current?.focus();
    return () => {
      springRef.current?.stop();
      stepAnimRef.current?.cancel();
      ghostAnimRef.current?.cancel();
    };
  }, []);

  // Animate step transitions (transform + opacity only, fully interruptible),
  // reset step scroll, and keep focus valid on the Done screen.
  useLayoutEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      if (dialogRef.current?.animate) {
        const reduce = reducedMotion();
        const anim = dialogRef.current.animate(
          reduce
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: 'translateY(8px)' },
                { opacity: 1, transform: 'translateY(0)' },
              ],
          { duration: reduce ? DUR_REDUCED : DUR_IN, easing: EASE_OUT },
        );
        return () => anim.cancel();
      }
      return undefined;
    }

    stopMotion();
    const pane = paneRef.current;
    if (pane) pane.scrollTop = 0;
    const dir = dirRef.current;
    const swipe = swipeRef.current;
    dirRef.current = 0;
    swipeRef.current = null;

    if (isDoneScreen) {
      doneHeadingRef.current?.focus();
    }

    if (!dir) return undefined;

    const reduce = reducedMotion();
    const ghostEl = ghostRef.current;
    const activeGhostId = ghostIdRef.current;

    if (reduce) {
      if (ghostEl?.animate) {
        const gAnim = ghostEl.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 120,
          easing: EASE_OUT,
          fill: 'forwards',
        });
        ghostAnimRef.current = gAnim;
        gAnim.finished
          .then(() => {
            if (ghostIdRef.current === activeGhostId) setGhost(null);
          })
          .catch(() => {});
      } else {
        setGhost(null);
      }
      if (pane?.animate) {
        const inAnim = pane.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: DUR_REDUCED,
          easing: EASE_OUT,
        });
        stepAnimRef.current = inAnim;
        inAnim.finished.catch(() => {}).finally(() => {
          if (stepAnimRef.current === inAnim) stepAnimRef.current = null;
        });
      }
      return undefined;
    }

    // Outgoing step slides 24px in the opposite direction and fades over --dur-exit.
    if (ghostEl?.animate) {
      const fromX = swipe ? swipe.offsetX : 0;
      const toX = swipe ? -dir * Math.max(40, Math.abs(fromX) + 24) : -dir * 24;
      const gAnim = ghostEl.animate(
        [
          { opacity: 1, transform: `translateX(${fromX}px)` },
          { opacity: 0, transform: `translateX(${toX}px)` },
        ],
        { duration: DUR_OUT, easing: EASE_OUT, fill: 'forwards' },
      );
      ghostAnimRef.current = gAnim;
      gAnim.finished
        .then(() => {
          if (ghostIdRef.current === activeGhostId) setGhost(null);
        })
        .catch(() => {});
    } else {
      setGhost(null);
    }

    if (!pane) return undefined;

    if (swipe) {
      // Gesture release: settle incoming step with SPRINGS.snap seeded with finger velocity.
      const startX = dir * Math.min(72, Math.max(24, Math.abs(swipe.offsetX) * 0.35 + 24));
      const seededV = clamp(swipe.velocity, -1400, 1400);
      pane.style.transform = `translateX(${startX}px)`;
      if (pane.animate) {
        const fade = pane.animate([{ opacity: 0.2 }, { opacity: 1 }], {
          duration: DUR_OUT,
          easing: EASE_OUT,
        });
        stepAnimRef.current = fade;
        fade.finished.catch(() => {}).finally(() => {
          if (stepAnimRef.current === fade) stepAnimRef.current = null;
        });
      }
      springRef.current = animateSpring({
        from: startX,
        to: 0,
        velocity: seededV,
        spring: SNAP_SPRING,
        restDelta: 0.4,
        restSpeed: 4,
        onUpdate: (x) => {
          if (paneRef.current) paneRef.current.style.transform = `translateX(${x}px)`;
        },
        onDone: () => {
          springRef.current = null;
          if (paneRef.current) paneRef.current.style.transform = '';
        },
      });
      return undefined;
    }

    // Button / Up Next / timer dock navigation: incoming slides 24px from travel side + fades over --dur-small.
    if (pane.animate) {
      const anim = pane.animate(
        [
          { opacity: 0, transform: `translateX(${dir * 24}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ],
        { duration: DUR_IN, easing: EASE_OUT },
      );
      stepAnimRef.current = anim;
      anim.finished.catch(() => {}).finally(() => {
        if (stepAnimRef.current === anim) stepAnimRef.current = null;
      });
    }
    return undefined;
  }, [stepIndex, isDoneScreen, stopMotion]);

  // Modal keyboard handling: trap Tab, Escape closes, ArrowLeft/ArrowRight turn steps instantly.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) return;
        const focusables = [...root.querySelectorAll(FOCUSABLE)].filter(
          (el) => el.offsetParent !== null || el.getClientRects().length > 0,
        );
        if (!focusables.length) {
          e.preventDefault();
          root.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables.at(-1);
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || active === root || !root.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !root.contains(active)) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        goNext({ instant: true });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        goPrev({ instant: true });
      }
    };

    addEventListener('keydown', onKeyDown, true);
    return () => removeEventListener('keydown', onKeyDown, true);
  }, [goNext, goPrev, onClose]);

  // Prevent vertical browser scroll once a horizontal swipe is underway.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const onTouchMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const horizontal = d.decided || (Math.abs(d.dx) > 3 && Math.abs(d.dx) > Math.abs(d.dy));
      if (horizontal && e.cancelable) e.preventDefault();
    };
    stage.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => stage.removeEventListener('touchmove', onTouchMove);
  }, []);

  const reboundPane = (fromX, velocity = 0) => {
    if (reducedMotion() || !paneRef.current) {
      if (paneRef.current) paneRef.current.style.transform = '';
      return;
    }
    springRef.current?.stop();
    springRef.current = animateSpring({
      from: fromX,
      to: 0,
      velocity,
      spring: SNAP_SPRING,
      restDelta: 0.4,
      restSpeed: 4,
      onUpdate: (x) => {
        if (paneRef.current) paneRef.current.style.transform = `translateX(${x}px)`;
      },
      onDone: () => {
        springRef.current = null;
        if (paneRef.current) paneRef.current.style.transform = '';
      },
    });
  };

  const onPointerDown = (e) => {
    if (!e.isPrimary || e.button !== 0 || dragRef.current) return;
    if (e.target.closest?.('button, a, input, select, textarea, [contenteditable]')) return;
    stopMotion();
    setGhost(null);
    const width = stageRef.current?.getBoundingClientRect().width || innerWidth;
    dragRef.current = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      dx: 0,
      dy: 0,
      offset: 0,
      width,
      decided: false,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    const dxRaw = e.clientX - d.x0;
    const dyRaw = e.clientY - d.y0;
    d.dx = dxRaw;
    d.dy = dyRaw;

    if (!d.decided) {
      if (Math.abs(dxRaw) < 10 && Math.abs(dyRaw) < 10) return;
      if (Math.abs(dyRaw) >= Math.abs(dxRaw)) {
        dragRef.current = null;
        return;
      }
      d.decided = true;
      d.x0 = e.clientX;
      try {
        stageRef.current?.setPointerCapture?.(e.pointerId);
      } catch {
        /* Synthetic pointer events may not have an active pointer to capture. */
      }
    }

    const now = performance.now();
    d.samples.push({ x: e.clientX, t: now });
    while (d.samples.length > 2 && now - d.samples[0].t > 100) d.samples.shift();

    const dx = e.clientX - d.x0;
    d.dx = dx;
    if (!reducedMotion() && paneRef.current) {
      const canMove = (dx < 0 && !isDoneScreen) || (dx > 0 && stepIndex > 0);
      d.offset = canMove ? dx : rubberband(dx, d.width);
      paneRef.current.style.transform = `translateX(${d.offset}px)`;
    }
  };

  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    dragRef.current = null;
    if (!d.decided) return;
    if (stageRef.current?.hasPointerCapture?.(e.pointerId)) {
      try {
        stageRef.current.releasePointerCapture(e.pointerId);
      } catch {
        /* Ignore if capture was already released. */
      }
    }

    const cancelled = e.type === 'pointercancel';
    const sm = d.samples;
    const now = performance.now();
    const stale = !sm.length || now - sm[sm.length - 1].t > 80;
    if (!cancelled && !stale) sm.push({ x: e.clientX, t: now });
    while (sm.length > 2 && now - sm[0].t > 100) sm.shift();
    const elapsed = sm.length > 1 ? (sm.at(-1).t - sm[0].t) / 1000 : 0;
    const v = cancelled || stale || elapsed === 0 ? 0 : (sm.at(-1).x - sm[0].x) / elapsed;
    const dx = (cancelled ? (sm.at(-1)?.x ?? d.x0) : e.clientX) - d.x0;

    if (!cancelled) {
      const threshold = Math.min(96, d.width * 0.2);
      const wantNext = (dx < -threshold && v <= 150) || (v < -320 && dx <= 0);
      const wantPrev = (dx > threshold && v >= -150) || (v > 320 && dx >= 0);
      if (wantNext && !isDoneScreen) {
        goNext({ swipe: { offsetX: d.offset, velocity: v } });
        return;
      }
      if (wantPrev && stepIndex > 0) {
        goPrev({ swipe: { offsetX: d.offset, velocity: v } });
        return;
      }
    }

    reboundPane(d.offset, v);
  };

  const stepLabel = !isDoneScreen ? t.cookStepOf(stepIndex + 1, totalSteps) : '';
  const announcement = isDoneScreen ? t.cookDoneTitle : `${stepLabel}: ${currentStep.title}`;

  return (
    <div
      ref={dialogRef}
      className="cook-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.cookDialogLabel(r.title)}
      tabIndex={-1}
    >
      <Checkers tone="choc" edge="top" />

      <header className="cook-header">
        <div className="cook-header-text">
          <h1 className="cook-recipe-title" lang={textLang}>
            {r.title}
          </h1>
          {!isDoneScreen && <span className="cook-progress">{stepLabel}</span>}
        </div>
        <button
          type="button"
          className="cook-close"
          aria-label={t.cookClose}
          title={t.cookClose}
          onClick={onClose}
        >
          <CloseIcon className="cook-close-icon" />
        </button>
      </header>

      <div className="cook-bar" aria-hidden="true">
        {r.steps.map((_, i) => {
          const filled = isDoneScreen || i <= stepIndex || doneSteps.has(i);
          return (
            <span key={i} className="cook-bar-seg">
              <span className="cook-bar-fill" style={{ transform: `scaleX(${filled ? 1 : 0})` }} />
            </span>
          );
        })}
      </div>

      {otherTimers.length > 0 && (
        <div className="cook-dock" role="region" aria-label={t.cookActiveTimers}>
          {otherTimers.map((item) => {
            const status = item.state === 'done' ? t.timerDone : formatRemaining(item.remaining);
            const stepNum = item.stepIndex + 1;
            return (
              <button
                key={item.key}
                type="button"
                className={`cook-dock-btn cook-dock-btn--${item.state}`}
                aria-label={t.cookTimerJump(stepNum, status)}
                onClick={() => jumpToStep(item.stepIndex)}
              >
                <TimerIcon className="cook-dock-icon" />
                <span className="cook-dock-step" aria-hidden="true">#{stepNum}</span>
                <span>{status}</span>
              </button>
            );
          })}
        </div>
      )}

      <div
        ref={stageRef}
        className="cook-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="cook-step-stack">
          {ghost && (
            <div key={ghost.id} ref={ghostRef} className="cook-pane cook-pane--ghost" aria-hidden="true">
              <StepContent
                recipe={recipe}
                r={r}
                textLang={textLang}
                t={t}
                stepIndex={ghost.stepIndex}
                isCurrentDone={ghost.stepIndex < totalSteps && doneSteps.has(ghost.stepIndex)}
                ghost
              />
            </div>
          )}

          <div ref={paneRef} className={`cook-pane${isDoneScreen ? ' cook-pane--done' : ''}`}>
            <StepContent
              recipe={recipe}
              r={r}
              textLang={textLang}
              t={t}
              stepIndex={stepIndex}
              isCurrentDone={isCurrentDone}
              onToggleDone={() => toggleStepDone(recipe.slug, stepIndex)}
              doneHeadingRef={doneHeadingRef}
            />
          </div>
        </div>

        {nextStep && (
          <button
            type="button"
            className="cook-upnext"
            onClick={() => jumpToStep(stepIndex + 1)}
          >
            <span className="cook-upnext-label">{t.cookUpNext}</span>
            <span className="cook-upnext-title" lang={textLang}>
              {stepIndex + 2}. {nextStep.title}
            </span>
            {nextDuration && <span className="cook-upnext-time">{nextDuration.label}</span>}
          </button>
        )}
      </div>

      <footer className="cook-footer">
        <button
          type="button"
          className="cook-nav-btn cook-nav-btn--prev"
          disabled={stepIndex === 0}
          onClick={() => goPrev()}
        >
          <span>{t.cookPrev}</span>
        </button>

        {isDoneScreen ? (
          <button
            type="button"
            className="cook-nav-btn cook-nav-btn--next"
            onClick={onClose}
          >
            <span>{t.cookBackToRecipe}</span>
          </button>
        ) : (
          <button
            type="button"
            className="cook-nav-btn cook-nav-btn--next"
            onClick={() => goNext()}
          >
            <span>{isLastStep ? t.cookFinish : t.cookNext}</span>
          </button>
        )}
      </footer>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <Checkers tone="cherry" edge="bottom" />
    </div>
  );
}
