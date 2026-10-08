let counter = 0

/** Collision-safe-enough local id. */
export function makeId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}`
}
