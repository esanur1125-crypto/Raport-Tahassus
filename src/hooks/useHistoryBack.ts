import { useEffect, useRef } from 'react';

interface OverlayEntry {
  token: string;
  id: string;
  close: () => void;
}

const overlayStack: OverlayEntry[] = [];
const closedByPopstateTokens = new Set<string>();
let silentPopCount = 0;

function generateToken(id: string): string {
  return `${id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Returns true if there is currently an active overlay tracked in the back stack.
 */
export function hasOpenBackOverlay(): boolean {
  return overlayStack.length > 0;
}

/**
 * Silently removes the topmost overlay matching `id` from the internal stack
 * WITHOUT calling history.back(). Useful when a sidebar item immediately
 * replaces the current overlay history entry with a new page state.
 */
export function consumeOverlayEntry(id: string): boolean {
  for (let i = overlayStack.length - 1; i >= 0; i--) {
    if (overlayStack[i].id === id) {
      const [removed] = overlayStack.splice(i, 1);
      // Mark so the React effect cleanup/close doesn't call history.back()
      closedByPopstateTokens.add(removed.token);
      return true;
    }
  }
  return false;
}

/**
 * Called at the very start of the centralized window `popstate` handler.
 * Returns `true` if the popstate event was consumed (either by a silent
 * programmatic `history.back()` when a modal closed via UI button, or by
 * closing the topmost open modal/overlay/sidebar).
 */
export function consumePopstateForOverlays(): 'ignored' | 'closed' | 'none' {
  if (silentPopCount > 0) {
    silentPopCount -= 1;
    return 'ignored';
  }

  if (overlayStack.length > 0) {
    const top = overlayStack.pop()!;
    closedByPopstateTokens.add(top.token);
    top.close();
    return 'closed';
  }

  return 'none';
}

/**
 * Registers a modal, dialog, pop-up, or mobile drawer with the Browser History API.
 * - Opening pushes a history entry (`__appHistory: true, kind: 'overlay'`).
 * - Pressing hardware/browser Back closes this overlay FIRST without changing pages.
 * - Closing via UI button (`X`, backdrop, Cancel) pops the pushed history entry
 *   so there is never a stale history entry or double-back bug.
 */
export function useBackOverlay(isOpen: boolean, onClose: () => void, id: string): void {
  const onCloseRef = useRef(onClose);
  const activeTokenRef = useRef<string | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isOpen) {
      // Avoid double-pushing for the same open instance
      if (activeTokenRef.current) return;

      const token = generateToken(id);
      activeTokenRef.current = token;

      overlayStack.push({
        token,
        id,
        close: () => onCloseRef.current()
      });

      const currentState =
        window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {};

      try {
        window.history.pushState(
          {
            ...currentState,
            __appHistory: true,
            kind: 'overlay',
            overlayId: id,
            token
          },
          '',
          window.location.href
        );
      } catch {
        // Ignore restricted history environments
      }
    } else if (activeTokenRef.current) {
      const token = activeTokenRef.current;
      activeTokenRef.current = null;

      // Remove from stack if still present (closed via UI button, not popstate)
      const idx = overlayStack.findIndex((entry) => entry.token === token);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }

      if (closedByPopstateTokens.has(token)) {
        // Already popped by browser Back or consumed by replaceState
        closedByPopstateTokens.delete(token);
      } else {
        // Closed via UI button -> pop the matching history entry if it's on top
        const stateToken = window.history.state?.token;
        if (stateToken === token) {
          silentPopCount += 1;
          try {
            window.history.back();
          } catch {
            silentPopCount = Math.max(0, silentPopCount - 1);
          }
          // Safety release in case browser doesn't emit popstate
          setTimeout(() => {
            if (silentPopCount > 0) {
              silentPopCount = 0;
            }
          }, 300);
        }
      }
    }
  }, [isOpen, id]);

  // Cleanup if component unmounts while overlay is open
  useEffect(() => {
    return () => {
      const token = activeTokenRef.current;
      if (!token) return;
      activeTokenRef.current = null;

      const idx = overlayStack.findIndex((entry) => entry.token === token);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }

      if (closedByPopstateTokens.has(token)) {
        closedByPopstateTokens.delete(token);
      } else if (typeof window !== 'undefined' && window.history.state?.token === token) {
        silentPopCount += 1;
        try {
          window.history.back();
        } catch {
          silentPopCount = Math.max(0, silentPopCount - 1);
        }
        setTimeout(() => {
          if (silentPopCount > 0) {
            silentPopCount = 0;
          }
        }, 300);
      }
    };
  }, []);
}
