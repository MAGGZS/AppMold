import type { WebContents } from 'electron'
import type { Aparelho } from '../aparelhos/tipos'
import { userAgentDe } from '../aparelhos/catalogo'
import type { Layout } from '../comum/layout'

const CHROME_MAJOR = (process.versions.chrome ?? '130').split('.')[0]

export interface ResultadoEmulacao {
  /** True when Emulation.setSafeAreaInsetsOverride exists in this Chromium. */
  safeAreaNativa: boolean
}

function garantirDebugger(wc: WebContents): void {
  if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
}

async function cdp(wc: WebContents, metodo: string, params?: Record<string, unknown>): Promise<unknown> {
  garantirDebugger(wc)
  return wc.debugger.sendCommand(metodo, params)
}

export function userAgentDoAparelho(a: Aparelho): string {
  return userAgentDe(a, CHROME_MAJOR)
}

function metadataUA(a: Aparelho): Record<string, unknown> | undefined {
  if (!a.uaMetadata) return undefined // iOS Safari has no User-Agent Client Hints.
  const full = process.versions.chrome
  return {
    brands: [
      { brand: 'Chromium', version: CHROME_MAJOR },
      { brand: 'Google Chrome', version: CHROME_MAJOR },
      { brand: 'Not_A Brand', version: '24' }
    ],
    fullVersionList: [
      { brand: 'Chromium', version: full },
      { brand: 'Google Chrome', version: full },
      { brand: 'Not_A Brand', version: '24.0.0.0' }
    ],
    fullVersion: full,
    platform: a.uaMetadata.platform,
    platformVersion: a.uaMetadata.platformVersion,
    architecture: a.uaMetadata.architecture,
    model: a.uaMetadata.model,
    mobile: true,
    bitness: '64',
    wow64: false
  }
}

/**
 * Applies the device to a WebContents through the Chrome DevTools Protocol:
 * viewport + DPR, touch, user agent and safe areas. The window scale is
 * applied with the `scale` parameter, so the CSS viewport never changes.
 */
/** Viewport, DPR and window-zoom only. Cheap enough to call on every resize step. */
export async function aplicarMetricas(wc: WebContents, a: Aparelho, l: Layout): Promise<void> {
  const paisagem = l.rotacao === 'paisagem'
  await cdp(wc, 'Emulation.setDeviceMetricsOverride', {
    width: l.viewport.width,
    height: l.viewport.height,
    deviceScaleFactor: a.deviceScaleFactor,
    mobile: true,
    scale: l.tela.width / l.viewport.width,
    screenWidth: l.viewport.width,
    screenHeight: l.viewport.height,
    positionX: 0,
    positionY: 0,
    screenOrientation: paisagem ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 }
  })
}

export async function aplicarEmulacao(wc: WebContents, a: Aparelho, l: Layout): Promise<ResultadoEmulacao> {
  const ua = userAgentDoAparelho(a)
  wc.setUserAgent(ua)
  await aplicarMetricas(wc, a, l)
  await cdp(wc, 'Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await cdp(wc, 'Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
  await cdp(wc, 'Emulation.setUserAgentOverride', {
    userAgent: ua,
    platform: a.navigatorPlatform,
    acceptLanguage: 'pt-BR,pt;q=0.9,en;q=0.8',
    userAgentMetadata: metadataUA(a)
  })

  let safeAreaNativa = false
  try {
    const s = l.safeArea
    await cdp(wc, 'Emulation.setSafeAreaInsetsOverride', {
      insets: { top: s.top, topMax: s.top, left: s.left, leftMax: s.left, bottom: s.bottom, bottomMax: s.bottom, right: s.right, rightMax: s.right }
    })
    safeAreaNativa = true
  } catch {
    safeAreaNativa = false
  }
  return { safeAreaNativa }
}

/** CSS fallback: exposes the insets as custom properties the site can opt into. */
export function cssSafeArea(l: Layout): string {
  const s = l.safeArea
  return `:root{--safe-area-inset-top:${s.top}px;--safe-area-inset-right:${s.right}px;--safe-area-inset-bottom:${s.bottom}px;--safe-area-inset-left:${s.left}px;}`
}

/** PNG of the emulated screen at real resolution (viewport x DPR). */
export async function capturarTela(wc: WebContents, a: Aparelho, l: Layout): Promise<Buffer> {
  const r = (await cdp(wc, 'Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: l.viewport.width, height: l.viewport.height, scale: 1 }
  })) as { data: string }
  return Buffer.from(r.data, 'base64')
}

export function desligar(wc: WebContents): void {
  try {
    if (wc.debugger.isAttached()) wc.debugger.detach()
  } catch {
    /* already gone */
  }
}
