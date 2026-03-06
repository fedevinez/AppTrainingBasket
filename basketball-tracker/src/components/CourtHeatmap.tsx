interface ZoneData {
  zona: string
  intentos: number
  encestadas: number
}

interface CourtHeatmapProps {
  data: ZoneData[]
}

const ZONE_CONFIG: Record<string, { cx: number; cy: number; r: number; shortLabel: string }> = {
  'Media distancia - Esquina izquierda': { cx: 56,  cy: 218, r: 21, shortLabel: 'MD\nEsq I' },
  'Media distancia - Esquina derecha':   { cx: 224, cy: 218, r: 21, shortLabel: 'MD\nEsq D' },
  'Media distancia - Codo izquierdo':    { cx: 88,  cy: 150, r: 21, shortLabel: 'Codo\nI' },
  'Media distancia - Codo derecho':      { cx: 192, cy: 150, r: 21, shortLabel: 'Codo\nD' },
  'Tiro libre':                          { cx: 140, cy: 141, r: 21, shortLabel: 'TL' },
  'Triple - Esquina izquierda':          { cx: 24,  cy: 218, r: 15, shortLabel: '3\nEI' },
  'Triple - Esquina derecha':            { cx: 256, cy: 218, r: 15, shortLabel: '3\nED' },
  'Triple - 45° izquierda':              { cx: 46,  cy: 106, r: 19, shortLabel: '3\n45I' },
  'Triple - 45° derecha':                { cx: 234, cy: 106, r: 19, shortLabel: '3\n45D' },
  'Triple - 90° frontal':                { cx: 140, cy: 232, r: 19, shortLabel: '3\n90°' },
}

function pctColor(pct: number, hasData: boolean): { fill: string; stroke: string; text: string } {
  if (!hasData) return { fill: 'rgba(75,85,99,0.5)', stroke: '#6b7280', text: '#9ca3af' }
  if (pct >= 75) return { fill: 'rgba(34,197,94,0.75)',  stroke: '#16a34a', text: '#ffffff' }
  if (pct >= 60) return { fill: 'rgba(132,204,16,0.75)', stroke: '#65a30d', text: '#ffffff' }
  if (pct >= 45) return { fill: 'rgba(234,179,8,0.75)',  stroke: '#ca8a04', text: '#1f2937' }
  if (pct >= 30) return { fill: 'rgba(249,115,22,0.75)', stroke: '#ea580c', text: '#ffffff' }
  return { fill: 'rgba(239,68,68,0.75)', stroke: '#dc2626', text: '#ffffff' }
}

export default function CourtHeatmap({ data }: CourtHeatmapProps) {
  const zoneMap: Record<string, { intentos: number; encestadas: number }> = {}
  for (const d of data) {
    if (!zoneMap[d.zona]) zoneMap[d.zona] = { intentos: 0, encestadas: 0 }
    zoneMap[d.zona].intentos += d.intentos
    zoneMap[d.zona].encestadas += d.encestadas
  }

  return (
    <div className="w-full flex flex-col items-center">
      <svg
        viewBox="0 0 280 265"
        className="w-full max-w-sm"
        style={{ background: '#0f2318' }}
      >
        {/* Court floor */}
        <rect x="10" y="28" width="260" height="227" rx="2" fill="#1a3a26" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />

        {/* Backboard */}
        <line x1="118" y1="30" x2="162" y2="30" stroke="rgba(255,255,255,0.7)" strokeWidth="2.5" />

        {/* Rim */}
        <circle cx="140" cy="42" r="8" fill="none" stroke="#f97316" strokeWidth="2" />

        {/* Restricted area (small arc under basket) */}
        <path d="M 128 42 A 12 12 0 0 1 152 42" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />

        {/* Paint / key */}
        <rect x="97" y="150" width="86" height="105" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />

        {/* Free throw line */}
        <line x1="97" y1="150" x2="183" y2="150" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />

        {/* Free throw circle - top half only */}
        <path d="M 108 150 A 32 32 0 0 0 172 150" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" strokeDasharray="4 3" />
        {/* Bottom half dashed */}
        <path d="M 108 150 A 32 32 0 0 1 172 150" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" strokeDasharray="4 3" />

        {/* 3pt corner lines */}
        <line x1="16" y1="255" x2="16" y2="178" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
        <line x1="264" y1="255" x2="264" y2="178" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />

        {/* 3pt arc: center(140,42) radius~187, from (16,178) to (264,178) clockwise */}
        <path d="M 16 178 A 187 187 0 0 1 264 178" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />

        {/* Center court line (half court) */}
        <line x1="10" y1="255" x2="270" y2="255" stroke="rgba(255,255,255,0.15)" strokeWidth="1" strokeDasharray="6 4" />

        {/* Zone circles */}
        {Object.entries(ZONE_CONFIG).map(([zona, cfg]) => {
          const d = zoneMap[zona]
          const hasData = d && d.intentos > 0
          const pct = hasData ? Math.round((d.encestadas / d.intentos) * 100) : 0
          const colors = pctColor(pct, !!hasData)
          const lines = cfg.shortLabel.split('\n')

          return (
            <g key={zona}>
              <circle
                cx={cfg.cx}
                cy={cfg.cy}
                r={cfg.r}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth="1.5"
              />
              {hasData ? (
                <>
                  <text
                    x={cfg.cx}
                    y={cfg.cy - 3}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={colors.text}
                    fontSize={cfg.r >= 21 ? "9" : "8"}
                    fontWeight="700"
                  >
                    {pct}%
                  </text>
                  <text
                    x={cfg.cx}
                    y={cfg.cy + 8}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={colors.text}
                    fontSize="6.5"
                    opacity="0.85"
                  >
                    {d.encestadas}/{d.intentos}
                  </text>
                </>
              ) : (
                lines.map((line, i) => (
                  <text
                    key={i}
                    x={cfg.cx}
                    y={cfg.cy - 3 + i * 8}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={colors.text}
                    fontSize="7"
                  >
                    {line}
                  </text>
                ))
              )}
            </g>
          )
        })}

        {/* Basket dot */}
        <circle cx="140" cy="42" r="2.5" fill="#f97316" />
      </svg>

      {/* Legend */}
      <div className="flex gap-3 mt-3 flex-wrap justify-center">
        {[
          { label: '≥75%', color: '#22c55e' },
          { label: '60-74%', color: '#84cc16' },
          { label: '45-59%', color: '#eab308' },
          { label: '30-44%', color: '#f97316' },
          { label: '<30%', color: '#ef4444' },
          { label: 'Sin datos', color: '#6b7280' },
        ].map(({ label, color }) => (
          <div key={label} className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-gray-400 text-xs">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
