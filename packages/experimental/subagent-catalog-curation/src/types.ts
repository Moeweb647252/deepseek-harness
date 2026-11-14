/** Failure detail types of the subagent catalog curation Remote. */

import type { SessionId } from '@deepseek-ai/dsh-session/types'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The child is inside a turn, so hiding it would conceal live work from discovery. */
    'subagent-catalog-curation/child-running': { readonly childSessionId: SessionId }
  }
}
