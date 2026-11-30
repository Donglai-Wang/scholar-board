import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en'
import zh from './zh-CN'

const initial = localStorage.getItem('sb.locale') || (navigator.language.startsWith('zh') ? 'zh-CN' : 'en')

i18n.use(initReactI18next).init({
  resources: { 'zh-CN': { translation: zh }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'zh-CN',
  interpolation: { escapeValue: false },
  returnNull: false
})

export default i18n
