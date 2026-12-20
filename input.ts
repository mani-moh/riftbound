import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { ACTION_CODES, ACTION_KEYS, UI_TOGGLE_CODES, type ActionId, type UiToggleId } from './keybinds';

/** Actions that can be triggered by the user. */
export type InputAction = ActionId | 'confirm' | 'cancel' | 'tap' | 'build';

/** Represents the state of the pointer (mouse/touch). */
export interface PointerState {
  nx: number;
  ny: number;
  clientX: number;
  clientY: number;
  down: boolean;
  rightDown: boolean;
  pendingFire: boolean;
  mouseDx: number;
  mouseDy: number;
}

/** Snapshot of the input state at a given frame. */
export interface InputSnapshot {
  actions: Record<InputAction, boolean>;
  pointer: PointerState;
  analogMove?: { x: number; y: number };
  /** One-shot hotbar digit press (0..8), -1 when idle. */
  hotbarTap?: number;
  /** One-shot mouse wheel delta (-1 prev, +1 next), 0 when idle. */
  wheelDelta: number;
  /** One-shot UI toggle counters (consumed by App). */
  uiTaps: Record<UiToggleId, number>;
}

const ACTION_CODE_MAP = new Map<string, ActionId>(ACTION_CODES);
const ACTION_KEY_MAP = new Map<string, ActionId>(ACTION_KEYS);
const UI_CODE_MAP = new Map<string, UiToggleId>(UI_TOGGLE_CODES);

const SCROLL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Tab']);
const SCROLL_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab']);

