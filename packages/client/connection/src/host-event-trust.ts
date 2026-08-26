/** Per-connection confidentiality policy for Host event downlinks. */

import type { IncomingMessage } from 'node:http'
import type { HostFrame } from '@deepseek-ai/dsh-host-apiproxy/api'
import { isTrustedApiRequest } from './api-request-trust.ts'

/** Configuration-plane events that reveal credential keys or authorization activity. */
const LOOPBACK_HOST_EVENTS = new Set([
  'authorization/started',
  'authorization/settled',
  'credentials/record-updated',
])

/**
 * Decide whether one Host frame may reach this WebSocket request. Ordinary
 * events follow the trusted-host upgrade fence; configuration-plane events
 * require a loopback authority.
 * @param request - accepted WebSocket upgrade request.
 * @param frame - next Host stream frame.
 * @returns whether the frame may be sent on this connection.
 */
export function hostFrameVisible(request: IncomingMessage, frame: HostFrame): boolean {
  return frame.type !== 'host/remote-event'
    || !LOOPBACK_HOST_EVENTS.has(frame.event)
    || isTrustedApiRequest(request, [])
}
