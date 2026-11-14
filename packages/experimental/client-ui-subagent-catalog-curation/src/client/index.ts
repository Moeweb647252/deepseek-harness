/** Bind generated Remote descriptors to the source-tested browser lifecycle. */
import type { Context } from '@deepseek-ai/cordis'
import remote from '@deepseek-ai/dsh-subagent-catalog-curation/remote'
import { mountCuration } from './mount.ts'
export { inject } from './mount.ts'

/**
 * Mount the subagent list removal control and its Remote.
 * @param ctx - Client plugin context.
 * @returns disposer for every contribution.
 */
export async function apply(ctx: Context): Promise<() => Promise<void>> {
  return await mountCuration(ctx, remote)
}
