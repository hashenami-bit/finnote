/**
 * Illustration of the FINNOTE dashboard, drawn in SVG (no numbers on purpose: it is a picture, not data).
 * It uses the theme colours, so it follows light and dark mode.
 */
export function ProductMock({ className }: { className?: string }) {
  const incomeBars = [70, 96, 58, 110, 84, 126]
  const expenseBars = [52, 64, 74, 60, 90, 68]
  return (
    <svg
      viewBox="0 0 640 420"
      role="img"
      aria-label="Illustration of the FINNOTE dashboard: balance and cash flow cards, an income and expenses bar chart, a savings goal progress bar and a list of recent transactions."
      className={className}
    >
      <defs>
        <pattern id="mock-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="fill-surface" />
          <rect width="3" height="6" className="fill-muted" />
        </pattern>
      </defs>

      {/* window */}
      <rect x="1" y="1" width="638" height="418" rx="12" className="fill-surface stroke-line" strokeWidth="2" />
      <line x1="1" y1="40" x2="639" y2="40" className="stroke-line" strokeWidth="2" />
      <circle cx="22" cy="21" r="4" className="fill-line" />
      <circle cx="38" cy="21" r="4" className="fill-line" />
      <circle cx="54" cy="21" r="4" className="fill-line" />

      {/* sidebar */}
      <line x1="140" y1="40" x2="140" y2="419" className="stroke-line" strokeWidth="2" />
      <rect x="16" y="60" width="22" height="22" rx="5" className="fill-accent" />
      <rect x="46" y="66" width="60" height="10" rx="5" className="fill-ink" opacity="0.8" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <rect x="16" y={106 + i * 34} width="108" height="26" rx="6" className={i === 0 ? 'fill-accent-soft' : 'fill-transparent'} />
          <rect x="26" y={115 + i * 34} width="10" height="10" rx="3" className={i === 0 ? 'fill-accent' : 'fill-muted'} opacity={i === 0 ? 1 : 0.5} />
          <rect x="44" y={117 + i * 34} width={56 - (i % 3) * 8} height="6" rx="3" className={i === 0 ? 'fill-accent' : 'fill-muted'} opacity={i === 0 ? 0.9 : 0.4} />
        </g>
      ))}

      {/* KPI cards */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={160 + i * 156} y="58" width="146" height="64" rx="8" className="fill-bg stroke-line" strokeWidth="1.5" />
          <rect x={172 + i * 156} y="72" width="50" height="6" rx="3" className="fill-muted" opacity="0.5" />
          <rect x={172 + i * 156} y="90" width={84 - i * 10} height="14" rx="4" className="fill-ink" opacity="0.85" />
        </g>
      ))}

      {/* bar chart */}
      <rect x="160" y="136" width="300" height="168" rx="8" className="fill-bg stroke-line" strokeWidth="1.5" />
      <rect x="172" y="148" width="90" height="8" rx="4" className="fill-ink" opacity="0.7" />
      <rect x="360" y="148" width="10" height="8" rx="2" className="fill-accent" />
      <rect x="376" y="150" width="24" height="4" rx="2" className="fill-muted" opacity="0.5" />
      <rect x="408" y="148" width="10" height="8" rx="2" fill="url(#mock-hatch)" className="stroke-muted" />
      <rect x="424" y="150" width="24" height="4" rx="2" className="fill-muted" opacity="0.5" />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1="172" x2="448" y1={176 + i * 28} y2={176 + i * 28} className="stroke-line" strokeWidth="1" />
      ))}
      {incomeBars.map((h, i) => (
        <g key={i}>
          <rect x={184 + i * 44} y={260 - h} width="16" height={h} rx="2" className="fill-accent" />
          <rect x={203 + i * 44} y={260 - (expenseBars[i] ?? 0)} width="16" height={(expenseBars[i] ?? 0)} rx="2" fill="url(#mock-hatch)" className="stroke-muted" strokeWidth="1" />
        </g>
      ))}

      {/* goal + categories */}
      <rect x="474" y="136" width="150" height="76" rx="8" className="fill-bg stroke-line" strokeWidth="1.5" />
      <rect x="486" y="148" width="70" height="8" rx="4" className="fill-ink" opacity="0.7" />
      <rect x="486" y="170" width="126" height="8" rx="4" className="fill-sunken" />
      <rect x="486" y="170" width="84" height="8" rx="4" className="fill-accent" />
      <rect x="486" y="188" width="46" height="6" rx="3" className="fill-muted" opacity="0.5" />
      <rect x="474" y="224" width="150" height="80" rx="8" className="fill-bg stroke-line" strokeWidth="1.5" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="486" y={238 + i * 22} width="38" height="6" rx="3" className="fill-muted" opacity="0.5" />
          <rect x="532" y={236 + i * 22} width={78 - i * 22} height="10" rx="3" className="fill-accent" opacity={1 - i * 0.25} />
        </g>
      ))}

      {/* recent transactions */}
      <rect x="160" y="316" width="464" height="88" rx="8" className="fill-bg stroke-line" strokeWidth="1.5" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx="182" cy={338 + i * 26} r="7" className="fill-sunken" />
          <rect x="198" y={335 + i * 26} width={120 - i * 14} height="6" rx="3" className="fill-ink" opacity="0.6" />
          <rect x="340" y={335 + i * 26} width="50" height="6" rx="3" className="fill-muted" opacity="0.4" />
          <rect x="560" y={334 + i * 26} width="46" height="8" rx="3" className={i === 1 ? 'fill-accent' : 'fill-ink'} opacity={i === 1 ? 1 : 0.7} />
        </g>
      ))}
    </svg>
  )
}
