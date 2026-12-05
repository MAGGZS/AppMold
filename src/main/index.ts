import { Menu, app } from 'electron'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { CATALOGO } from '../aparelhos/catalogo'
import { PROTOCOLO, lerPedido, pedidoVazio } from '../comum/linha-comando'
import { adicionarRecente } from '../comum/url'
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
  const ids = CATALOGO.map((a) => a.id)

  // appmold://open?url=... links. In dev the protocol points at electron.exe
  // plus the app folder, so only the packaged app registers itself.
  if (app.isPackaged) app.setAsDefaultProtocolClient(PROTOCOLO)

  app.on('second-instance', (_e, argv) => {
    if (!appmold?.win || appmold.win.isDestroyed()) return
    const pedido = lerPedido(argv, ids)
    if (pedidoVazio(pedido)) {
      appmold.win.show()
      appmold.win.focus()
      return
    }
    void appmold.aplicarPedido(pedido)
  })

  // No telemetry, no menu bar, no auto-updater.
  Menu.setApplicationMenu(null)

  app.whenReady().then(async () => {
    const pedido = lerPedido(process.argv, ids)
    appmold = new AppMold(join(__dirname, '../preload/index.js'))
    // The first launch applies the request before the window exists, so the
    // phone opens directly on the right device, orientation and page.
    if (pedido.aparelho) appmold.prefs.aparelhoId = pedido.aparelho
    if (pedido.rotacao) appmold.prefs.rotacao = pedido.rotacao
    if (pedido.url) {
      appmold.prefs.ultimaUrl = pedido.url
      appmold.prefs.recentes = adicionarRecente(appmold.prefs.recentes, pedido.url)
    }
    appmold.criar()
    // Exposed for Playwright end-to-end tests only.
    ;(globalThis as Record<string, unknown>).__appmold = appmold
    if (pedido.captura) {
      const ok = await appmold.capturarPara(pedido.captura, pedido.espera)
      if (pedido.sair) app.exit(ok ? 0 : 1)
    }
  })

  app.on('window-all-closed', () => app.quit())
}
