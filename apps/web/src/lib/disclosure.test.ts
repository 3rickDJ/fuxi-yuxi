import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canGrade,
  gradeGate,
  initialDisclosureState,
  reduceDisclosure,
  type DisclosureEvent,
  type DisclosureState,
} from './disclosure.ts';

const options = { hoverThresholdMs: 1500 };

function apply(
  state: DisclosureState,
  event: DisclosureEvent,
  opts = options,
): DisclosureState {
  return reduceDisclosure(state, event, opts);
}

test('disclosure starts idle, hidden and ungradable', () => {
  const state = initialDisclosureState();

  assert.deepEqual(state, {
    phase: 'idle',
    helpVisible: false,
    revealedOnce: false,
    skipped: false,
    pendingUntil: null,
  });
  assert.equal(canGrade(state), false);
  assert.deepEqual(gradeGate(state), {
    allowed: false,
    reason: 'reveal-or-skip-required',
  });
});

test('hover reveals only after the configured threshold and hides on leave', () => {
  let state = apply(initialDisclosureState(), { type: 'pointer-enter', at: 1000 });

  assert.equal(state.phase, 'hover-pending');
  assert.equal(state.helpVisible, false);
  assert.equal(state.pendingUntil, 2500);
  assert.equal(canGrade(state), false);

  state = apply(state, { type: 'tick', at: 2499 });
  assert.equal(state.phase, 'hover-pending');
  assert.equal(state.helpVisible, false);

  state = apply(state, { type: 'tick', at: 2500 });
  assert.equal(state.phase, 'revealed');
  assert.equal(state.helpVisible, true);
  assert.equal(state.revealedOnce, true);
  assert.equal(state.pendingUntil, null);
  assert.equal(canGrade(state), true);

  state = apply(state, { type: 'pointer-leave', at: 3000 });
  assert.equal(state.phase, 'hidden');
  assert.equal(state.helpVisible, false);
  assert.equal(state.revealedOnce, true);
  assert.equal(canGrade(state), true);
});

test('leaving before the hover threshold returns to idle without revealing', () => {
  let state = apply(initialDisclosureState(), { type: 'pointer-enter', at: 100 });
  state = apply(state, { type: 'pointer-leave', at: 500 });

  assert.equal(state.phase, 'idle');
  assert.equal(state.helpVisible, false);
  assert.equal(state.revealedOnce, false);
  assert.equal(state.pendingUntil, null);
  assert.equal(canGrade(state), false);
});

test('hovering again after hidden waits for the threshold again', () => {
  let state = apply(initialDisclosureState(), { type: 'pointer-enter', at: 0 });
  state = apply(state, { type: 'tick', at: 1500 });
  state = apply(state, { type: 'pointer-leave', at: 2000 });

  assert.equal(state.phase, 'hidden');
  state = apply(state, { type: 'pointer-enter', at: 3000 });
  assert.equal(state.phase, 'hover-pending');
  assert.equal(state.helpVisible, false);
  assert.equal(state.pendingUntil, 4500);
  assert.equal(canGrade(state), true);
});

test('holding the help key reveals immediately and releasing hides again', () => {
  let state = apply(initialDisclosureState(), { type: 'key-down', at: 100 });

  assert.equal(state.phase, 'revealed');
  assert.equal(state.helpVisible, true);
  assert.equal(state.revealedOnce, true);
  assert.equal(canGrade(state), true);

  state = apply(state, { type: 'key-up', at: 250 });
  assert.equal(state.phase, 'hidden');
  assert.equal(state.helpVisible, false);
  assert.equal(state.revealedOnce, true);
  assert.equal(canGrade(state), true);
});

test('touch long-press uses the threshold and hides when released', () => {
  let state = apply(initialDisclosureState(), { type: 'touch-start', at: 0 });

  assert.equal(state.phase, 'hover-pending');
  assert.equal(state.pendingUntil, 1500);
  assert.equal(state.helpVisible, false);

  state = apply(state, { type: 'tick', at: 1499 });
  assert.equal(state.phase, 'hover-pending');

  state = apply(state, { type: 'tick', at: 1500 });
  assert.equal(state.phase, 'revealed');
  assert.equal(state.helpVisible, true);

  state = apply(state, { type: 'touch-end', at: 1800 });
  assert.equal(state.phase, 'hidden');
  assert.equal(state.helpVisible, false);
  assert.equal(canGrade(state), true);
});

test('touch release before the threshold cancels the pending reveal', () => {
  let state = apply(initialDisclosureState(), { type: 'touch-start', at: 0 });
  state = apply(state, { type: 'touch-end', at: 900 });

  assert.equal(state.phase, 'idle');
  assert.equal(state.pendingUntil, null);
  assert.equal(state.helpVisible, false);
  assert.equal(canGrade(state), false);
});

test('skip opens the grading gate without revealing help', () => {
  const state = apply(initialDisclosureState(), { type: 'skip', at: 50 });

  assert.equal(state.phase, 'idle');
  assert.equal(state.helpVisible, false);
  assert.equal(state.revealedOnce, false);
  assert.equal(state.skipped, true);
  assert.equal(canGrade(state), true);
  assert.deepEqual(gradeGate(state), { allowed: true, reason: null });
});

test('the hover threshold is configurable', () => {
  const fast = { hoverThresholdMs: 800 };
  let state = apply(initialDisclosureState(), { type: 'pointer-enter', at: 100 }, fast);

  assert.equal(state.pendingUntil, 900);
  state = apply(state, { type: 'tick', at: 899 }, fast);
  assert.equal(state.phase, 'hover-pending');
  state = apply(state, { type: 'tick', at: 900 }, fast);
  assert.equal(state.phase, 'revealed');
  assert.equal(state.helpVisible, true);
});
