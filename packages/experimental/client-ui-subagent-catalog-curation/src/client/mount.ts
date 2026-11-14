/** Mount the subagent catalog curation Remote for the plugin's lifetime. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type { TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol'

/** Registries available before this plugin mounts its Remote. */
export const inject = ['remote']

/**
 * Mount the curation Remote; the row control lives in `@deepseek-ai/dsh-client-ui-subagent`.
 * @param ctx - Client plugin context.
 * @param contribution - generated Remote descriptors supplied by the built entry.
 * @returns disposer unmounting the Remote.
 */
export async function mountCuration(ctx: Context, contribution: TypertRemoteContribution): Promise<() => Promise<void>> {
  return await ctx.remote.$mount(contribution)
}
