import { Database, Info, Palette, Scale, Sparkles } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { InfoTip } from '../../components/kit'
import { useTranslation } from 'react-i18next'
import type { AppInfo, SecretsStatus } from '@shared/types'
import { Field, Page } from '../../components/Page'
import { Button, Dialog, Input, SectionLabel, Segmented } from '../../components/ui'
import { clearData } from '../../lib/db'
import { CATEGORY_WEIGHTS, SCALE, YEAR_PARTS } from '../../lib/grading'
import { useKV } from '../../lib/hooks'
import { useUI } from '../../lib/store'
import { startBlank, startDemo } from '../../lib/sync'
import { CanvasConnect } from './CanvasConnect'

function KeyField({ label, hint, source, onSave }: { label: string; hint: string; source: SecretsStatus['deepseek']; onSave: (v: string | null) => Promise<void> }): ReactNode {
  const { t } = useTranslation()
  const [v, setV] = useState('')
  return (
    <div className="py-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm">{label}</div>
          <div className="text-meta text-fg-3">{hint}</div>
        </div>
        <span className={source === 'none' ? 'text-meta text-bad' : 'text-meta text-fg-3'}>{t(`settings.keySource.${source}`)}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <Input type="password" value={v} onChange={(e) => setV(e.target.value)} placeholder={t('settings.keyPlaceholder')} />
        <Button
          disabled={!v.trim()}
          onClick={async () => {
            await onSave(v.trim())
            setV('')
          }}
        >
          {t('common.save')}
        </Button>
        {source === 'user' && (
          <Button variant="ghost" onClick={() => onSave(null)}>
            {t('settings.removeKey')}
          </Button>
        )}
      </div>
    </div>
  )
}

