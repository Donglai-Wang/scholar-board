import type { LucideIcon } from 'lucide-react'
import { BookOpen, CircleDot, ClipboardCheck, Mail, PenLine, Send, Sun, Trophy, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Tag, type Tone } from '../../components/kit'
import { Icon, Tooltip } from '../../components/ui'
import type { Band, MilestoneKind, SchoolInfo } from '../../lib/db'
import { Check, Waves } from 'lucide-react'

export const BAND_TONE: Record<Band, Tone> = { reach: 'bad', target: 'warn', likely: 'ok' }

export function BandTag({ band, className }: { band: Band | null; className?: string }): ReactNode {
  const { t } = useTranslation()
  if (!band) return <span className="text-meta text-fg-3">—</span>
  return (
    <Tag tone={BAND_TONE[band]} className={className}>
      {t(`adm.band.${band}`)}
    </Tag>
  )
}

/** Data provenance as an icon: ✓ verified, ≈ AI estimate. */
export function SourceIcon({ info }: { info: SchoolInfo | null }): ReactNode {
  const { t } = useTranslation()
  if (!info) return <span className="text-meta text-fg-3">—</span>
  const verified = info.source === 'verified'
  return (
    <Tooltip label={verified ? t('adm.source.verified') : t('adm.source.ai', { year: info.asOf ?? '?' })}>
      <span className={verified ? 'text-ok' : 'text-fg-3'}>
        <Icon icon={verified ? Check : Waves} size={15} />
      </span>
    </Tooltip>
  )
}

export function SourceTag({ info }: { info: SchoolInfo | null }): ReactNode {
  const { t } = useTranslation()
  if (!info) return <span className="text-meta text-fg-3">{t('adm.source.none')}</span>
  return info.source === 'verified' ? (
    <Tag tone="ok" icon={Check}>
      {t('adm.source.verified')}
    </Tag>
  ) : (
    <Tag icon={Waves}>{t('adm.source.ai', { year: info.asOf ?? '?' })}</Tag>
  )
}

export const KIND_ICON: Record<MilestoneKind, LucideIcon> = {
  test: ClipboardCheck,
  course: BookOpen,
  activity: Users,
  competition: Trophy,
  summer: Sun,
  essay: PenLine,
  recommendation: Mail,
  application: Send,
  other: CircleDot
}

export function KindTag({ kind }: { kind: MilestoneKind }): ReactNode {
  const { t } = useTranslation()
  return (
    <Tag icon={KIND_ICON[kind]} tone={kind === 'application' ? 'accent' : 'neutral'}>
      {t(`adm.kind.${kind}`)}
    </Tag>
  )
}
