export function Orb({ small = false }: { small?: boolean }) {
  return (
    <div className={`orb-scene ${small ? 'orb-small' : ''}`} aria-hidden="true">
      <div className="orb-halo" />
      <div className="orbit orbit-one" />
      <div className="orbit orbit-two" />
      <div className="orbit-dot" />
      <div className="orb-sphere">
        <div className="orb-grid">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} style={{ transform: `rotateY(${i * 18}deg)` }} />
          ))}
        </div>
        <div className="orb-shine" />
        <span className="orb-core">
          i<span>p</span>
        </span>
      </div>
      <div className="orb-shadow" />
    </div>
  )
}
