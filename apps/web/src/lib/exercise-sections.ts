export interface ExerciseSectionSummary {
  id: string;
  type: string;
  instruction?: { zh: string; en: string };
  items: readonly unknown[];
}

export const EXERCISE_TYPE_LABELS: Record<string, string> = {
  'sentence-build': '组句',
  'typed-fill': '填空',
  checklist: '清单',
};

export function exerciseTypeLabel(type: string): string {
  return EXERCISE_TYPE_LABELS[type] ?? type;
}

export function exerciseHeading(exercise: {
  type: string;
  items: readonly unknown[];
}): string {
  return `${exerciseTypeLabel(exercise.type)} · ${exercise.items.length} 题`;
}
