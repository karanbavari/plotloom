/** Decorative glyphs for the Story Bible sidebar row and the approval-queue guide entry. */
import { IconChecklistOutlineRegular, IconListPenOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { IconProps } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

/**
 * Render the Story Bible glyph at the size the sidebar asks for; the sidebar owns the row's accessible label.
 * @param props - the sidebar's icon share.
 * @returns decorative icon.
 */
export function StoryBibleIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return <IconListPenOutlineRegular size={size} />
}

/**
 * Render the approval-queue glyph for the right-Sidebar guide.
 * @param props - icon size and presentation props.
 * @returns decorative icon.
 */
export function ApprovalIcon(props: IconProps) {
  return <IconChecklistOutlineRegular {...props} />
}