export function SettingsPage(): ReactNode {
  const { t } = useTranslation()
  const ui = useUI()
  const mode = useKV<string>('mode', '')
  const [status, setStatus] = useState<SecretsStatus | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [confirm, setConfirm] = useState<null | 'demo' | 'blank' | 'wipe'>(null)
  const [showCanvas, setShowCanvas] = useState(false)

  useEffect(() => {
    window.api.secrets.status().then(setStatus)
    window.api.app.info().then(setInfo)
  }, [])

  const doConfirm = async (): Promise<void> => {
    if (confirm === 'demo') await startDemo()
    if (confirm === 'blank') await startBlank()
    if (confirm === 'wipe') {
      await clearData(true)
      localStorage.clear()
      location.reload()
    }
    setConfirm(null)
    ui.go({ page: 'today' })
  }

  return (
    <Page width="read" title={t('nav.settings')}>
      <div className="space-y-10">
        <section>
          <SectionLabel icon={Database}>{t('settings.dataSource')}</SectionLabel>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Field label={t('settings.currentMode')} hint={t(`settings.modeHint.${mode || 'manual'}`)}>
              <span className="text-sm text-fg-2">{t(`settings.mode.${mode || 'manual'}`)}</span>
            </Field>
            <div className="py-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm">Canvas</div>
                  <div className="text-meta text-fg-3">{status?.hasCanvasToken ? t('settings.canvasConnected', { url: status.canvasUrl }) : t('settings.canvasNotConnected')}</div>
                </div>
                <div className="flex gap-2">
                  {status?.hasCanvasToken && (
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        setStatus(await window.api.secrets.set({ canvasToken: null }))
                      }}
                    >
                      {t('settings.disconnect')}
                    </Button>
                  )}
                  <Button onClick={() => setShowCanvas(!showCanvas)}>{status?.hasCanvasToken ? t('settings.reconnect') : t('canvas.connect')}</Button>
                </div>
              </div>
              {showCanvas && status && (
                <div className="mt-4">
                  <CanvasConnect
                    initialUrl={status.canvasUrl}
                    onDone={async () => {
                      setShowCanvas(false)
                      setStatus(await window.api.secrets.status())
                    }}
                  />
                </div>
              )}
            </div>
            <Field label={t('settings.useDemo')} hint={t('settings.useDemoHint')}>
              <Button onClick={() => setConfirm('demo')}>{t('settings.loadDemo')}</Button>
            </Field>
            <Field label={t('settings.useBlank')} hint={t('settings.useBlankHint')}>
              <Button onClick={() => setConfirm('blank')}>{t('settings.startBlank')}</Button>
            </Field>
          </div>
        </section>

        <section>
          <SectionLabel icon={Sparkles} action={<InfoTip text={t('settings.aiPrivacy')} />}>{t('settings.ai')}</SectionLabel>
          {status && (
            <div className="mt-1 divide-y divide-line border-y border-line">
              <KeyField label="DeepSeek" hint={t('settings.deepseekHint')} source={status.deepseek} onSave={async (v) => setStatus(await window.api.secrets.set({ deepseekKey: v }))} />
              <KeyField label={t('settings.zhipu')} hint={t('settings.zhipuHint')} source={status.zhipu} onSave={async (v) => setStatus(await window.api.secrets.set({ zhipuKey: v }))} />
            </div>
          )}
        </section>

        <section>
          <SectionLabel icon={Palette}>{t('settings.appearance')}</SectionLabel>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Field label={t('settings.theme')}>
              <Segmented
                value={ui.theme}
                onChange={ui.setTheme}
                items={[
                  { value: 'light', label: t('settings.themeLight') },
                  { value: 'dark', label: t('settings.themeDark') },
                  { value: 'system', label: t('settings.themeSystem') }
                ]}
              />
            </Field>
            <Field label={t('settings.language')}>
              <Segmented
                value={ui.locale}
                onChange={ui.setLocale}
                items={[
                  { value: 'zh-CN', label: '中文' },
                  { value: 'en', label: 'English' }
                ]}
              />
            </Field>
          </div>
        </section>

        <section>
          <SectionLabel icon={Scale} action={<InfoTip text={t('settings.truncateNote')} />}>{t('settings.rules')}</SectionLabel>
          <p className="mt-1 mb-3 text-sm text-fg-2">{t('settings.rulesIntro')}</p>
          <div className="grid grid-cols-2 gap-8">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-meta text-fg-3">
                  <th className="h-8 font-medium">%</th>
                  <th className="font-medium">{t('grades.letter')}</th>
                  <th className="text-right font-medium">{t('level.regular')}</th>
                  <th className="text-right font-medium">{t('level.honors')}</th>
                  <th className="text-right font-medium">AP</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {SCALE.map((r, i) => (
                  <tr key={r.letter} className="border-b border-line/60">
                    <td className="py-1 text-fg-2">
                      {r.min}
                      {i === 0 ? '–100' : `–${SCALE[i - 1].min - 1}`}
                    </td>
                    <td className="font-medium">{r.letter}</td>
                    {r.points.map((p, k) => (
                      <td key={k} className="text-right text-fg-2">
                        {p.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-6">
              <div>
                <div className="mb-1 text-meta font-medium text-fg-3">{t('settings.quarterWeights')}</div>
                {CATEGORY_WEIGHTS.map((c) => (
                  <div key={c.key} className="flex justify-between border-b border-line/60 py-1 text-sm">
                    <span className="text-fg-2">{t(`category.${c.key}`)}</span>
                    <span className="tabular">{c.weight}%</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1 text-meta font-medium text-fg-3">{t('settings.yearWeights')}</div>
                {YEAR_PARTS.map((p) => (
                  <div key={p.key} className="flex justify-between border-b border-line/60 py-1 text-sm">
                    <span className="text-fg-2">
                      {p.key} · {t(`grades.part.${p.key.slice(0, 1)}`)}
                    </span>
                    <span className="tabular">{p.weight}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <SectionLabel icon={Info}>{t('settings.about')}</SectionLabel>
          <div className="mt-1 divide-y divide-line border-y border-line">
            <Field label="Scholar Board" hint={t('settings.aboutHint')}>
              <span className="text-sm text-fg-3 tabular">
                v{info?.version}
                {info?.contestBuild ? ` · ${t('settings.contestBuild')}` : ''}
              </span>
            </Field>
            <Field label={t('settings.wipe')} hint={t('settings.wipeHint')}>
              <Button variant="danger" onClick={() => setConfirm('wipe')}>
                {t('settings.wipeButton')}
              </Button>
            </Field>
          </div>
        </section>
      </div>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm ? t(`settings.confirm.${confirm}.title`) : ''}
        width={420}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant={confirm === 'wipe' ? 'danger' : 'primary'} onClick={doConfirm}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-2">{confirm ? t(`settings.confirm.${confirm}.body`) : ''}</p>
      </Dialog>
    </Page>
  )
}
