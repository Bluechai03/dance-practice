import type { ComponentProps, ReactNode } from "react";

type ToolProps = ComponentProps<"button"> & { icon: ReactNode; label: string };

// A button beside the video: an icon with its name under it. The name always shows, because a phone has no
// pointer to rest on a button. A `title` adds a longer explanation for people who use a mouse.
export function Tool({ icon, label, className = "", ...button }: ToolProps) {
  return (
    <button type="button" className={`tool flex-col gap-1 text-xs leading-none ${className}`} {...button}>
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
