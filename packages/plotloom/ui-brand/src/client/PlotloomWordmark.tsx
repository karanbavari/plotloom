import css from './brand.module.css'

/** Product name, a proper noun shown identically in every locale. */
export const PRODUCT_NAME = 'Plotloom'

/**
 * Render the Plotloom wordmark in the brand display face.
 * @returns the wordmark element.
 */
export function PlotloomWordmark() {
  return <span className={css.wordmark}>{PRODUCT_NAME}</span>
}
