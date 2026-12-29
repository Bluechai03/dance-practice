// "Five, six, seven, eight": the count before a dance starts, standing behind the glass. Each number comes up on
// its beat, once.
const numbers = [
  { number: 5, look: "fill-[#5c5c5c]" },
  { number: 6, look: "fill-[#8a8a8a]" },
  { number: 7, look: "fill-ink" },
  { number: 8, look: "fill-action" },
];

export function Count({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`flex gap-2 overflow-hidden ${className}`}>
      {numbers.map(({ number, look }, beat) => (
        // The box is cut close to the number.
        <svg
          key={number}
          viewBox="0 0 46 71"
          preserveAspectRatio="xMidYMax meet"
          className={`count-in h-full min-w-0 flex-1 ${look}`}
          style={{ animationDelay: `${beat * 0.4}s` }}
        >
          <text x="23" y="70" textAnchor="middle" className="font-display text-[100px] font-black [font-stretch:62%]">
            {number}
          </text>
        </svg>
      ))}
    </div>
  );
}
