const STROKE = 18;

/**
 * Gráfico de rosca em SVG puro (sem biblioteca de gráficos).
 * segments: [{ value, color }]
 */
export default function Donut({ segments, centerValue, centerLabel, size = 156 }) {
  const raio = (size - STROKE) / 2;
  const circ = 2 * Math.PI * raio;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const vazio = total === 0;

  let acumulado = 0;
  const partes = segments.map((seg) => {
    const fracao = vazio ? 0 : seg.value / total;
    const inicio = acumulado;
    acumulado += fracao;
    return { ...seg, fracao, inicio };
  });
  const comValor = partes.filter((p) => p.fracao > 0);
  const gap = comValor.length > 1 ? 5 : 0;

  return (
    <div className="donut" style={{ width: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${centerLabel}: ${centerValue}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={raio} fill="none" stroke="var(--primary-10)" strokeWidth={STROKE} />
          {comValor.map((p, i) => (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={raio}
              fill="none"
              stroke={p.color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(p.fracao * circ - gap, 0.01)} ${circ}`}
              strokeDashoffset={-p.inicio * circ}
              style={{ transition: 'stroke-dasharray .4s ease, stroke-dashoffset .4s ease' }}
            />
          ))}
        </g>
      </svg>
      <div className="donut-centro">
        <strong>{vazio ? '—' : centerValue}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}
