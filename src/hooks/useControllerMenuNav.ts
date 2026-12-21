import { useEffect, useRef, useState } from 'react';
import { sound } from '../utils/audio';

interface UseControllerMenuNavOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  enabled: boolean;
  onBack?: () => void;
  onStart?: () => void;
  defaultFocusSelector?: string;
}

type NavDir = 'up' | 'down' | 'left' | 'right';

const FOCUS_CLASS = 'controller-focus-active';

function getConnectedGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  let firstUsable: Gamepad | null = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected || (p.axes.length < 2 && p.buttons.length < 1)) continue;
    if (!firstUsable) firstUsable = p;
    const axX = p.axes[0] || 0;
    const axY = p.axes[1] || 0;
    if (Math.hypot(axX, axY) > 0.36) return p;
    for (let b = 0; b < Math.min(16, p.buttons.length); b++) {
      if (p.buttons[b]?.pressed) return p;
    }
  }
  return firstUsable;
}

function getInteractiveElements(container: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>('button, input, [role="button"]')
  );
  return nodes.filter(el => {
    if ((el as HTMLButtonElement | HTMLInputElement).disabled) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function findSpatialNeighbor(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: NavDir
): HTMLElement | null {
  const curRect = current.getBoundingClientRect();
  const curX = curRect.left + curRect.width / 2;
  const curY = curRect.top + curRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - curX;
    const dy = cy - curY;

    let primary = 0;
    let perp = 0;
    if (dir === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      perp = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      perp = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      perp = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      perp = Math.abs(dx);
    }

    // Strongly favor elements aligned on the same row/column
    const score = primary + perp * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export function useControllerMenuNav({
  containerRef,
  enabled,
  onBack,
  onStart,
  defaultFocusSelector
}: UseControllerMenuNavOptions) {
  const focusedElRef = useRef<HTMLElement | null>(null);
  const [gamepadConnected, setGamepadConnected] = useState<boolean>(() => Boolean(getConnectedGamepad()));

  const onBackRef = useRef(onBack);
  const onStartRef = useRef(onStart);
  onBackRef.current = onBack;
  onStartRef.current = onStart;

  useEffect(() => {
    const clearHighlight = () => {
      if (focusedElRef.current) {
        focusedElRef.current.classList.remove(FOCUS_CLASS);
        focusedElRef.current = null;
      }
    };

    if (!enabled) {
      clearHighlight();
      return;
    }

    const setHighlight = (el: HTMLElement | null) => {
      if (focusedElRef.current && focusedElRef.current !== el) {
        focusedElRef.current.classList.remove(FOCUS_CLASS);
      }
      focusedElRef.current = el;
      if (el) {
        el.classList.add(FOCUS_CLASS);
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
    };

    const moveFocus = (dir: NavDir) => {
      const container = containerRef.current;
      if (!container) return;
      const items = getInteractiveElements(container);
      if (items.length === 0) return;

      const cur = focusedElRef.current;
      if (!cur || !container.contains(cur) || !items.includes(cur)) {
        const preferred = defaultFocusSelector
          ? container.querySelector<HTMLElement>(defaultFocusSelector)
          : null;
        const target = preferred && items.includes(preferred) ? preferred : items[0];
        setHighlight(target);
        sound.playClick();
        return;
      }

      const next = findSpatialNeighbor(cur, items, dir);
      if (next) {
        setHighlight(next);
        sound.playClick();
        return;
      }

      // Linear wrap fallback when reaching edge
      const idx = items.indexOf(cur);
      if (dir === 'down' || dir === 'right') {
        setHighlight(items[(idx + 1) % items.length]);
        sound.playClick();
      } else {
        setHighlight(items[(idx - 1 + items.length) % items.length]);
        sound.playClick();
      }
    };

    const activateFocused = () => {
      const container = containerRef.current;
      if (!container) return;
      const cur = focusedElRef.current;
      if (!cur || !container.contains(cur)) {
        const items = getInteractiveElements(container);
        if (items.length > 0) {
          setHighlight(items[0]);
        }
        return;
      }
      if (cur.tagName === 'INPUT') {
        cur.focus();
      } else {
        cur.click();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

      if (e.key === 'Escape') {
        if (onBackRef.current) {
          e.preventDefault();
          onBackRef.current();
        }
        return;
      }

      if (isTyping) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          (document.activeElement as HTMLElement).blur();
          e.preventDefault();
          moveFocus(e.key === 'ArrowDown' ? 'down' : 'up');
        } else if (
          e.key === 'Enter' &&
          onStartRef.current &&
          (document.activeElement as HTMLElement | null)?.getAttribute('data-no-enter-start') !== 'true'
        ) {
          e.preventDefault();
          onStartRef.current();
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveFocus('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveFocus('down');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveFocus('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveFocus('right');
      } else if (e.key === 'Enter') {
        if (focusedElRef.current && containerRef.current?.contains(focusedElRef.current)) {
          e.preventDefault();
          activateFocused();
        } else if (onStartRef.current) {
          e.preventDefault();
          onStartRef.current();
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      // Clear controller focus ring when user interacts directly with touch or mouse
      if (e.pointerType === 'mouse' || e.pointerType === 'touch') {
        clearHighlight();
      }
    };

    const handleGamepadChange = () => {
      const pad = getConnectedGamepad();
      setGamepadConnected(Boolean(pad));
      if (pad && !focusedElRef.current && containerRef.current) {
        const items = getInteractiveElements(containerRef.current);
        const preferred = defaultFocusSelector
          ? containerRef.current.querySelector<HTMLElement>(defaultFocusSelector)
          : null;
        setHighlight(preferred && items.includes(preferred) ? preferred : items[0] || null);
      }
    };

    let lastDir: NavDir | null = null;
    let lastDirAt = 0;
    const initPad = getConnectedGamepad();
    let lastA = Boolean(initPad?.buttons[0]?.pressed);
    let lastB = Boolean(initPad?.buttons[1]?.pressed);
    let lastStart = Boolean(initPad?.buttons[9]?.pressed);

    const pollInterval = window.setInterval(() => {
      const pad = getConnectedGamepad();
      const connected = Boolean(pad);
      setGamepadConnected(prev => (prev === connected ? prev : connected));
      if (!pad) return;

      const now = Date.now();
      const axX = pad.axes[0] || 0;
      const axY = pad.axes[1] || 0;

      let dir: NavDir | null = null;
      if (pad.buttons[12]?.pressed || axY < -0.55) dir = 'up';
      else if (pad.buttons[13]?.pressed || axY > 0.55) dir = 'down';
      else if (pad.buttons[14]?.pressed || axX < -0.55) dir = 'left';
      else if (pad.buttons[15]?.pressed || axX > 0.55) dir = 'right';

      if (dir) {
        if (dir !== lastDir || now - lastDirAt > 200) {
          moveFocus(dir);
          lastDir = dir;
          lastDirAt = now;
        }
      } else {
        lastDir = null;
      }

      const pressedA = Boolean(pad.buttons[0]?.pressed);
      if (pressedA && !lastA) {
        activateFocused();
      }
      lastA = pressedA;

      const pressedB = Boolean(pad.buttons[1]?.pressed);
      if (pressedB && !lastB && onBackRef.current) {
        onBackRef.current();
      }
      lastB = pressedB;

      const pressedStart = Boolean(pad.buttons[9]?.pressed);
      if (pressedStart && !lastStart && onStartRef.current) {
        onStartRef.current();
      }
      lastStart = pressedStart;
    }, 50);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('gamepadconnected', handleGamepadChange);
    window.addEventListener('gamepaddisconnected', handleGamepadChange);

    // If a controller is already connected when menu opens, show initial focus immediately
    if (getConnectedGamepad() && containerRef.current) {
      const items = getInteractiveElements(containerRef.current);
      const preferred = defaultFocusSelector
        ? containerRef.current.querySelector<HTMLElement>(defaultFocusSelector)
        : null;
      setHighlight(preferred && items.includes(preferred) ? preferred : items[0] || null);
    }

    return () => {
      window.clearInterval(pollInterval);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('gamepadconnected', handleGamepadChange);
      window.removeEventListener('gamepaddisconnected', handleGamepadChange);
      clearHighlight();
    };
  }, [containerRef, enabled, defaultFocusSelector]);

  return { gamepadConnected };
}
