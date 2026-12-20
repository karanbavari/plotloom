/** Plotloom logo mark: a paper "P" whose stem ends in a pen nib, with two loom threads across its bowl, on an indigo tile. */

/** Props of {@link PlotloomMark}. */
export interface PlotloomMarkProps {
  /** Square edge in pixels. */
  size: number
  /** Extra class for host layout. */
  className?: string | undefined
}

/** Palette fixed by the brand (Ink & Paper): indigo tile, paper letter, marigold threads. */
const TILE = '#2E2A6B'
const PAPER = '#FBF8F3'
const THREAD = '#F2A93B'

/**
 * Render the Plotloom mark. Decorative: hidden from the accessibility tree; the wordmark or the page title names the product.
 * @param props - requested size and optional class.
 * @returns the mark svg element.
 */
export function PlotloomMark({ size, className }: PlotloomMarkProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={TILE} />
      <path d="M10 7H14V21L12 26L10 21Z" fill={PAPER} />
      <path d="M12 20.4V24" stroke={TILE} strokeWidth="1" strokeLinecap="round" />
      <circle cx="12" cy="19.6" r="0.9" fill={TILE} />
      <path d="M14 8.75H18.5A5.25 5.25 0 0 1 18.5 19.25H14" stroke={PAPER} strokeWidth="3.5" />
      <path d="M15.2 12.6H20.8M15.2 15.4H20.8" stroke={THREAD} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
