export interface GamepadButtonLike {
  pressed: boolean;
  value?: number;
}

export interface GamepadSnapshot {
  connected: boolean;
  padIndex: number;
  id: string;
  label: string;
  moveRight: number; // -1 left .. +1 right
  moveForward: number; // -1 backward .. +1 forward
  lookRight: number; // -1 left .. +1 right
  lookDown: number; // -1 up .. +1 down
  fireHeld: boolean;
  fireJust: boolean;
  aimHeld: boolean;
  boostHeld: boolean;
  sprintHeld: boolean;
  jumpHeld: boolean;
  jumpJust: boolean;
  buildJust: boolean;
  interactHeld: boolean;
  interactJust: boolean;
  reloadJust: boolean;
  pickaxeJust: boolean;
  dropJust: boolean;
  slotNextJust: boolean;
  slotPrevJust: boolean;
  emoteJust: boolean;
  crouchJust: boolean;
  buildPieceCycleJust: boolean;
  buildMatCycleJust: boolean;
  editJust: boolean;
  pauseJust: boolean;
  nextButtons: boolean[];
}

export function applyStickDeadzone(raw: number, deadzone = 0.16): number {
  if (!Number.isFinite(raw)) return 0;
  const mag = Math.abs(raw);
  if (mag <= deadzone) return 0;
  const scaled = (mag - deadzone) / Math.max(0.01, 1 - deadzone);
  return Math.max(-1, Math.min(1, Math.sign(raw) * scaled));
}

function isBtnDown(btn: GamepadButtonLike | undefined, threshold = 0.35): boolean {
  if (!btn) return false;
  if (btn.pressed) return true;
  return typeof btn.value === 'number' && btn.value > threshold;
}

export function formatControllerLabel(rawId: string, index: number): string {
  const lower = (rawId || '').toLowerCase();
  if (lower.includes('dualsense') || lower.includes('ps5')) return `PS5 #${index + 1}`;
  if (lower.includes('dualshock') || lower.includes('ps4') || lower.includes('sony')) return `PS #${index + 1}`;
  if (lower.includes('xbox') || lower.includes('xinput') || lower.includes('microsoft')) return `XBOX #${index + 1}`;
  if (lower.includes('switch') || lower.includes('nintendo') || lower.includes('pro controller')) return `PRO #${index + 1}`;
  return `PAD #${index + 1}`;
}

export function emptyGamepadSnapshot(): GamepadSnapshot {
  return {
    connected: false,
    padIndex: -1,
    id: '',
    label: '',
    moveRight: 0,
    moveForward: 0,
    lookRight: 0,
    lookDown: 0,
    fireHeld: false,
    fireJust: false,
    aimHeld: false,
    boostHeld: false,
    sprintHeld: false,
    jumpHeld: false,
    jumpJust: false,
    buildJust: false,
    interactHeld: false,
    interactJust: false,
    reloadJust: false,
    pickaxeJust: false,
    dropJust: false,
    slotNextJust: false,
    slotPrevJust: false,
    emoteJust: false,
    crouchJust: false,
    buildPieceCycleJust: false,
    buildMatCycleJust: false,
    editJust: false,
    pauseJust: false,
    nextButtons: [],
  };
}

/**
 * Maps W3C Standard Gamepad axes & buttons into Fortnite Builder Pro gameplay actions.
 * Layout:
 *  - Left Stick: Move / Drive steering
 *  - Right Stick: Look / Aim
 *  - RT (7): Fire / Place Build / Vehicle gas | LT (6): Aim/Scope / Vehicle brake-reverse
 *  - A / Cross (0): Jump / Bus Jump / Glider / Vehicle Jump
 *  - B / Circle (1): Toggle Build Mode
 *  - X / Square (2): Interact / Loot / Enter-Exit Vehicle / Hold to Revive / Reload (when not interacting)
 *  - Y / Triangle (3): Pickaxe toggle
 *  - LB (4) / RB (5): Previous / Next inventory slot (or build piece in Build Mode)
 *  - Back / View (8): Drop active item | Start / Menu (9): Pause
 *  - L3 (10): Sprint / Vehicle Boost | R3 (11): Crouch
 *  - D-Pad Up (12): Cycle Build Piece | D-Pad Down (13): Emote
 *  - D-Pad Left (14): Cycle Material | D-Pad Right (15): Edit Build
 */
