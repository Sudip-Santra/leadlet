// Persisted values. NEVER renumber, reorder or reuse a value; only append.
export const LeadStatus = {
  NEW: 0,
  CONTACTED: 1,
  FOLLOW_UP: 2,
  INTERESTED: 3,
  CONVERTED: 4,
  NOT_INTERESTED: 5,
} as const;

export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

/** Display metadata. Dot colours are fixed (not accent-derived); the label is always shown alongside. */
export const STATUS_META: Record<LeadStatus, { label: string; dot: string }> = {
  0: { label: 'New', dot: '#0ea5e9' },
  1: { label: 'Contacted', dot: '#8b5cf6' },
  2: { label: 'Follow-up', dot: '#f59e0b' },
  3: { label: 'Interested', dot: '#14b8a6' },
  4: { label: 'Converted', dot: '#22c55e' },
  5: { label: 'Not Interested', dot: '#94a3b8' },
};

export const STATUS_ORDER: readonly LeadStatus[] = [0, 1, 2, 3, 4, 5];
