// "Five, six, seven, eight": the count before a dance starts, building up to the button below it. Each number
// comes in on its beat, once.
const steps = [
  { number: 5, look: "h-[61%] bg-panel" },
  { number: 6, look: "h-[74%] bg-[#4a4a4a]" },
  { number: 7, look: "h-[87%] bg-ink text-page" },
  { number: 8, look: "h-full bg-action text-action-ink" },
];

export function Count({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`flex items-end overflow-hidden ${className}`}>
      {steps.map(({ number, look }, beat) => (
        <div key={number} className={`count-in min-w-0 flex-1 px-3 pt-3 ${look}`} style={{ animationDelay: `${beat * 0.4}s` }}>
          {/* The box is cut close to the number, so it fills the step. */}
          <svg viewBox="0 0 48 72" preserveAspectRatio="xMidYMin meet" className="size-full fill-current">
            <text x="24" y="71" textAnchor="middle" className="font-display text-[100px] font-black [font-stretch:62%]">
              {number}
            </text>
          </svg>
        </div>
      ))}
    </div>
  );
}
