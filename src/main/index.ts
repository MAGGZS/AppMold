import { Menu, app } from 'electron'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { AppMold } from './appmold'

/** Windows display scale (1.25 = 125%) read from the registry, before Chromium starts. */
function fatorDpiWindows(): number | null {
  try {
    const saida = execFileSync('reg', ['query', 'HKCU\\Control Panel\\Desktop\\WindowMetrics', '/v', 'AppliedDPI'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 2000
    })
    const m = /AppliedDPI\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(saida)
    return m ? parseInt(m[1], 16) / 96 : null
  } catch {
    return null
  }
}

// With a fractional host scale (125%, 150%...) Chromium rounds the emulated
// viewport to whole physical pixels, so 393 CSS px becomes 393.6. Rendering
// the app at the nearest integer scale keeps innerWidth exact.
// Opt out with APPMOLD_DPI_NATIVO=1.
if (process.platform === 'win32' && process.env.APPMOLD_DPI_NATIVO !== '1') {
  const fator = fatorDpiWindows()
  if (fator && !Number.isInteger(fator)) app.commandLine.appendSwitch('force-device-scale-factor', String(Math.max(1, Math.round(fator))))
}

// Transparent frameless windows render more reliably without the GPU
// compositor quirks of some Windows drivers; keep hardware acceleration on
// unless the user opts out with APPMOLD_SEM_GPU=1.
if (process.env.APPMOLD_SEM_GPU === '1') app.disableHardwareAcceleration()

// Tests run against a throwaway profile.
if (process.env.APPMOLD_USER_DATA) app.setPath('userData', process.env.APPMOLD_USER_DATA)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let appmold: AppMold | null = null

  app.on('second-instance', () => {
    if (appmold?.win && !appmold.win.isDestroyed()) {
      appmold.win.show()
      appmold.win.focus()
    }
  })

  // No telemetry, no menu bar, no auto-updater.
  Menu.setApplicationMenu(null)

  app.whenReady().then(() => {
    appmold = new AppMold(join(__dirname, '../preload/index.js'))
    appmold.criar()
    // Exposed for Playwright end-to-end tests only.
    ;(globalThis as Record<string, unknown>).__appmold = appmold
  })

  app.on('window-all-closed', () => app.quit())
}
