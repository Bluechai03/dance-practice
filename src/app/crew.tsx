type Point = [x: number, y: number];
type Pose = {
  // How the whole dancer leans, in degrees, and how far off the floor it is.
  lean: number;
  jump?: number;
  // From the shoulder or hip, through the elbow or knee, to the hand or foot.
  arms: [Point[], Point[]];
  legs: [Point[], Point[]];
};
type Dancer = { number: number; colour: string; wears: React.ReactNode; holds?: React.ReactNode; poses: [Pose, Pose] };

const WHITE = "var(--color-ink)";
const YELLOW = "var(--color-loop)";
const BLACK = "var(--color-page)";

const shades = (
  <g fill={BLACK}>
    <path d="M26 58h68v7h-4v7h-5v5H69v-5h-5v-7h-8v7h-5v5H35v-5h-5v-7h-4z" />
    <path fill={WHITE} d="M36 65h5v4h-5zM41 69h5v4h-5zM70 65h5v4h-5zM75 69h5v4h-5z" />
  </g>
);
const cap = (
  <g stroke={BLACK} strokeWidth="4">
    <path fill={WHITE} d="M32 48V30l8-10h36l10 10v18z" />
    <path fill={WHITE} d="M8 40h36v10H8z" />
  </g>
);
const headphones = (
  <g fill="none" stroke={BLACK} strokeWidth="4">
    <path strokeWidth="14" d="M25 62V34h70v28" />
    <path stroke={YELLOW} strokeWidth="6" d="M25 62V34h70v28" />
    <path fill={YELLOW} d="M15 54h16v28H15zM89 54h16v28H89z" />
  </g>
);
const bucketHat = (
  <g stroke={BLACK} strokeWidth="4">
    <path fill={YELLOW} d="M36 42l6-22h36l6 22z" />
    <path fill={YELLOW} d="M36 38h48l12 14H24z" />
  </g>
);
const chain = (
  <g fill="none">
    <path stroke={BLACK} strokeWidth="11" d="M34 82l26 18 26-18" />
    <path stroke={YELLOW} strokeWidth="6" strokeDasharray="6 2.5" d="M34 82l26 18 26-18" />
    <path fill={YELLOW} stroke={BLACK} strokeWidth="4" d="M60 90l5.5 11 12 1.5-9 8.5 2.5 12-11-6-11 6 2.5-12-9-8.5 12-1.5z" />
  </g>
);
const boombox = (
  <g stroke={BLACK} strokeWidth="4">
    <path fill="none" stroke={WHITE} strokeWidth="5" d="M-16-20v-9h32v9" />
    <path fill={WHITE} d="M-29-20h58v32h-58z" />
    <path fill="var(--color-action)" d="M-23-11h16V5h-16zM7-11h16V5H7z" />
    <path d="M-15-3h1M15-3h1M-4-9h8" />
  </g>
);

// Four numbers for the count that starts a dance. Each has two poses and swaps between them on the beat.
const dancers: Dancer[] = [
  {
    number: 5,
    colour: YELLOW,
    wears: cap,
    poses: [
      {
        lean: -5,
        arms: [[[34, 88], [10, 78], [8, 46]], [[86, 88], [110, 74], [104, 42]]],
        legs: [[[48, 122], [30, 150], [32, 188]], [[72, 122], [92, 150], [92, 188]]],
      },
      {
        lean: 6,
        arms: [[[34, 88], [12, 104], [26, 124]], [[86, 88], [112, 82], [114, 50]]],
        legs: [[[48, 122], [46, 154], [38, 188]], [[72, 122], [98, 142], [82, 170]]],
      },
    ],
  },
  {
    number: 6,
    colour: WHITE,
    wears: headphones,
    poses: [
      {
        lean: 6,
        arms: [[[34, 92], [10, 104], [22, 132]], [[86, 92], [110, 104], [112, 74]]],
        legs: [[[48, 122], [22, 142], [34, 170]], [[72, 122], [78, 154], [74, 188]]],
      },
      {
        lean: -6,
        arms: [[[34, 92], [10, 104], [8, 74]], [[86, 92], [110, 104], [98, 132]]],
        legs: [[[48, 122], [42, 154], [46, 188]], [[72, 122], [98, 142], [86, 170]]],
      },
    ],
  },
  {
    number: 7,
    colour: YELLOW,
    wears: shades,
    holds: boombox,
    poses: [
      {
        lean: 4,
        arms: [[[42, 90], [18, 104], [34, 124]], [[76, 90], [108, 72], [86, 26]]],
        legs: [[[52, 122], [34, 150], [28, 188]], [[66, 122], [86, 152], [88, 188]]],
      },
      {
        lean: -7,
        arms: [[[42, 90], [14, 84], [10, 54]], [[76, 90], [108, 72], [86, 26]]],
        legs: [[[52, 122], [36, 152], [44, 188]], [[66, 122], [92, 146], [104, 188]]],
      },
    ],
  },
  {
    number: 8,
    colour: WHITE,
    wears: (
      <>
        {bucketHat}
        {chain}
      </>
    ),
    poses: [
      {
        lean: -4,
        arms: [[[32, 94], [6, 78], [12, 48]], [[88, 94], [114, 110], [94, 130]]],
        legs: [[[48, 122], [28, 148], [24, 188]], [[72, 122], [92, 148], [96, 188]]],
      },
      {
        lean: 5,
        jump: 8,
        arms: [[[32, 94], [6, 110], [26, 130]], [[88, 94], [114, 78], [108, 48]]],
        legs: [[[48, 122], [24, 142], [38, 180]], [[72, 122], [96, 142], [82, 180]]],
      },
    ],
  },
];

