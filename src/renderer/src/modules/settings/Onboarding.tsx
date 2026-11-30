import { ArrowLeft, Link2, PenLine, Sparkles } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { LucideIcon } from 'lucide-react'
import { Icon, Spinner } from '../../components/ui'
import { startBlank, startDemo } from '../../lib/sync'
import { CanvasConnect } from './CanvasConnect'

function Option({ icon, title, desc, tag, onClick, busy }: { icon: LucideIcon; title: string; desc: string; tag?: string; onClick: () => void; busy?: boolean }): ReactNode {
  return (
    <button onClick={onClick} className="flex w-full items-start gap-4 rounded-md border border-line bg-raised px-4 py-3.5 text-left transition-colors hover:border-line-strong hover:bg-hover">
      <span className="mt-0.5 text-fg-2">{busy ? <Spinner className="h-4 w-4" /> : <Icon icon={icon} />}</span>
      <span className="flex-1">
        <span className="flex items-center gap-2 text-sm font-medium">
          {title}
          {tag && <span className="text-meta font-normal text-accent">{tag}</span>}
        </span>
        <span className="mt-0.5 block text-sm text-fg-3">{desc}</span>
      </span>
    </button>
  )
}

/** First launch: pick demo data, Canvas, or a blank start. */
export function Onboarding(): ReactNode {
  const { t } = useTranslation()
  const [step, setStep] = useState<'choose' | 'canvas'>('choose')
  const [busy, setBusy] = useState<string | null>(null)
  const [url, setUrl] = useState('https://canvas.sna.edu.cn')

  useEffect(() => {
    window.api.secrets.status().then((s) => setUrl(s.canvasUrl))
  }, [])

  return (
    <div className="drag fixed inset-0 z-50 flex items-center justify-center bg-bg">
      <div className="no-drag w-[520px]">
        {step === 'choose' ? (
          <>
            <h1 className="font-serif text-h1 font-medium">{t('onboarding.title')}</h1>
            <p className="mt-2 mb-8 text-sm leading-relaxed text-fg-2">{t('onboarding.subtitle')}</p>
            <div className="space-y-2">
              <Option
                icon={Sparkles}
                title={t('onboarding.demo')}
                desc={t('onboarding.demoDesc')}
                tag={t('onboarding.recommended')}
                busy={busy === 'demo'}
                onClick={async () => {
                  setBusy('demo')
                  await startDemo()
                }}
              />
              <Option icon={Link2} title={t('onboarding.canvas')} desc={t('onboarding.canvasDesc')} onClick={() => setStep('canvas')} />
              <Option
                icon={PenLine}
                title={t('onboarding.blank')}
                desc={t('onboarding.blankDesc')}
                busy={busy === 'blank'}
                onClick={async () => {
                  setBusy('blank')
                  await startBlank()
                }}
              />
            </div>
            <p className="mt-6 text-meta text-fg-3">{t('onboarding.footer')}</p>
          </>
        ) : (
          <>
            <button onClick={() => setStep('choose')} className="mb-6 flex items-center gap-1.5 text-sm text-fg-3 hover:text-fg">
              <Icon icon={ArrowLeft} size={14} />
              {t('common.back')}
            </button>
            <h1 className="font-serif text-h1 font-medium">{t('onboarding.canvas')}</h1>
            <p className="mt-2 mb-6 text-sm text-fg-2">{t('onboarding.canvasIntro')}</p>
            <CanvasConnect initialUrl={url} />
          </>
        )}
      </div>
    </div>
  )
}