export function mapStandardGamepad(
  axes: readonly number[],
  buttons: readonly GamepadButtonLike[],
  prevButtons: readonly boolean[],
  id = 'Controller',
  padIndex = 0
): GamepadSnapshot {
  const nextButtons = buttons.map((b) => isBtnDown(b));
  const just = (idx: number) => Boolean(nextButtons[idx] && !prevButtons[idx]);

  const moveRight = applyStickDeadzone(axes[0] ?? 0, 0.16);
  const moveForward = -applyStickDeadzone(axes[1] ?? 0, 0.16);
  const lookRight = applyStickDeadzone(axes[2] ?? 0, 0.16);
  const lookDown = applyStickDeadzone(axes[3] ?? 0, 0.16);

  return {
    connected: true,
    padIndex,
    id,
    label: formatControllerLabel(id, padIndex),
    moveRight,
    moveForward,
    lookRight,
    lookDown,
    fireHeld: Boolean(nextButtons[7]),
    fireJust: just(7),
    aimHeld: Boolean(nextButtons[6]),
    boostHeld: Boolean(nextButtons[10]),
    sprintHeld: Boolean(nextButtons[10]),
    jumpHeld: Boolean(nextButtons[0]),
    jumpJust: just(0),
    buildJust: just(1),
    interactHeld: Boolean(nextButtons[2]),
    interactJust: just(2),
    reloadJust: just(2),
    pickaxeJust: just(3),
    dropJust: just(8),
    slotPrevJust: just(4),
    slotNextJust: just(5),
    emoteJust: just(13),
    crouchJust: just(11),
    buildPieceCycleJust: just(12),
    buildMatCycleJust: just(14),
    editJust: just(15),
    pauseJust: just(9),
    nextButtons,
  };
}

/**
 * Assigns connected controller array indices (0..connectedCount-1) to player slots 1..4.
 * - Solo (1P): P1 always receives controller 0 if connected.
 * - Split-screen (2P/3P/4P): if p1UsesController OR enough controllers are connected for every player,
 *   assign sequentially starting at P1 (0->P1, 1->P2, 2->P3, 3->P4).
 *   Otherwise P1 stays on KB+M and connected pads go to P2, P3, P4 first!
 */
export function assignControllersToPlayers(
  connectedCount: number,
  splitCount: 1 | 2 | 3 | 4,
  p1UsesController: boolean
): Record<1 | 2 | 3 | 4, number | null> {
  const out: Record<1 | 2 | 3 | 4, number | null> = { 1: null, 2: null, 3: null, 4: null };
  const count = Math.max(0, Math.floor(connectedCount));
  if (count === 0) return out;
  if (splitCount <= 1) {
    out[1] = 0;
    return out;
  }
  const giveP1Pad = p1UsesController || count >= splitCount;
  let nextPad = 0;
  if (giveP1Pad && nextPad < count) {
    out[1] = nextPad++;
  }
  for (let slot = 2 as 2 | 3 | 4; slot <= splitCount; slot = (slot + 1) as 2 | 3 | 4) {
    if (nextPad >= count) break;
    out[slot] = nextPad++;
  }
  return out;
}

export class GamepadTracker {
  private prevButtonsByIndex = new Map<number, boolean[]>();

  pollAllConnected(): GamepadSnapshot[] {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    const pads = navigator.getGamepads();
    const result: GamepadSnapshot[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      seen.add(pad.index);
      const prev = this.prevButtonsByIndex.get(pad.index) ?? [];
      const snap = mapStandardGamepad(pad.axes, pad.buttons, prev, pad.id, pad.index);
      this.prevButtonsByIndex.set(pad.index, snap.nextButtons);
      result.push(snap);
    }
    // Clean up disconnected pad history so reconnecting doesn't fire stale edges
    for (const idx of this.prevButtonsByIndex.keys()) {
      if (!seen.has(idx)) {
        this.prevButtonsByIndex.delete(idx);
      }
    }
    return result;
  }

  pollFirstConnected(): GamepadSnapshot {
    const all = this.pollAllConnected();
    return all.length > 0 ? all[0] : emptyGamepadSnapshot();
  }

  reset(): void {
    this.prevButtonsByIndex.clear();
  }
}

export function getConnectedControllerCount(): number {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return 0;
  const pads = navigator.getGamepads();
  let count = 0;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i]?.connected) count += 1;
  }
  return count;
}
