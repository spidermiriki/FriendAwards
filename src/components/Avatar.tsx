/* eslint-disable @next/next/no-img-element */

/**
 * A participant shown like the presenter: a cut-out figure (face and upper body),
 * no frame. Everyone gets the same 3:4 box, so they all line up at the same size.
 * Without a photo: a stylised silhouette in the person's colours, with their initial.
 */

const PALETTES: [string, string][] = [
  ["#fcd34d", "#f43f5e"],
  ["#e879f9", "#6366f1"],
  ["#67e8f9", "#2563eb"],
  ["#bef264", "#059669"],
  ["#fdba74", "#dc2626"],
  ["#c4b5fd", "#7e22ce"],
];

function paletteFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { colors: PALETTES[h % PALETTES.length], id: `av-${h.toString(36)}` };
}

export default function Avatar({
  name,
  photoUrl,
  size = 72,
  fill = false,
}: {
  name: string;
  photoUrl?: string | null;
  /** Width in pixels; the height is 4/3 of it. */
  size?: number;
  /** Fills its parent (a 3:4 box) instead of using `size`. */
  fill?: boolean;
}) {
  const width = fill ? "100%" : size;
  const height = fill ? "100%" : Math.round((size * 4) / 3);

  if (photoUrl) {
    return (
      <span className="flex shrink-0 items-end justify-center" style={{ width, height }}>
        <img
          src={photoUrl}
          alt=""
          width={fill ? undefined : size}
          height={fill ? undefined : Math.round((size * 4) / 3)}
          className="h-full w-full rounded-xl object-contain object-bottom drop-shadow-[0_0_14px_rgba(243,201,105,0.35)]"
        />
      </span>
    );
  }

  const { colors, id } = paletteFor(name);
  return (
    <svg
      aria-hidden
      viewBox="0 0 90 120"
      width={width}
      height={height}
      className="shrink-0 drop-shadow-[0_0_14px_rgba(243,201,105,0.25)]"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      {/* Head and shoulders. */}
      <circle cx="45" cy="34" r="22" fill={`url(#${id})`} />
      <path d="M6 120c0-28 17-46 39-46s39 18 39 46z" fill={`url(#${id})`} />
      <text
        x="45"
        y="107"
        textAnchor="middle"
        fontSize="26"
        fontWeight="900"
        fill="rgba(0,0,0,0.75)"
        style={{ fontFamily: "var(--font-display), serif" }}
      >
        {name.charAt(0).toUpperCase()}
      </text>
    </svg>
  );
}
