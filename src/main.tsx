import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import './sky/sky.css'
import App from './App.tsx'
import { parseRoute, useSite } from './sky/site'

// a link straight to a project (or ?inside) skips the door
if (parseRoute(window.location.hash).kind !== 'none' || new URLSearchParams(window.location.search).has('inside')) {
  useSite.setState({ gate: 'open' })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
