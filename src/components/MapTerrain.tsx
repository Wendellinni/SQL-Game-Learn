/** Decorative inked-parchment terrain behind the world map. Pure art, no data. */
export function MapTerrain() {
  const peaks = [
    [560, 120, 30], [600, 130, 24], [650, 110, 34], [700, 135, 22], [745, 118, 28],
    [90, 160, 26], [130, 175, 20], [860, 420, 26], [895, 432, 20],
  ]
  const trees = [
    [300, 560], [322, 575], [286, 582], [340, 590], [760, 300], [782, 315], [745, 318],
    [220, 250], [240, 262], [205, 268], [420, 180], [440, 192],
  ]
  return (
    <svg className="map-terrain" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="vignette" cx="50%" cy="50%" r="70%">
          <stop offset="60%" stopColor="#1d1812" stopOpacity="0" />
          <stop offset="100%" stopColor="#0d0b10" stopOpacity=".85" />
        </radialGradient>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#2a3540" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="1000" height="600" fill="#1d1812" />
      {/* river and coast */}
      <path d="M40 600 Q140 520 110 430 T190 270 Q250 170 210 60" stroke="#3a2f1e" strokeWidth="34" fill="none" opacity=".55" />
      <path d="M620 600 Q720 540 830 555 T1000 500 L1000 600 Z" fill="url(#hatch)" opacity=".8" />
      <path d="M620 600 Q720 540 830 555 T1000 500" stroke="#3a4a58" strokeWidth="2" fill="none" />
      <g fill="none" stroke="#4a3d28" strokeWidth="2" strokeLinejoin="round">
        {peaks.map(([x, y, s], i) => (
          <path key={i} d={`M${x - s} ${y} L${x} ${y - s * 1.3} L${x + s} ${y} M${x - s * 0.2} ${y - s * 1.05} L${x + s * 0.25} ${y - s * 0.6}`} />
        ))}
        {trees.map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="8" /><line x1={x} y1={y + 8} x2={x} y2={y + 14} /></g>
        ))}
      </g>
      {/* compass rose */}
      <g transform="translate(930 86)" stroke="#6e5a33" fill="none" strokeWidth="1.5">
        <circle r="26" /><circle r="4" />
        <path d="M0 -38 L6 0 L0 38 L-6 0 Z M-38 0 L0 6 L38 0 L0 -6 Z" />
      </g>
      <text x="930" y="34" textAnchor="middle" fill="#6e5a33" fontFamily="Cinzel, serif" fontSize="13">N</text>
      <rect width="1000" height="600" fill="url(#vignette)" />
    </svg>
  )
}
