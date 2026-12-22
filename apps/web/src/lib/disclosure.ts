export type DisclosurePhase = 'idle' | 'hover-pending' | 'revealed' | 'hidden';

export interface DisclosureState {
  phase: DisclosurePhase;
  helpVisible: boolean;
  revealedOnce: boolean;
  skipped: boolean;
  pendingUntil: number | null;
}

export type DisclosureEvent =
  | { type: 'pointer-enter'; at: number }
  | { type: 'pointer-leave'; at: number }
  | { type: 'touch-start'; at: number }
  | { type: 'touch-end'; at: number }
  | { type: 'key-down'; at: number }
  | { type: 'key-up'; at: number }
  | { type: 'tick'; at: number }
  | { type: 'skip'; at: number };

export interface DisclosureOptions {
  hoverThresholdMs: number;
}

export interface GradeGateResult {
  allowed: boolean;
  reason: 'reveal-or-skip-required' | null;
}

export function initialDisclosureState(): DisclosureState {
  return {
    phase: 'idle',
    helpVisible: false,
    revealedOnce: false,
    skipped: false,
    pendingUntil: null,
  };
}

function reveal(state: DisclosureState): DisclosureState {
  return {
    ...state,
    phase: 'revealed',
    helpVisible: true,
    revealedOnce: true,
    pendingUntil: null,
  };
}

function hide(state: DisclosureState): DisclosureState {
  return {
    ...state,
    phase: 'hidden',
    helpVisible: false,
    pendingUntil: null,
  };
}

export function reduceDisclosure(
  state: DisclosureState,
  event: DisclosureEvent,
  options: DisclosureOptions,
): DisclosureState {
  switch (event.type) {
    case 'pointer-enter':
    case 'touch-start': {
      if (state.phase === 'revealed') return state;
      const threshold = Math.max(0, options.hoverThresholdMs);
      if (threshold === 0) return reveal(state);
      return {
        ...state,
        phase: 'hover-pending',
        helpVisible: false,
        pendingUntil: event.at + threshold,
      };
    }
    case 'tick': {
      if (state.phase !== 'hover-pending' || state.pendingUntil === null) {
        return state;
      }
      if (event.at < state.pendingUntil) return state;
      return reveal(state);
    }
    case 'pointer-leave':
    case 'touch-end': {
      if (state.phase === 'hover-pending') {
        return {
          ...state,
          phase: 'idle',
          helpVisible: false,
          pendingUntil: null,
        };
      }
      if (state.phase === 'revealed') return hide(state);
      return state;
    }
    case 'key-down': {
      return reveal(state);
    }
    case 'key-up': {
      if (state.phase === 'revealed') return hide(state);
      return state;
    }
    case 'skip': {
      return { ...state, skipped: true };
    }
  }
}

export function gradeGate(state: DisclosureState): GradeGateResult {
  if (state.revealedOnce || state.skipped) {
    return { allowed: true, reason: null };
  }
  return { allowed: false, reason: 'reveal-or-skip-required' };
}

export function canGrade(state: DisclosureState): boolean {
  return gradeGate(state).allowed;
}
