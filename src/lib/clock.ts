/** A time as minutes and seconds, such as 1:05. */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The same with tenths of a second, such as 1:05.3, because the ends of a loop move in tenths. */
export const exactClock = (seconds: number) => {
  // Rounded before it's split up, so 59.96 becomes 1:00.0 and not 0:60.0.
  const tenths = Math.round(seconds * 10);
  return `${clock(Math.floor(tenths / 10))}.${tenths % 10}`;
};
