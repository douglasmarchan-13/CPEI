import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// En un <input type="number"> con foco, la rueda del mouse (o el touchpad al
// desplazar la hoja) suma o resta el "step" sin que nadie lo note: un fondo de
// $100 terminaba guardado como $99.98. Al girar la rueda encima, se le quita el
// foco y la página se desplaza normal sin tocar el valor.
document.addEventListener(
  'wheel',
  (e) => {
    const el = document.activeElement
    if (el instanceof HTMLInputElement && el.type === 'number' && el === e.target) el.blur()
  },
  { passive: true },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
