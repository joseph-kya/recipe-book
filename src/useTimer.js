import { useEffect, useState } from 'react';
import { getDuration, getRecipeTimers, getTimer, reconcileTimer, remainingSeconds, subscribe } from './timer.js';

const DONE_PULSE_FRAMES = [
  { transform: 'scale(1)' },
  { transform: 'scale(1.04)' },
  { transform: 'scale(1)' },
  { transform: 'scale(1.04)' },
  { transform: 'scale(1)' },
];
const DONE_PULSE_OPTS = { duration: 640, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
const pulsedTimers = new WeakSet();

// Live view of one step timer: { state: 'idle' | 'running' | 'paused' | 'done', remaining, seconds, total }.
export function useTimer(key, fallback = 0) {
  const read = () => {
    if (!key) return { state: 'idle', remaining: 0, seconds: fallback, total: fallback };
    const seconds = getDuration(key, fallback);
    const entry = getTimer(key);
    if (!entry) return { state: 'idle', remaining: 0, seconds, total: seconds };
    return {
      state: entry.done ? 'done' : entry.remaining != null ? 'paused' : 'running',
      remaining: remainingSeconds(key),
      seconds,
      total: entry.total,
    };
  };
  const [view, setView] = useState(read);

  useEffect(() => {
    setView(read());
    if (!key) return;
    return subscribe((k) => k === key && setView(read()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fallback]);

  useEffect(() => {
    if (!key || view.state !== 'running') return;
    const id = setInterval(() => {
      reconcileTimer(key);
      setView(read());
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.state, key]);

  // Two gentle scale pulses (1 -> 1.04) via WAAPI when a timer finishes;
  // reduced motion keeps the colour change only.
  useEffect(() => {
    if (view.state !== 'done' || typeof document === 'undefined') return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const anims = [];
    const els = [];
    for (const el of document.querySelectorAll('.step-timer--done')) {
      if (pulsedTimers.has(el)) continue;
      pulsedTimers.add(el);
      els.push(el);
      const anim = el.animate?.(DONE_PULSE_FRAMES, DONE_PULSE_OPTS);
      if (anim) anims.push(anim);
    }
    return () => {
      for (const anim of anims) anim.cancel?.();
      for (const el of els) pulsedTimers.delete(el);
    };
  }, [view.state]);

  return view;
}

// Live list of all active (running, paused, or done) timers for a recipe.
export function useRecipeTimers(slug) {
  const [list, setList] = useState(() => getRecipeTimers(slug));

  useEffect(() => {
    setList(getRecipeTimers(slug));
    if (!slug) return;
    const prefix = `${slug}:`;
    return subscribe((k) => {
      if (k.startsWith(prefix)) setList(getRecipeTimers(slug));
    });
  }, [slug]);

  const hasRunning = list.some((item) => item.state === 'running');
  useEffect(() => {
    if (!slug || !hasRunning) return;
    const id = setInterval(() => {
      const current = getRecipeTimers(slug);
      for (const item of current) {
        if (item.state === 'running') reconcileTimer(item.key);
      }
      setList(getRecipeTimers(slug));
    }, 500);
    return () => clearInterval(id);
  }, [slug, hasRunning]);

  return list;
}
