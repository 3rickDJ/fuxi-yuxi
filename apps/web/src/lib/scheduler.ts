import { DefaultScheduler } from 'ts-fsrs';

/**
 * Create the FSRS-7 scheduler used by fuxi-yuxi.
 *
 * `DefaultScheduler` defaults to the FSRS-7 model and resolves asynchronously
 * after validating its configuration. Fuzzing stays off so identical card state
 * and ratings always produce identical due dates.
 */
export function createScheduler() {
  return DefaultScheduler({
    version: 'FSRS-7',
    enableFuzz: false,
  });
}
