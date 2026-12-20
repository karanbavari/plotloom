/** Story Bible UI configuration shared by the Host and browser faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Deployment settings the browser receives through its synced Config. */
export interface StoryBibleUiConfig {
  /** Milliseconds between approval-queue reads while the queue tab is visible. */
  queuePollMs: Volatile<number>
}
