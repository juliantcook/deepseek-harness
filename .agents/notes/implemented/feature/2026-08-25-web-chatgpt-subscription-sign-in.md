# Agent Note: Web-owned ChatGPT subscription sign-in

Status: implemented

English | [中文](2026-08-25-web-chatgpt-subscription-sign-in.zh.md)

## Problem

The pi-ai adapter could obtain and refresh a ChatGPT OAuth grant, but the Web Models surface could only configure API-key profiles. A Web user with a ChatGPT subscription therefore had no supported route to Codex without separately arranging credentials, and reusing the Codex CLI cache would have coupled the harness to another program's private storage and lifecycle.

## Decision

The Web bundle mounts the neutral authorization service and exposes its registered flows through a request-owned API proxy stream. The configurable-provider directory links `openai-codex` to its credential-record key; the Models page renders sign-in only from that metadata and remains protocol-neutral.

One browser request owns each attempt's notices and prompts. Prompt frames use the existing correlated response channel, while cancellation only stops an attempt the stream actually claimed. Started, settled, and credential-record events are forwarded to loopback Host downlinks so other local tabs refresh without joining or answering the owner's conversation; trusted-host connections receive no credential keys or sign-in activity. Secrets never appear in frames, logs, settings, or provider metadata.

The Models card pre-opens a tab from the click gesture, navigates it when the flow supplies a URL, and always renders the URL as a fallback. Successful authorization writes the provider profile automatically. Disconnect deletes only the harness-owned grant; the profile remains. Reloading or closing the initiating page cancels its process-local attempt.

## Alternatives considered

**Read the Codex CLI credential cache.** Rejected because the cache location, format, issuer state, and refresh locking belong to another application. Sharing it would make either application's sign-out and upgrades affect the other without an explicit harness lifecycle.

**Run `codex login` as a subprocess.** Rejected because terminal parsing cannot carry the neutral prompt vocabulary, prove which credential was committed, or provide browser-owned cancellation and cross-tab state.

**Put ChatGPT OAuth directly in the Models component.** Rejected because protocol exchange and token refresh already belong to the pi-ai flow. The UI renders authorization notices and prompts without knowing OAuth endpoints or grant fields.

**Remove the provider profile on disconnect.** Rejected because connection state and model configuration have separate lifecycles. Keeping the profile makes reconnect explicit and preserves model settings.

## Verification

The API proxy test exercises listing, notice and prompt streaming, correlated response, observed credential commit, redacted state, disconnect, and retained flow registration. The fixture client consumes the same authorization stream through its in-memory carrier. Models store and component tests cover the joined authorization directory alongside existing API-key providers. The assembled Web Models scenario checks that the real bundle contributes `openai-codex` to the provider picker.

## Consequences

ChatGPT subscribers can activate Codex from the Web UI without an OpenAI API key or Codex CLI dependency. The harness owns a separate renewable grant and its sign-out semantics. An authorization attempt remains process-local and page-owned, so navigation intentionally abandons it and requires a fresh attempt. Additional interactive providers can reuse the same API and card vocabulary by registering another flow and advertising its credential key.