const line = (points: Point[]) => points.map((point) => point.join()).join(" ");

function Limb({ points, colour }: { points: Point[]; colour: string }) {
  return (
    <>
      <polyline points={line(points)} stroke={BLACK} strokeWidth="17" />
      <polyline points={line(points)} stroke={colour} strokeWidth="9" />
    </>
  );
}

// A chunky trainer, drawn around the ankle and pointing right.
export const TRAINER = "M-9-9H5l5 6 13 4v9H-9z";

function Trainer({ at: [x, y], left }: { at: Point; left?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${left ? -1 : 1} 1)`} stroke={BLACK} strokeWidth="4">
      <path fill={WHITE} d={TRAINER} />
      <path stroke="var(--color-action)" d="M-7 6h28" />
    </g>
  );
}

function Hand({ at: [x, y] }: { at: Point }) {
  return <path fill={WHITE} stroke={BLACK} strokeWidth="4" d={`M${x - 8} ${y - 8}h16v16h-16z`} />;
}

function Body({ dancer, pose }: { dancer: Dancer; pose: Pose }) {
  const [leftArm, rightArm] = pose.arms;
  const [leftLeg, rightLeg] = pose.legs;
  const holding = rightArm[rightArm.length - 1];
  return (
    <g transform={`translate(0 ${-(pose.jump ?? 0)}) rotate(${pose.lean} 60 196)`}>
      <g fill="none" strokeLinejoin="miter">
        <Limb points={leftLeg} colour={dancer.colour} />
        <Limb points={rightLeg} colour={dancer.colour} />
        <Limb points={leftArm} colour={dancer.colour} />
        <Limb points={rightArm} colour={dancer.colour} />
      </g>
      <Trainer at={leftLeg[2]} left />
      <Trainer at={rightLeg[2]} />
      <text x="60" y="130" textAnchor="middle" fill={dancer.colour} stroke={BLACK} strokeWidth="9" paintOrder="stroke" className="font-display text-[124px] font-black">
        {dancer.number}
      </text>
      {dancer.wears}
      <Hand at={leftArm[2]} />
      <Hand at={holding} />
      {dancer.holds && <g transform={`translate(${holding.join(" ")})`}>{dancer.holds}</g>}
    </g>
  );
}

function Dancing({ dancer }: { dancer: Dancer }) {
  return dancer.poses.map((pose, which) => (
    <g key={which} className={which ? "pose-b" : "pose-a"}>
      <Body dancer={dancer} pose={pose} />
    </g>
  ));
}

// "Five, six, seven, eight", dancing. They move for two counts of eight and then hold still.
export function Crew({ className }: { className: string }) {
  return (
    <svg viewBox="-12 -12 478 212" preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={className}>
      {dancers.map((dancer, index) => (
        <g key={dancer.number} transform={`translate(${index * 112} 0)`}>
          <Dancing dancer={dancer} />
        </g>
      ))}
    </svg>
  );
}

// The eight on its own.
export function SoloDancer({ className }: { className: string }) {
  return (
    <svg viewBox="-6 6 132 194" aria-hidden="true" className={className}>
      <Dancing dancer={dancers[3]} />
    </svg>
  );
}