// Only yield truly destructive OS/browser chords (leaving Ctrl+WASD/R/E/Q/F/G/Space/1-9 working while crouching!)
const NUMPAD_DIGIT_MAP = new Map<string, number>([
  ['Numpad1', 0], ['Numpad2', 1], ['Numpad3', 2],
  ['Numpad4', 3], ['Numpad5', 4], ['Numpad6', 5],
  ['Numpad7', 6], ['Numpad8', 7], ['Numpad9', 8],
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

function resolveAction(event: KeyboardEvent): { action: ActionId; keyId: string } | null {
  const byCode = event.code ? ACTION_CODE_MAP.get(event.code) : undefined;
  if (byCode) return { action: byCode, keyId: event.code };
  const norm = event.key.toLowerCase();
  const byKey = ACTION_KEY_MAP.get(norm);
  if (byKey) return { action: byKey, keyId: norm };
  return null;
}

function createEmptyActions(): Record<InputAction, boolean> {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    confirm: false,
    cancel: false,
    tap: false,
    sprint: false,
    crouch: false,
    reload: false,
    interact: false,
    tactical: false,
    utility: false,
    ultimate: false,
    moveAbility: false,
    build: false,
    thirdPerson: false,
    inspect: false,
    buildUpgrade: false,
    blueprintLibrary: false,
    headlights: false,
  };
}

export function createInitialInputSnapshot(): InputSnapshot {
  return {
    actions: createEmptyActions(),
    pointer: {
      nx: 0,
      ny: 0,
      clientX: 0,
      clientY: 0,
      down: false,
      rightDown: false,
      pendingFire: false,
      mouseDx: 0,
      mouseDy: 0,
    },
    analogMove: { x: 0, y: 0 },
    hotbarTap: -1,
    wheelDelta: 0,
    uiTaps: { build: 0, inventory: 0, map: 0, hub: 0, heal: 0, pause: 0, diagnostics: 0 },
  };
}

/** Imperatively zeroes all held keys & mouse buttons (e.g., on pause/overlay/blur). */
export function clearHeldInput(ref: MutableRefObject<InputSnapshot>): void {
  const snap = ref.current;
  snap.actions = createEmptyActions();
  snap.pointer.down = false;
  snap.pointer.rightDown = false;
  snap.pointer.pendingFire = false;
  snap.pointer.mouseDx = 0;
  snap.pointer.mouseDy = 0;
  snap.hotbarTap = -1;
  snap.wheelDelta = 0;
}

function getPointerNDC(event: PointerEvent, container: HTMLElement) {
  const rect = container.getBoundingClientRect();
  const width = rect.width || 1;
  const height = rect.height || 1;
  const clientX = event.clientX - rect.left;
  const clientY = event.clientY - rect.top;
  return {
    nx: (clientX / width) * 2 - 1,
    ny: -(clientY / height) * 2 + 1,
    clientX,
    clientY,
  };
}

export function useInput(
  containerRef: RefObject<HTMLDivElement>,
  options: {
    enabled?: boolean;
    externalInputRef?: MutableRefObject<InputSnapshot>;
  } = {},
): MutableRefObject<InputSnapshot> {
  const { enabled = true, externalInputRef } = options;
  const internalInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const inputRef = externalInputRef ?? internalInputRef;

  useEffect(() => {
    if (!enabled) {
      clearHeldInput(inputRef);
      return;
    }

    const heldKeysByAction = new Map<ActionId, Set<string>>();
    let lastClientX = 0;
    let lastClientY = 0;
    let hasLastPos = false;
    let lastLeftDownAt = 0;
    let lastRightDownAt = 0;
    let dragAccumPx = 0;
    let lastPointerType = 'mouse';

    const releaseAll = () => {
      heldKeysByAction.clear();
      hasLastPos = false;
      dragAccumPx = 0;
      clearHeldInput(inputRef);
    };

    const setAction = (action: ActionId, pressed: boolean) => {
      inputRef.current.actions[action] = pressed;
      if (action === 'jump') inputRef.current.actions.confirm = pressed;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      // Ignore Meta/Alt OS shortcuts, EXCEPT keep Ctrl gameplay combos active so crouching never breaks WASD/R/E/Q/F/G/Space/1-9!
      if (event.metaKey || event.altKey) return;
      if (event.ctrlKey && event.shiftKey && (event.code === 'KeyI' || event.code === 'KeyJ' || event.code === 'KeyC')) {
        return;
      }

      // UI toggles (edge-triggered — never flicker when held!)
      const uiToggle = event.code ? UI_CODE_MAP.get(event.code) : undefined;
      if (uiToggle) {
        if (event.code === 'Tab' || event.code === 'KeyB' || event.code === 'KeyM' || event.code === 'KeyK' || event.code === 'F9') {
          event.preventDefault();
        }
        if (!event.repeat) {
          inputRef.current.uiTaps[uiToggle] = (inputRef.current.uiTaps[uiToggle] ?? 0) + 1;
        }
        return;
      }

      // Number keys 1–9 (Digit1-9, Numpad1-9, and event.key fallback)
      if (!event.repeat) {
        if (event.code && event.code.startsWith('Digit')) {
          const d = Number(event.code.slice(5));
          if (d >= 1 && d <= 9) {
            inputRef.current.hotbarTap = d - 1;
            return;
          }
        }
        const numIdx = event.code ? NUMPAD_DIGIT_MAP.get(event.code) : undefined;
        if (numIdx !== undefined) {
          inputRef.current.hotbarTap = numIdx;
          return;
        }
        if (event.key >= '1' && event.key <= '9') {
          inputRef.current.hotbarTap = Number(event.key) - 1;
          return;
        }
      }

      const resolved = resolveAction(event);
      if (!resolved) return;

      // Prevent browser scroll/focus steals on Space/Arrows/Tab
      if (SCROLL_KEYS.has(event.key) || SCROLL_CODES.has(event.code)) {
        const active = document.activeElement;
        if (active instanceof HTMLButtonElement) active.blur();
        event.preventDefault();
      }
      // Prevent Ctrl+S / Ctrl+E / Ctrl+R / Ctrl+G browser defaults while crouching
      if (event.ctrlKey && (event.code === 'KeyS' || event.code === 'KeyR' || event.code === 'KeyF' || event.code === 'KeyG' || event.code === 'KeyE' || event.code === 'KeyA' || event.code === 'KeyD')) {
        event.preventDefault();
      }

      let held = heldKeysByAction.get(resolved.action);
      if (!held) {
        held = new Set<string>();
        heldKeysByAction.set(resolved.action, held);
      }
      held.add(resolved.keyId);
      setAction(resolved.action, true);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const resolved = resolveAction(event);
      if (!resolved) return;
      const held = heldKeysByAction.get(resolved.action);
      if (!held) {
        setAction(resolved.action, false);
        return;
      }
      held.delete(resolved.keyId);
      held.delete(event.code);
      held.delete(event.key.toLowerCase());
      if (held.size === 0) setAction(resolved.action, false);
    };

    const container = containerRef.current;

    const isPointerOnGame = (target: EventTarget | null) => {
      const isLocked =
        document.pointerLockElement === container ||
        document.pointerLockElement?.tagName === 'CANVAS';
      return (
        isLocked ||
        target === container ||
        (container !== null && target instanceof Node && container.contains(target))
      );
    };

    const syncButtonsSafe = (event: MouseEvent | PointerEvent, allowPress: boolean, allowRelease: boolean) => {
      if (typeof event.buttons !== 'number') return;
      // Ignore unreliable buttons===0 right after a real down event (synthetic events / trackpads)
      const now = performance.now();
      const leftBit = (event.buttons & 1) !== 0;
      const rightBit = (event.buttons & 2) !== 0;

      if (allowRelease) {
        if (!leftBit && now - lastLeftDownAt > 40) {
          inputRef.current.pointer.down = false;
          inputRef.current.actions.tap = false;
        }
        if (!rightBit && now - lastRightDownAt > 40) {
          inputRef.current.pointer.rightDown = false;
        }
      }
      if (allowPress) {
        if (leftBit) {
          if (!inputRef.current.pointer.down) {
            inputRef.current.pointer.pendingFire = true;
            lastLeftDownAt = now;
          }
          inputRef.current.pointer.down = true;
          inputRef.current.actions.tap = true;
        }
        if (rightBit) {
          if (!inputRef.current.pointer.rightDown) {
            lastRightDownAt = now;
          }
          inputRef.current.pointer.rightDown = true;
        }
      }
    };

    const markButtonDown = (button: number, event: MouseEvent | PointerEvent) => {
      const now = performance.now();
      if (button === 2) {
        inputRef.current.pointer.rightDown = true;
        lastRightDownAt = now;
      } else if (button === 0) {
        inputRef.current.pointer.down = true;
        inputRef.current.actions.tap = true;
        inputRef.current.pointer.pendingFire = true;
        lastLeftDownAt = now;
      }
      // Only press additional chords from event.buttons; never erroneously release the button just pressed!
      syncButtonsSafe(event, true, false);
    };

    const markButtonUp = (button: number, event: MouseEvent | PointerEvent) => {
      if (button === 2) {
        inputRef.current.pointer.rightDown = false;
      } else if (button === 0) {
        inputRef.current.pointer.down = false;
        inputRef.current.actions.tap = false;
      }
      syncButtonsSafe(event, false, true);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (!container) return;
      lastPointerType = event.pointerType || 'mouse';
      if (event.pointerType === 'touch') return;
      const pos = getPointerNDC(event, container);
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      hasLastPos = true;
      dragAccumPx = 0;
      markButtonDown(event.button, event);
      inputRef.current.pointer.nx = pos.nx;
      inputRef.current.pointer.ny = pos.ny;
      inputRef.current.pointer.clientX = pos.clientX;
      inputRef.current.pointer.clientY = pos.clientY;
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (!container || lastPointerType === 'touch') return;
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      hasLastPos = true;
      markButtonDown(event.button, event);
    };

    const handleMouseUp = (event: MouseEvent) => {
      if (lastPointerType === 'touch') return;
      markButtonUp(event.button, event);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!container || event.pointerType === 'touch') return;
      const pos = getPointerNDC(event, container);
      const isLocked =
        document.pointerLockElement === container ||
        document.pointerLockElement?.tagName === 'CANVAS';
      const allowPress = isPointerOnGame(event.target) || inputRef.current.pointer.rightDown;
      syncButtonsSafe(event, allowPress, true);
      if (isLocked) {
        const dx = Math.abs(event.movementX) < 280 ? event.movementX : 0;
        const dy = Math.abs(event.movementY) < 280 ? event.movementY : 0;
        inputRef.current.pointer.mouseDx += dx;
        inputRef.current.pointer.mouseDy += dy;
      } else if (hasLastPos && (inputRef.current.pointer.down || inputRef.current.pointer.rightDown)) {
        // Fallback drag-look with 3px deadzone so quick clicks don't twitch aim!
        const dx = event.clientX - lastClientX;
        const dy = event.clientY - lastClientY;
        dragAccumPx += Math.hypot(dx, dy);
        if (dragAccumPx > 3 && Math.abs(dx) < 200 && Math.abs(dy) < 200) {
          inputRef.current.pointer.mouseDx += dx * 1.15;
          inputRef.current.pointer.mouseDy += dy * 1.15;
        }
      }
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      hasLastPos = true;
      inputRef.current.pointer.nx = pos.nx;
      inputRef.current.pointer.ny = pos.ny;
      inputRef.current.pointer.clientX = pos.clientX;
      inputRef.current.pointer.clientY = pos.clientY;
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      markButtonUp(event.button, event);
    };

    const handlePointerCancel = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      inputRef.current.pointer.down = false;
      inputRef.current.pointer.rightDown = false;
      inputRef.current.pointer.pendingFire = false;
      inputRef.current.actions.tap = false;
      dragAccumPx = 0;
    };

    const handleWheel = (event: WheelEvent) => {
      if (!container) return;
      if (Math.abs(event.deltaY) < 4) return;
      inputRef.current.wheelDelta = event.deltaY > 0 ? 1 : -1;
    };

    const handlePointerLockChange = () => {
      if (!document.pointerLockElement) {
        inputRef.current.pointer.down = false;
        inputRef.current.pointer.rightDown = false;
        inputRef.current.pointer.pendingFire = false;
        inputRef.current.actions.tap = false;
        hasLastPos = false;
        dragAccumPx = 0;
      }
    };

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') releaseAll();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    if (container) {
      container.addEventListener('pointerdown', handlePointerDown);
      container.addEventListener('mousedown', handleMouseDown);
      container.addEventListener('pointercancel', handlePointerCancel);
      container.addEventListener('wheel', handleWheel, { passive: true });
      container.addEventListener('contextmenu', handleContextMenu);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      if (container) {
        container.removeEventListener('pointerdown', handlePointerDown);
        container.removeEventListener('mousedown', handleMouseDown);
        container.removeEventListener('pointercancel', handlePointerCancel);
        container.removeEventListener('wheel', handleWheel);
        container.removeEventListener('contextmenu', handleContextMenu);
      }
    };
  }, [containerRef, enabled, inputRef]);

  return inputRef;
}
