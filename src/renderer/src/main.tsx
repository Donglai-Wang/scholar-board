import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import 'hos-font/Regular.css'
import 'hos-font/Medium.css'
import 'hos-font/Semibold.css'
import '@fontsource/noto-serif-sc/500.css'
import './styles/index.css'
import './styles/editor.css'
import './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initPlatform } from './lib/platform'

initPlatform()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
