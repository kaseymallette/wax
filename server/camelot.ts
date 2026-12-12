type CamelotKey = { number: number; mode: string };

export function parseCamelot(value: string | null | undefined): CamelotKey | null {
  const match = /^(1[0-2]|[1-9])([AB])$/.exec(value?.trim().toUpperCase() ?? "");
  return match ? { number: Number(match[1]), mode: match[2] } : null;
}

// Shortest path on the two rings of the Camelot wheel. One edge changes
// the number by one (with wraparound) or switches A/B at the same number.
export function camelotDistance(a: string | null | undefined, b: string | null | undefined): number | null {
  const left = parseCamelot(a), right = parseCamelot(b);
  if (!left || !right) return null;
  const gap = Math.abs(left.number - right.number);
  return Math.min(gap, 12 - gap) + (left.mode === right.mode ? 0 : 1);
}

// Ignore A/B when measuring the size of a number jump. Contrast moves may
// retain the mode or change it, according to the listener's preference.
export function camelotNumberDistance(a: string | null | undefined, b: string | null | undefined): number | null {
  const left = parseCamelot(a), right = parseCamelot(b);
  if (!left || !right) return null;
  const gap = Math.abs(left.number - right.number);
  return Math.min(gap, 12 - gap);
}
