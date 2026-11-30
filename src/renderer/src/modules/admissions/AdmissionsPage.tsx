import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Page } from '../../components/Page'
import { Tabs } from '../../components/ui'
import { gradeLevel } from '../../lib/admissions'
import { useUI } from '../../lib/store'
import { Essays } from './Essays'
import { Overview } from './Overview'
import { Profile } from './Profile'
import { Roadmap } from './Roadmap'
import { Schools } from './Schools'
import { useAdmissions } from './useAdmissions'

const VIEWS = ['overview', 'profile', 'schools', 'roadmap', 'essays'] as const
type View = (typeof VIEWS)[number]

export function AdmissionsPage({ view }: { view?: string }): ReactNode {
  const { t } = useTranslation()
  const { go } = useUI()
  const d = useAdmissions()
  const tab: View = VIEWS.includes(view as View) ? (view as View) : 'overview'

  return (
    <Page
      title={t('nav.admissions')}
      meta={d ? t('adm.meta', { year: d.profile.gradYear - 1, grade: gradeLevel(d.profile.gradYear) }) : undefined}
      tabs={
        <Tabs
          value={tab}
          onChange={(v) => go({ page: 'admissions', view: v })}
          items={[
            { value: 'overview', label: t('adm.tab.overview') },
            { value: 'profile', label: t('adm.tab.profile') },
            { value: 'schools', label: t('adm.tab.schools'), count: d?.schools.length },
            { value: 'roadmap', label: t('adm.tab.roadmap'), count: d?.milestones.filter((m) => !m.done).length },
            { value: 'essays', label: t('adm.tab.essays'), count: d?.essays.length }
          ]}
        />
      }
    >
      {!d ? null : tab === 'overview' ? (
        <Overview d={d} />
      ) : tab === 'profile' ? (
        <Profile d={d} />
      ) : tab === 'schools' ? (
        <Schools d={d} />
      ) : tab === 'roadmap' ? (
        <Roadmap d={d} />
      ) : (
        <Essays d={d} />
      )}
    </Page>
  )
}
