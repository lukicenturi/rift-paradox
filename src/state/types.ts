export type Timeline = 'past' | 'present' | 'future';

export const TIMELINES: readonly Timeline[] = ['past', 'present', 'future'];

export const TIMELINE_LABEL: Record<Timeline, string> = {
  past: 'Past',
  present: 'Present',
  future: 'Future',
};

export const TIMELINE_YEAR: Record<Timeline, string> = {
  past: '2614',
  present: '2914',
  future: '3207',
};
