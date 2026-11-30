import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Input } from '../../components/ui'
import { errorText, AiError } from '../../lib/ai'
import { syncCanvas } from '../../lib/sync'
import { useUI } from '../../lib/store'

/** URL + token form with a step-by-step guide; tests, saves and runs the first sync. */
export function CanvasConnect({ initialUrl, onDone }: { initialUrl: string; onDone?: () => void }): ReactNode {
  const { t } = useTranslation()
  const { notify, setSyncing } = useUI()
  const [url, setUrl] = useState(initialUrl)
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'testing' | 'syncing'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const connect = async (): Promise<void> => {
    setError(null)
    setOk(null)
    setState('testing')
    const r = await window.api.canvas.test(url, token.trim())
    if (!r.ok) {
      setError(errorText(new AiError(r.error, r.message)))
      setState('idle')
      return
    }
    setOk(t('canvas.hello', { name: r.data.name }))
    await window.api.secrets.set({ canvasUrl: url, canvasToken: token.trim() })
    setState('syncing')
    setSyncing(true)
    try {
      const res = await syncCanvas()
      notify(t('canvas.synced', { courses: res.courses, tasks: res.tasks }))
      setToken('')
      onDone?.()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setState('idle')
      setSyncing(false)
    }
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-fg-2 marker:text-fg-3">
        <li>{t('canvas.step1')}</li>
        <li>{t('canvas.step2')}</li>
        <li>{t('canvas.step3')}</li>
        <li>{t('canvas.step4')}</li>
      </ol>
      <div className="space-y-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://canvas.example.edu" />
        <Input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={t('canvas.tokenPlaceholder')}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && token.trim() && connect()}
        />
      </div>
      <p className="text-meta text-fg-3">{t('canvas.privacy')}</p>
      {error && <p className="text-sm text-bad">{error}</p>}
      {ok && !error && <p className="text-sm text-ok">{ok}</p>}
      <Button variant="primary" onClick={connect} disabled={!token.trim() || !url.trim()} loading={state !== 'idle'}>
        {state === 'testing' ? t('canvas.testing') : state === 'syncing' ? t('canvas.syncing') : t('canvas.connect')}
      </Button>
    </div>
  )
}
