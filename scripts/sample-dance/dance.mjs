// The sample dance: its steps, and how one moment of it is drawn on a canvas.

export const WIDTH = 540;
export const HEIGHT = 960;
export const BEATS_PER_MINUTE = 100;

// One pose for every beat. `hips` and `feet` are pixels from the middle of the floor, `lean` moves the shoulders
// sideways. Arms are [upper arm, forearm] in degrees: 0 hangs down, 90 points out to the side, 180 points up, and
// below 0 crosses the body. "left" and "right" are the sides of the picture.
const pose = (hips, lean, left, right, leftFoot, rightFoot) => ({ hips, lean, left, right, leftFoot, rightFoot });

// Step and touch, then up, cross, open, drop.
const first = [
  pose([34, 244], 10, [35, 120], [72, 100], [-62, 0], [96, 0]),
  pose([50, 252], 24, [55, 160], [45, 150], [36, 16], [96, 0]),
  pose([-34, 244], -10, [72, 100], [35, 120], [-96, 0], [62, 0]),
  pose([-50, 252], -24, [45, 150], [55, 160], [-96, 0], [-36, 16]),
  pose([0, 252], 0, [160, 175], [160, 175], [-70, 0], [70, 0]),
  pose([0, 236], 0, [40, -75], [40, -75], [-70, 0], [70, 0]),
  pose([0, 252], 0, [92, 92], [92, 92], [-70, 0], [70, 0]),
  pose([0, 200], 0, [45, -20], [45, -20], [-88, 0], [88, 0]),
];

// Point high, point low, knee up on each side, then a wave from one arm to the other.
const second = [
  pose([30, 252], 14, [50, -60], [142, 142], [-80, 0], [80, 0]),
  pose([-24, 230], -10, [50, -60], [28, -52], [-80, 0], [80, 0]),
  pose([30, 252], 14, [50, -60], [142, 142], [-80, 0], [80, 0]),
  pose([-20, 222], -14, [58, 58], [50, -60], [-80, 0], [80, 0]),
  pose([-26, 252], -8, [90, 178], [90, 4], [-45, 0], [52, 92]),
  pose([26, 252], 8, [90, 4], [90, 178], [-52, 92], [45, 0]),
  pose([-22, 240], -20, [118, 60], [62, 118], [-82, 0], [82, 0]),
  pose([22, 240], 20, [62, 118], [118, 60], [-82, 0], [82, 0]),
];

const otherSide = (steps) =>
  steps.map(({ hips, lean, left, right, leftFoot, rightFoot }) =>
    pose([-hips[0], hips[1]], -lean, right, left, [-rightFoot[0], rightFoot[1]], [-leftFoot[0], leftFoot[1]]),
  );

// Four 8-counts. The first one comes back at the end, so the last beat leads into the first.
const steps = [...first, ...second, ...otherSide(second), ...otherSide(first)];
export const LENGTH = (steps.length * 60) / BEATS_PER_MINUTE;

const mix = (from, to, share) =>
  Array.isArray(from) ? from.map((value, index) => mix(value, to[index], share)) : from + (to - from) * share;

// A dancer hits the pose on the beat, holds it for a moment, and then moves on to the next.
const HOLD = 0.3;
const poseAt = (seconds) => {
  const beat = (seconds * BEATS_PER_MINUTE) / 60;
  const step = Math.floor(beat);
  const moved = Math.max(0, (beat - step - HOLD) / (1 - HOLD));
  const share = moved * moved * (3 - 2 * moved);
  const from = steps[step % steps.length];
  const to = steps[(step + 1) % steps.length];
  const now = Object.fromEntries(Object.keys(from).map((part) => [part, mix(from[part], to[part], share)]));
  // The body sinks a little into every beat, and a foot leaves the floor to travel.
  now.hips[1] -= 9 * Math.sin(Math.min(1, (beat - step) / 0.5) * Math.PI);
  for (const foot of ["leftFoot", "rightFoot"]) {
    if (Math.abs(from[foot][0] - to[foot][0]) > 20) now[foot][1] += 22 * Math.sin(share * Math.PI);
  }
  return now;
};

const THIGH = 122;
const SHIN = 118;
const UPPER_ARM = 84;
const FOREARM = 80;
const TORSO = 158;
const ANKLE = 20;

