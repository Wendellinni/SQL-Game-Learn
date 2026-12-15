import type { SVGProps } from 'react'

/** Line icons in the house style: stroke, currentColor, decorative by default. */
function Icon({ size = 16, children, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  )
}

export const CheckIcon = (p: { size?: number }) => <Icon {...p} strokeWidth={2.6}><path d="M5 12l5 5 9-10" /></Icon>
export const BackIcon = (p: { size?: number }) => <Icon {...p}><path d="M15 18l-6-6 6-6" /></Icon>
export const LockIcon = (p: { size?: number }) => <Icon {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Icon>
export const ScrollIcon = (p: { size?: number }) => <Icon {...p}><path d="M4 4h16v16H4z" /><path d="M8 9h8M8 13h8M8 17h5" /></Icon>
export const SwordIcon = (p: { size?: number }) => <Icon {...p} strokeWidth={1.8}><path d="M4 20L14 10M14 4l6 6-4 4-6-6z" /><path d="M4 14l6 6" /></Icon>
export const DiamondIcon = (p: { size?: number }) => <Icon {...p}><path d="M12 3l9 9-9 9-9-9z" /></Icon>
export const DotIcon = (p: { size?: number }) => <Icon {...p}><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /></Icon>

/** The robed-mage sigil used for the mentor's portrait. */
export const MageSigil = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
    <path d="M12 2l3 7H9z" />
    <path d="M6 22c0-6 2-10 6-13 4 3 6 7 6 13z" />
    <path d="M9 15h6" />
  </svg>
)

/** Shield emblem for badge tiles. Colour comes from the tile (gold when earned, dim otherwise). */
export const BadgeEmblem = ({ size = 44 }: { size?: number }) => (
  <svg className="emblem" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
    <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" />
    <path d="M12 6l1.6 3.4 3.6.4-2.7 2.4.8 3.6L12 14l-3.3 1.8.8-3.6-2.7-2.4 3.6-.4z" />
  </svg>
)

/** Horned-helm sigil for boss portraits. */
export const BossSigil = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true">
    <path d="M3 3c0 4 2 6 5 6M21 3c0 4-2 6-5 6" />
    <path d="M6 10c0-3 3-5 6-5s6 2 6 5v6l-3 4H9l-3-4z" />
    <path d="M9 12h2M13 12h2M12 14v4" />
  </svg>
)
