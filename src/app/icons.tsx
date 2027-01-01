import type { ReactNode } from "react";

// The icons on the practice screen, drawn as lines on the same 24 by 24 grid.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current stroke-2">
      {children}
    </svg>
  );
}

export const PlayIcon = () => (
  <Icon>
    <path className="fill-current stroke-none" d="M6 3v18l15-9z" />
  </Icon>
);

export const PauseIcon = () => (
  <Icon>
    <path className="fill-current stroke-none" d="M5 3h5v18H5zM14 3h5v18h-5z" />
  </Icon>
);

// A shape and its reflection, on either side of the mirror.
export const MirrorIcon = () => (
  <Icon>
    <path className="fill-current" d="M8.5 6v12H3z" />
    <path d="M15.5 6v12H21zM12 2v3M12 8v3M12 14v3M12 20v2" />
  </Icon>
);

export const LoopIcon = () => (
  <Icon>
    <path d="M4 11V6h15M16 2.5 19.5 6 16 9.5M20 13v5H5M8 14.5 4.5 18 8 21.5" />
  </Icon>
);

// An 8, as on a digital clock.
export const EightCountIcon = () => (
  <Icon>
    <path d="M7 3h10v18H7zM7 12h10" />
  </Icon>
);

export const SlidersIcon = () => (
  <Icon>
    <path d="M2 7h11M19 7h3M2 17h3M11 17h11M13 4h6v6h-6zM5 14h6v6H5z" />
  </Icon>
);

// An arrow into a tray.
export const SaveIcon = () => (
  <Icon>
    <path d="M12 3v12M6.5 9.5 12 15l5.5-5.5M4 16v5h16v-5" />
  </Icon>
);

export const ZoomIcon = ({ closer = false }: { closer?: boolean }) => (
  <Icon>
    <path d={`M15.5 15.5 21 21M4 4h13v13H4zM7.5 10.5h6${closer ? "M10.5 7.5v6" : ""}`} />
  </Icon>
);

// Arrows that point to the corners, or back in from them.
export const FullViewIcon = ({ leave = false }: { leave?: boolean }) => (
  <Icon>
    <path d={leave ? "M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" : "M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"} />
  </Icon>
);

// An eye, for a look at the video as it was made.
export const OriginalIcon = () => (
  <Icon>
    <path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z" />
    <circle className="fill-current stroke-none" cx="12" cy="12" r="3.5" />
  </Icon>
);

export const DancesIcon = () => (
  <Icon>
    <path d="M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z" />
  </Icon>
);

export const MoreIcon = () => (
  <Icon>
    <path className="fill-current stroke-none" d="M3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4z" />
  </Icon>
);

// A question mark.
export const GuideIcon = () => (
  <Icon>
    <path d="M3 3h18v18H3zM9 9.5V7h6v4.5h-3v2.5M12 16v2.2" />
  </Icon>
);
