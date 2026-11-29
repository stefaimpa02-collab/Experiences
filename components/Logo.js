// Icona "Es" variante Rotta (02-design/icone/experiences-icon.svg)
export default function Logo({ size = 52 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label="Experiences">
      <rect width="180" height="180" rx="40" fill="#15233A" />
      <path d="M34 120 Q 90 20 146 70" fill="none" stroke="#F2A65A" strokeWidth="5" strokeDasharray="10 9" strokeLinecap="round" />
      <circle cx="146" cy="70" r="9" fill="#F2A65A" />
      <circle cx="34" cy="120" r="7" fill="#3DD6C4" />
      <text x="92" y="132" textAnchor="middle" fontFamily="var(--font-head)" fontWeight="700" fontSize="80" fill="#F4F1E8" letterSpacing="-3">Es</text>
    </svg>
  );
}
