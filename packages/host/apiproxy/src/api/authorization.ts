/** Browser-safe authorization domain over `ctx.authorization` and credential records. */

import type { AuthorizationMethod, AuthorizationNotice, AuthorizationPrompt } from '@deepseek-ai/dsh-authorization/types'
import type { CredentialKey } from '@deepseek-ai/dsh-credentials/types'
import type { RpcError, RpcId, RpcRequest, RpcResponse } from './rpc.ts'

type AuthorizationPromptView = AuthorizationPrompt extends infer Prompt
  ? Prompt extends { signal?: AbortSignal } ? Omit<Prompt, 'signal'> : never
  : never

/** One authorization method and its value-free stored-record state. */
export interface AuthorizationEntryView {
  key: CredentialKey
  label: string
  methods: readonly AuthorizationMethod[]
  inFlight: boolean
  configured: boolean
  writable: boolean
}

/** Frames produced by one request-owned authorization attempt. */
export type AuthorizationFrame =
  | { type: 'authorization/notice'; notice: AuthorizationNotice }
  | { type: 'authorization/prompt'; prompt: AuthorizationPromptView }
  | { type: 'authorization/prompt-withdrawn'; promptRpcId: RpcId }
  | { type: 'authorization/settled'; status: 'authorized' | 'cancelled' }
  | { type: 'authorization/failed'; error: RpcError }

/** Response value for an answerable authorization prompt. */
export interface AuthorizationPromptResponse { answer: string }

/** Authorization-domain unary and request-scoped stream methods. */
export interface AuthorizationApi {
  list(request: RpcRequest<{}>): Promise<RpcResponse<{ entries: AuthorizationEntryView[] }>>
  cancel(request: RpcRequest<{ key: CredentialKey }>): Promise<RpcResponse<{}>>
  disconnect(request: RpcRequest<{ key: CredentialKey }>): Promise<RpcResponse<{}>>
  begin(
    request: RpcRequest<{ key: CredentialKey; method?: string }>,
    signal: AbortSignal,
  ): AsyncIterable<RpcRequest<AuthorizationFrame>>
}
