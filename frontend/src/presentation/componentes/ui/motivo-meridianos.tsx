import { cn } from '@/presentation/lib/cn'

/**
 * Motivo gráfico do departamento: um globo em traço fino (meridianos e paralelos) cortado por uma rota
 * tracejada, referência discreta ao "ide por todo o mundo". É decoração: fica escondido do leitor de tela e
 * herda a cor do texto (use `text-white/15` sobre o azul, `text-tinta/10` sobre o claro).
 */
export function MotivoMeridianos({
  className,
  rota = true,
}: {
  className?: string
  rota?: boolean
}) {
  const paralelos = [-60, -30, 0, 30, 60]
  const meridianos = [15, 45, 75]
  return (
    <svg
      aria-hidden="true"
      data-motivo="meridianos"
      viewBox="-120 -120 240 240"
      fill="none"
      stroke="currentColor"
      strokeWidth={0.9}
      className={cn('pointer-events-none select-none', className)}
    >
      <circle r={100} />
      {paralelos.map((lat) => {
        const y = 100 * Math.sin((lat * Math.PI) / 180)
        const rx = 100 * Math.cos((lat * Math.PI) / 180)
        return <ellipse key={`p${lat}`} cx={0} cy={y} rx={rx} ry={rx * 0.16} />
      })}
      <line x1={0} y1={-100} x2={0} y2={100} />
      {meridianos.map((lon) => (
        <ellipse
          key={`m${lon}`}
          cx={0}
          cy={0}
          rx={100 * Math.sin((lon * Math.PI) / 180)}
          ry={100}
        />
      ))}
      {rota && (
        <g strokeWidth={1.2}>
          <path
            d="M -112 58 C -60 -10, 10 -70, 108 -46"
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
          <circle cx={-112} cy={58} r={2.6} fill="currentColor" />
          <circle cx={108} cy={-46} r={3.2} fill="currentColor" />
          <circle cx={-6} cy={-31} r={1.8} fill="currentColor" />
        </g>
      )}
    </svg>
  )
}
