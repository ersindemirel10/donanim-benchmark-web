// Yazılım kategorisi simgesi (satır içi SVG): CPU çip, GPU ekran kartı, Genel şimşek.
// Renk, çevreleyen öğenin `color` değerinden gelir.
export default function CategoryIcon({ category }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  }
  if (category === 'CPU') {
    return (
      <svg {...common}>
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <rect x="9.5" y="9.5" width="5" height="5" />
        <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
      </svg>
    )
  }
  if (category === 'GPU') {
    return (
      <svg {...common}>
        <rect x="2.5" y="6" width="19" height="10" rx="2" />
        <circle cx="12" cy="11" r="3" />
        <path d="M6 19v-3M10 19v-3" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M13 3 5 13h6l-1 8 8-10h-6z" />
    </svg>
  )
}
