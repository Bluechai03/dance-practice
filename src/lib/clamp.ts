/** The value itself, or the closest limit when it's outside them. */
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