const COLORS = {
  wall: "#d8c7b2",
  panel: "#e5d8c6",
  floor: "#a88468",
  shadow: "#8c6a50",
  skin: "#8a5236",
  hair: "#1d1a1a",
  top: "#f05a3e",
  // Darker than the top, so an arm in front of it can be seen.
  otherSleeve: "#d4472e",
  // One sleeve is white, so it's easy to see when the picture is mirrored.
  sleeve: "#fbf7f1",
  trousers: "#26242b",
  shoes: "#fbf7f1",
  sole: "#cfc4b6",
};

export const draw = (context, seconds) => {
  const { hips, lean, left, right, leftFoot, rightFoot } = poseAt(seconds);
  const line = (color, width, ...points) => {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = context.lineJoin = "round";
    context.beginPath();
    points.forEach(([x, y]) => context.lineTo(x, y));
    context.stroke();
  };
  const oval = (color, x, y, wide, high, turn = 0) => {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, wide, high, turn, 0, 2 * Math.PI);
    context.fill();
  };

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = COLORS.wall;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = COLORS.panel;
  context.beginPath();
  context.roundRect(50, 130, WIDTH - 100, 700, 26);
  context.fill();
  context.fillStyle = COLORS.floor;
  context.fillRect(0, 730, WIDTH, HEIGHT - 730);

  // From here on, y goes up from the floor.
  context.setTransform(1, 0, 0, -1, WIDTH / 2, 820);
  oval(COLORS.shadow, (leftFoot[0] + rightFoot[0]) / 2, -4, 95 + Math.abs(leftFoot[0] - rightFoot[0]) / 3, 17);

  const leg = (side, [footX, footY]) => {
    const hip = [hips[0] + side * 24, hips[1]];
    const ankle = [footX, footY + ANKLE];
    const across = [ankle[0] - hip[0], ankle[1] - hip[1]];
    const reach = Math.min(Math.hypot(...across), THIGH + SHIN - 0.5);
    const along = (THIGH ** 2 - SHIN ** 2 + reach ** 2) / (2 * reach);
    const out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
    const [x, y] = [across[0] / Math.hypot(...across), across[1] / Math.hypot(...across)];
    const knee = [hip[0] + x * along - side * y * out, hip[1] + y * along + side * x * out];
    // The shoe points out, with its sole on the floor.
    line(COLORS.sole, 12, [footX - side * 10, footY + 5], [footX + side * 32, footY + 5]);
    line(COLORS.shoes, 24, [footX - side * 4, footY + 17], [footX + side * 22, footY + 14]);
    line(COLORS.trousers, 50, hip, knee);
    line(COLORS.trousers, 42, knee, [ankle[0], ankle[1] + 18]);
  };
  leg(-1, leftFoot);
  leg(1, rightFoot);

  const chest = [hips[0] + lean, hips[1] + TORSO];
  line(COLORS.skin, 30, chest, [chest[0] + lean * 0.2, chest[1] + 44]);
  context.fillStyle = context.strokeStyle = COLORS.top;
  context.lineWidth = 30;
  context.beginPath();
  context.moveTo(chest[0] - 42, chest[1]);
  context.lineTo(chest[0] + 42, chest[1]);
  context.lineTo(hips[0] + 34, hips[1] + 2);
  context.lineTo(hips[0] - 34, hips[1] + 2);
  context.closePath();
  context.fill();
  context.stroke();

  const head = [chest[0] + lean * 0.35, chest[1] + 78];
  const tilt = -lean * 0.008;
  oval(COLORS.hair, head[0], head[1] + 9, 43, 45, tilt);
  oval(COLORS.hair, head[0] - Math.sin(tilt) * 58, head[1] + 60, 21, 19);
  oval(COLORS.skin, head[0], head[1] - 5, 34, 38, tilt);

  const arm = (side, [upper, fore], sleeve) => {
    const from = ([x, y], degrees, length) => {
      const angle = (degrees * Math.PI) / 180;
      return [x + side * Math.sin(angle) * length, y - Math.cos(angle) * length];
    };
    const shoulder = [chest[0] + side * 44, chest[1] - 2];
    const elbow = from(shoulder, upper, UPPER_ARM);
    const hand = from(elbow, fore, FOREARM);
    line(COLORS.skin, 25, elbow, hand);
    oval(COLORS.skin, ...hand, 16, 16);
    line(sleeve, 37, shoulder, elbow, from(elbow, fore, 22));
  };
  arm(-1, left, COLORS.sleeve);
  arm(1, right, COLORS.otherSleeve);
};
