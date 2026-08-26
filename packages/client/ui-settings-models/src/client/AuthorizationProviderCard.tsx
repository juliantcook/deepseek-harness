/** Interactive authorization card for provider-owned browser sign-in flows. */

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  AuthorizationEntryView, AuthorizationFrame, IApiClient, RpcId, SettingsNamespaceView,
} from '@deepseek-ai/dsh-api-remotes/client'
import type { ModelsSettingsStore } from './store.ts'
import type { en } from './locales.ts'
import styles from './ModelsSection.module.css'

/** Properties for one authorization-backed provider editor. */
export interface AuthorizationProviderCardProps {
  provider: string
  displayName: string
  settingsPath: readonly string[]
  namespace: SettingsNamespaceView
  authorization: AuthorizationEntryView
  profileConfigured: boolean
  api: Pick<IApiClient, 'authorization' | 'settings' | 'respond'>
  controller: ModelsSettingsStore
  readOnly: boolean
  t: (key: keyof typeof en) => string
  onClose(changed: boolean): void
}

interface PendingPrompt {
  rpcId: RpcId
  prompt: Extract<AuthorizationFrame, { type: 'authorization/prompt' }>['prompt']
}

/** Render and drive one request-scoped authorization conversation. */
export function AuthorizationProviderCard(props: AuthorizationProviderCardProps): ReactNode {
  const { authorization, api, controller, namespace, settingsPath, t } = props
  const [ownedBusy, setOwnedBusy] = useState(false)
  const [notice, setNotice] = useState<{ message: string; url?: string; code?: string }>()
  const [prompt, setPrompt] = useState<PendingPrompt>()
  const [answer, setAnswer] = useState('')
  const [failure, setFailure] = useState<string>()
  const cancellation = useRef<AbortController>()
  const busy = ownedBusy || authorization.inFlight

  useEffect(() => () => { cancellation.current?.abort() }, [])

  const activate = async (): Promise<void> => {
    if (!props.profileConfigured) {
      const response = await api.settings.mutate({
        ns: namespace.ns,
        expectedRevision: namespace.revision,
        ops: [{ op: 'set', path: [...settingsPath], value: {} }],
      })
      if (!response.result.ok) throw new Error(response.result.error.message)
    }
  }

  const begin = (): void => {
    setFailure(undefined)
    setNotice(undefined)
    setPrompt(undefined)
    setOwnedBusy(true)
    const popup = window.open('about:blank', '_blank')
    if (popup !== null) popup.opener = null
    const attemptController = new AbortController()
    cancellation.current = attemptController
    void (async () => {
      try {
        for await (const request of api.authorization.begin(
          { key: authorization.key }, attemptController.signal,
        )) {
          const frame = request.payload
          if (frame.type === 'authorization/notice') {
            setNotice(frame.notice)
            if (frame.notice.url !== undefined && popup !== null) {
              try { popup.location.href = frame.notice.url } catch { /* the fallback link remains visible */ }
            }
          } else if (frame.type === 'authorization/prompt') {
            setAnswer('')
            setPrompt({ rpcId: request.rpcId, prompt: frame.prompt })
          } else if (frame.type === 'authorization/prompt-withdrawn') {
            setPrompt(current => current?.rpcId === frame.promptRpcId ? undefined : current)
          } else if (frame.type === 'authorization/failed') {
            throw new Error(frame.error.message)
          } else if (frame.status === 'authorized') {
            try {
              await activate()
              await controller.load()
              props.onClose(true)
            } catch (error) {
              await controller.load()
              setFailure(error instanceof Error ? error.message : String(error))
            }
          }
        }
      } catch (error) {
        if (!attemptController.signal.aborted) setFailure(error instanceof Error ? error.message : String(error))
      } finally {
        popup?.close()
        cancellation.current = undefined
        setOwnedBusy(false)
      }
    })()
  }

  const answerPrompt = (): void => {
    if (prompt === undefined) return
    void api.respond({ type: 'client-response', rpcId: prompt.rpcId, result: { ok: true, value: { answer } } })
      .then((receipt) => {
        if (!receipt.accepted) throw new Error(t('authorizationAnswerExpired'))
        setPrompt(current => current?.rpcId === prompt.rpcId ? undefined : current)
      })
      .catch((error: unknown) => { setFailure(error instanceof Error ? error.message : String(error)) })
  }

  const cancel = (): void => {
    cancellation.current?.abort()
  }

  const disconnect = (): void => {
    setFailure(undefined)
    void api.authorization.disconnect({ key: authorization.key }).then(async (response) => {
      if (!response.result.ok) throw new Error(response.result.error.message)
      await controller.load()
      props.onClose(true)
    }).catch((error: unknown) => { setFailure(error instanceof Error ? error.message : String(error)) })
  }

  const retryActivation = (): void => {
    setFailure(undefined)
    void activate().then(async () => {
      await controller.load()
      props.onClose(true)
    }).catch((error: unknown) => { setFailure(error instanceof Error ? error.message : String(error)) })
  }

  return (
    <div className={styles['authorizationCard']}>
      <h3 className={styles['cardTitle']}>{props.displayName}</h3>
      <p className={styles['intro']}>{t('authorizationDescription')}</p>
      {notice === undefined ? null : (
        <div className={styles['authorizationNotice']} role="status">
          <span>{notice.message}</span>
          {notice.url === undefined ? null : <a href={notice.url} target="_blank" rel="noreferrer">{t('authorizationOpenLink')}</a>}
          {notice.code === undefined ? null : <code>{notice.code}</code>}
        </div>
      )}
      {prompt === undefined ? null : (
        <div className={styles['field']}>
          <label className={styles['fieldLabel']} htmlFor={`authorization-${props.provider}`}>{prompt.prompt.message}</label>
          {prompt.prompt.kind === 'select'
            ? (
              <select id={`authorization-${props.provider}`} className={styles['input']} value={answer} onChange={(event) => { setAnswer(event.target.value) }}>
                <option value="">{t('authorizationChoose')}</option>
                {prompt.prompt.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            )
            : (
              <input
                id={`authorization-${props.provider}`}
                className={styles['input']}
                type={prompt.prompt.kind === 'secret' ? 'password' : 'text'}
                placeholder={prompt.prompt.placeholder}
                value={answer}
                onChange={(event) => { setAnswer(event.target.value) }}
              />
            )}
          <button type="button" className={styles['primaryButton']} disabled={answer.length === 0} onClick={answerPrompt}>{t('authorizationContinue')}</button>
        </div>
      )}
      {failure === undefined ? null : <p className={styles['error']}>{failure}</p>}
      <div className={styles['cardActions']}>
        {ownedBusy
          ? <button type="button" className={styles['secondaryButton']} onClick={cancel}>{t('cancel')}</button>
          : authorization.inFlight
            ? <button type="button" className={styles['primaryButton']} disabled>{t('authorizationSignIn')}</button>
            : authorization.configured
              ? (
                <>
                  {!props.profileConfigured
                    ? <button type="button" className={styles['primaryButton']} disabled={props.readOnly} onClick={retryActivation}>{t('authorizationActivate')}</button>
                    : null}
                  <button type="button" className={styles['dangerButton']} disabled={!authorization.writable} onClick={disconnect}>{t('authorizationDisconnect')}</button>
                </>
              )
              : <button type="button" className={styles['primaryButton']} disabled={props.readOnly} onClick={begin}>{t('authorizationSignIn')}</button>}
        <button type="button" className={styles['secondaryButton']} disabled={busy} onClick={() => { props.onClose(false) }}>{t('close')}</button>
      </div>
    </div>
  )
}
