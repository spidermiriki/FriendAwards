/* eslint-disable @next/next/no-img-element */

const GRADIENTS = [
  "from-amber-300 to-rose-500",
  "from-fuchsia-400 to-indigo-500",
  "from-cyan-300 to-blue-600",
  "from-lime-300 to-emerald-600",
  "from-orange-300 to-red-600",
  "from-violet-300 to-purple-700",
];

function gradientFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

export default function Avatar({
  name,
  photoUrl,
  size = 72,
}: {
  name: string;
  photoUrl?: string | null;
  size?: number;
}) {
  if (photoUrl) {
    // Cut-out photos have a transparent background: the colour gradient shows behind.
    return (
      <span
        className={`block overflow-hidden rounded-full bg-gradient-to-br ${gradientFor(name)} ring-2 ring-gold/40`}
        style={{ width: size, height: size }}
      >
        <img src={photoUrl} alt="" width={size} height={size} className="h-full w-full object-cover object-top" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`grid place-items-center rounded-full bg-gradient-to-br ${gradientFor(name)} font-display font-bold text-black ring-2 ring-gold/40`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
