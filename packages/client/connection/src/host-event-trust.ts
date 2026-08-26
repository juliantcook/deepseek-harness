/** Per-connection confidentiality policy for Host event downlinks. */

import type { IncomingMessage } from 'node:http'
import type { HostFrame } from '@deepseek-ai/dsh-host-apiproxy/api'
import { isTrustedApiRequest } from './api-request-trust.ts'

/** Configuration-plane events that reveal credential keys or authorization activity. */
function isLoopbackHostEvent(event: string): boolean {
  return event.startsWith('authorization/') || event.startsWith('credentials/')
}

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
    || !isLoopbackHostEvent(frame.event)
    || isTrustedApiRequest(request, [])
}
