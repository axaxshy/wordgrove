import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = new URL('sw.js', document.baseURI)
    const scope = new URL('./', document.baseURI).pathname
    navigator.serviceWorker.register(swUrl, { scope }).catch((error) => {
      console.warn('Offline service worker registration failed:', error)
    })
  })
}
