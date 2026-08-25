/** Authorization-domain wire schemas. */

import { z } from 'zod'
import type { AuthorizationEntryView, AuthorizationFrame, AuthorizationPromptResponse } from './authorization.ts'
import type { CredentialKey } from '@deepseek-ai/dsh-credentials/types'
import type { Wire } from './rpc.schema.ts'
import { rpcErrorSchema, rpcIdSchema } from './rpc.schema.ts'

/** Credential-record key accepted at the browser wire. */
export const credentialKeySchema = z.string()
  .regex(/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/)
  .transform(value => value as CredentialKey)

const methodSchema = z.object({ id: z.string().min(1), label: z.string().min(1) })
const noticeSchema = z.object({
  message: z.string(),
  url: z.url().optional(),
  code: z.string().optional(),
})
const promptSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), message: z.string(), placeholder: z.string().optional() }),
  z.object({ kind: z.literal('secret'), message: z.string(), placeholder: z.string().optional() }),
  z.object({
    kind: z.literal('select'),
    message: z.string(),
    options: z.array(z.object({ id: z.string(), label: z.string(), description: z.string().optional() })).min(1),
  }),
])

/** Empty authorization-directory request. */
export const authorizationListRequestSchema = z.object({})
/** Request addressing one authorization flow. */
export const authorizationKeyRequestSchema = z.object({ key: credentialKeySchema })
/** Request starting one authorization method. */
export const authorizationBeginRequestSchema = z.object({ key: credentialKeySchema, method: z.string().min(1).optional() })
/** Answer returned for one correlated authorization prompt. */
export const authorizationPromptResponseSchema = z.object({ answer: z.string() }) satisfies z.ZodType<Wire<AuthorizationPromptResponse>>

/** Value-free authorization-directory entry. */
export const authorizationEntryViewSchema = z.object({
  key: credentialKeySchema,
  label: z.string(),
  methods: z.array(methodSchema),
  inFlight: z.boolean(),
  configured: z.boolean(),
  writable: z.boolean(),
}) satisfies z.ZodType<Wire<AuthorizationEntryView>>
/** Authorization-directory response. */
export const authorizationListValueSchema = z.object({ entries: z.array(authorizationEntryViewSchema) })
/** Successful authorization mutation response. */
export const authorizationEmptyValueSchema = z.object({})

/** One frame in a request-owned authorization stream. */
export const authorizationFrameSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('authorization/notice'), notice: noticeSchema }),
  z.object({ type: z.literal('authorization/prompt'), prompt: promptSchema }),
  z.object({ type: z.literal('authorization/prompt-withdrawn'), promptRpcId: rpcIdSchema }),
  z.object({ type: z.literal('authorization/settled'), status: z.union([z.literal('authorized'), z.literal('cancelled')]) }),
  z.object({ type: z.literal('authorization/failed'), error: rpcErrorSchema }),
]) as unknown as z.ZodType<AuthorizationFrame>
