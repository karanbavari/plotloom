/** Registers the `storyBible` dictionary namespace in the slot locale map. */
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { StoryBibleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Story Bible page and approval-queue copy. */
    storyBible: StoryBibleKey
  }
}
