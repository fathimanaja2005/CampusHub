export interface BarDatum {
  label: string
  /** e.g. "3/6" */
  detail: string
  /** 0–100 */
  value: number
  color?: string
}

/** Horizontal progress bars with visible values (no colour-only encoding). */
export function BarList({ data }: { data: BarDatum[] }) {
  return (
    <ul className="bar-list">
      {data.map((d) => (
        <li key={d.label} className="bar-item">
          <div className="bar-head">
            <span className="bar-label">{d.label}</span>
            <span className="bar-detail">{d.detail}</span>
          </div>
          <div
            className="bar-track"
            role="img"
            aria-label={`${d.label}: ${d.value}% complete`}
          >
            <div
              className="bar-fill"
              style={{ width: `${Math.min(100, Math.max(0, d.value))}%`, background: d.color }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

export interface LinePoint {
  label: string
  value: number
}

/**
 * Small single-series line chart. Values are also readable from the axis
 * labels; `ariaLabel` summarises the trend for screen readers.
 */
export function LineChart({ points, ariaLabel }: { points: LinePoint[]; ariaLabel: string }) {
  const W = 560
  const H = 210
  const padL = 30
  const padR = 14
  const padT = 14
  const padB = 30
  const yMax = Math.max(2, Math.ceil(Math.max(...points.map((p) => p.value), 1) / 2) * 2)
  const x = (i: number) =>
    padL + (i * (W - padL - padR)) / Math.max(1, points.length - 1)
  const y = (v: number) => padT + (1 - v / yMax) * (H - padT - padB)

  const linePoints = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')
  const areaPoints = `${padL},${y(0)} ${linePoints} ${x(points.length - 1)},${y(0)}`
  const grid = [0, yMax / 2, yMax]

  return (
    <svg
      className="line-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={ariaLabel}
      preserveAspectRatio="xMidYMid meet"
    >
      {grid.map((g) => (
        <g key={g}>
          <line x1={padL} y1={y(g)} x2={W - padR} y2={y(g)} className="lc-grid" />
          <text x={padL - 8} y={y(g) + 3.5} textAnchor="end" className="lc-tick">
            {g}
          </text>
        </g>
      ))}
      <polygon points={areaPoints} className="lc-area" />
      <polyline points={linePoints} className="lc-line" />
      {points.map((p, i) => (
        <g key={p.label}>
          <circle cx={x(i)} cy={y(p.value)} r="3" className="lc-dot" />
          <text x={x(i)} y={H - 8} textAnchor="middle" className="lc-tick">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
