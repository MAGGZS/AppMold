import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'

const RAIZ = resolve(__dirname, '../..')
const PORTA = 5199
const PORTA_TARDIA = 5198

let perfil: string
let projeto: string
let servidor: ViteDevServer

async function abrirApp(): Promise<ElectronApplication> {
  const app = await electron.launch({ args: [RAIZ], cwd: RAIZ, env: { ...process.env, APPMOLD_USER_DATA: perfil } })
  await expect.poll(() => app.evaluate(() => (globalThis as any).__appmold?.safeAreaNativa !== null), { timeout: 20_000 }).toBe(true)
  return app
}

async function pagina(app: ElectronApplication, papel: string): Promise<Page> {
  await expect.poll(() => app.windows().some((p) => p.url().endsWith('#' + papel)), { timeout: 15_000 }).toBe(true)
  return app.windows().find((p) => p.url().endsWith('#' + papel))!
}

/** Runs JavaScript inside the emulated site. */
function noSite<T>(app: ElectronApplication, codigo: string): Promise<T> {
  return app.evaluate((_e, c) => (globalThis as any).__appmold.site.webContents.executeJavaScript(c), codigo) as Promise<T>
}

const diag = (app: ElectronApplication) => app.evaluate(() => (globalThis as any).__appmold.diagnostico())

/**
 * Captures the real window (desktopCapturer) and checks that the page paints
 * all the way to the right and bottom edges of the screen area.
 */
async function telaPreenchida(app: ElectronApplication): Promise<{ direita: boolean; base: boolean; escala: number }> {
  return app.evaluate(async ({ desktopCapturer }) => {
    const a = (globalThis as any).__appmold
    const b = a.win.getBounds()
    const t = a.layout.tela
    const fontes = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: b.width, height: b.height } })
    const img = fontes.find((f: any) => f.id === a.win.getMediaSourceId())!.thumbnail
    const { width } = img.getSize()
    const bmp = img.toBitmap()
    const magenta = (x: number, y: number) => {
      const i = (Math.round(y) * width + Math.round(x)) * 4 // BGRA
      return bmp[i] > 180 && bmp[i + 2] > 180 && bmp[i + 1] < 90
    }
    const meioY = t.y + t.height / 2
    return {
      direita: magenta(t.x + t.width - 4, meioY),
      base: magenta(t.x + t.width * 0.15, t.y + t.height - 4),
      escala: a.layout.escala
    }
  })
}

async function servidorVite(dir: string, porta: number): Promise<ViteDevServer> {
  const s = await createServer({ root: dir, configFile: false, logLevel: 'silent', server: { port: porta, strictPort: true, host: '127.0.0.1' } })
  await s.listen()
  return s
}

test.beforeAll(async () => {
  perfil = mkdtempSync(join(tmpdir(), 'appmold-e2e-'))
  projeto = mkdtempSync(join(tmpdir(), 'appmold-site-'))
  writeFileSync(
    join(projeto, 'index.html'),
    '<!doctype html><html style="background:#f0f"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body><h1 id="t">carregando</h1><script type="module" src="/main.js"></script></body></html>'
  )
  writeFileSync(join(projeto, 'main.js'), "document.getElementById('t').textContent = 'versao-1'\n")
  servidor = await servidorVite(projeto, PORTA)
})

test.afterAll(async () => {
  await servidor?.close()
  for (const d of [perfil, projeto]) {
    try {
      rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
    } catch {
      /* Chromium may still hold files for a moment on Windows */
    }
  }
})

test.describe.serial('AppMold', () => {
  let app: ElectronApplication

  test.afterAll(async () => {
    if (!app) return
    const pid = app.process().pid
    await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))])
    try {
      if (pid) process.kill(pid)
    } catch {
      /* already gone */
    }
  })

  test('1. abre só o iPhone 16, sem moldura do sistema, com o X fora do aparelho', async () => {
    app = await abrirApp()
    const info = await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0]
      return { resizable: w.isResizable(), topo: w.isAlwaysOnTop(), menu: w.isMenuBarVisible(), b: w.getBounds() }
    })
    expect(info.resizable).toBe(false)
    expect(info.topo).toBe(true)
    expect(info.menu).toBe(false)
    const d = await diag(app)
    expect(d.aparelho).toBe('iphone-16')
    expect(d.modo).toBe('inicio')

    const moldura = await pagina(app, 'moldura')
    await expect(moldura.getByTestId('moldura')).toBeVisible()
    await expect(moldura.locator('button:visible')).toHaveCount(1)
    const x = await moldura.getByTestId('fechar').boundingBox()
    const corpo = await app.evaluate(() => (globalThis as any).__appmold.layout.corpo)
    expect(x!.x + x!.width / 2).toBeGreaterThan(corpo.x + corpo.width - 4) // right of the body edge
    expect(x!.y + x!.height / 2).toBeLessThan(corpo.y + 4) // above the body top
    expect(await app.evaluate(() => (globalThis as any).__appmold.win.webContents.isDestroyed())).toBe(false)
  })

  test('3. digitar localhost:porta abre o site e o HMR atualiza a tela', async () => {
    const overlay = await pagina(app, 'overlay')
    const campo = overlay.getByTestId('endereco')
    await campo.fill('isso nao e url')
    await campo.press('Enter')
    await expect(overlay.getByTestId('erro-url')).not.toBeEmpty()

    await campo.fill(`localhost:${PORTA}`)
    await campo.press('Enter')
    await expect.poll(async () => (await diag(app)).modo, { timeout: 15_000 }).toBe('site')
    await expect.poll(() => noSite<string>(app, "document.getElementById('t')?.textContent"), { timeout: 15_000 }).toBe('versao-1')

    writeFileSync(join(projeto, 'main.js'), "document.getElementById('t').textContent = 'versao-2'\n")
    await expect.poll(() => noSite<string>(app, "document.getElementById('t')?.textContent"), { timeout: 15_000 }).toBe('versao-2')
  })

  test('4. métricas do iPhone 16 dentro do site', async () => {
    const m = await noSite<any>(
      app,
      `({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, coarse: matchMedia('(pointer: coarse)').matches,
         hover: matchMedia('(hover: none)').matches, ua: navigator.userAgent, plat: navigator.platform, touch: navigator.maxTouchPoints,
         safeTop: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top)'; document.body.append(d); const h = d.getBoundingClientRect().height; d.remove(); return h })() })`
    )
    expect(m.w).toBe(393)
    expect(m.h).toBe(852)
    expect(m.dpr).toBe(3)
    expect(m.coarse).toBe(true)
    expect(m.hover).toBe(true)
    expect(m.ua).toMatch(/iPhone; CPU iPhone OS/)
    expect(m.plat).toBe('iPhone')
    expect(m.touch).toBeGreaterThan(0)
    const nativa = await app.evaluate(() => (globalThis as any).__appmold.safeAreaNativa)
    if (nativa) expect(m.safeTop).toBe(59)
  })

  test('5. trocar para Galaxy S24 sem reiniciar', async () => {
    const antes = (await diag(app)).janela
    await app.evaluate(() => (globalThis as any).__appmold.trocarAparelho('galaxy-s24'))
    await expect.poll(() => noSite<number>(app, 'innerWidth'), { timeout: 15_000 }).toBe(360)
    const m = await noSite<any>(app, '({ h: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent, plat: navigator.userAgentData?.platform, mobile: navigator.userAgentData?.mobile })')
    expect(m.h).toBe(780)
    expect(m.dpr).toBe(3)
    expect(m.ua).toMatch(/Android/)
    expect(m.ua).toMatch(/Mobile Safari/)
    expect(m.plat).toBe('Android')
    expect(m.mobile).toBe(true)
    const d = await diag(app)
    expect(d.aparelho).toBe('galaxy-s24')
    expect(d.janela.height).not.toBe(antes.height)
  })

  test('6. girar inverte o viewport e a moldura', async () => {
    const antes = (await diag(app)).janela
    expect(antes.height).toBeGreaterThan(antes.width)
    await app.evaluate(() => (globalThis as any).__appmold.girar())
    await expect.poll(() => noSite<number>(app, 'innerWidth'), { timeout: 15_000 }).toBe(780)
    expect(await noSite<number>(app, 'innerHeight')).toBe(360)
    expect(await noSite<string>(app, 'screen.orientation.type')).toMatch(/landscape/)
    const d = await diag(app)
    expect(d.rotacao).toBe('paisagem')
    expect(d.janela.width).toBeGreaterThan(d.janela.height)
    // Back to portrait for the following tests.
    await app.evaluate(() => (globalThis as any).__appmold.girar())
    await expect.poll(() => noSite<number>(app, 'innerWidth'), { timeout: 15_000 }).toBe(360)
  })

  test('redimensionar pela lateral mantém a borda oposta e o viewport', async () => {
    const corpo = async () => {
      const m = await app.evaluate(() => {
        const a = (globalThis as any).__appmold
        const b = a.win.getBounds()
        return { x: b.x + a.layout.corpo.x, y: b.y + a.layout.corpo.y, w: a.layout.corpo.width, h: a.layout.corpo.height, e: a.layout.escala }
      })
      return m
    }
    const antes = await corpo()
    const redim = (fase: string, x: number, y: number) =>
      app.evaluate((_e, [f, x, y]) => (globalThis as any).__appmold.redimensionar(f, 'e', x, y), [fase, x, y] as const)
    await redim('inicio', 500, 500)
    await redim('mover', 460, 500)
    await redim('mover', 420, 500)
    await redim('fim', 400, 500)
    const depois = await corpo()
    expect(depois.e).toBeLessThan(antes.e)
    expect(Math.abs(depois.x - antes.x)).toBeLessThanOrEqual(1) // left edge stays put
    expect(depois.w).toBeLessThan(antes.w)
    expect(depois.w / depois.h).toBeCloseTo(antes.w / antes.h, 2)
    await expect.poll(() => noSite<number>(app, 'innerWidth'), { timeout: 10_000 }).toBe(360)
    expect(await app.evaluate(() => (globalThis as any).__appmold.prefs.escala)).toBe(depois.e)
    await expect.poll(() => telaPreenchida(app), { timeout: 5_000 }).toMatchObject({ direita: true, base: true })

    // Dragging far outward stops at 100%, where the page still fills the screen.
    await redim('inicio', 500, 500)
    await redim('mover', 1500, 500)
    await redim('fim', 1500, 500)
    expect(await app.evaluate(() => (globalThis as any).__appmold.layout.escala)).toBe(1)
    await expect.poll(() => telaPreenchida(app), { timeout: 5_000 }).toMatchObject({ direita: true, base: true, escala: 1 })
  })

  test('a página preenche a tela em toda escala e orientação', async () => {
    for (const rot of ['retrato', 'paisagem'] as const) {
      const atual = await app.evaluate(() => (globalThis as any).__appmold.prefs.rotacao)
      if (atual !== rot) await app.evaluate(() => (globalThis as any).__appmold.girar())
      for (const e of [1, 0.9, 0.8, 0.7, 0.6]) {
        await app.evaluate((_x, e) => (globalThis as any).__appmold.definirEscala(e), e)
        await expect.poll(() => telaPreenchida(app), { timeout: 5_000, message: `${rot} ${e}` }).toMatchObject({ direita: true, base: true })
      }
    }
    await app.evaluate(() => (globalThis as any).__appmold.girar())
    await expect.poll(() => noSite<number>(app, 'innerWidth'), { timeout: 10_000 }).toBe(360)
  })

  test('10. servidor parado mostra a tela de erro e reconecta sozinho', async () => {
    const overlay = await pagina(app, 'overlay')
    await app.evaluate((_e, url) => (globalThis as any).__appmold.navegar(url), `http://localhost:${PORTA_TARDIA}/`)
    await expect.poll(async () => (await diag(app)).modo, { timeout: 15_000 }).toBe('erro')
    await expect(overlay.getByTestId('titulo-erro')).toContainText(`localhost:${PORTA_TARDIA}`)
    await expect(overlay.getByTestId('motivo-erro')).toContainText('servidor local')
    await expect(overlay.getByTestId('auto-tentativa')).toContainText('Tentando')
    const tardio = await servidorVite(projeto, PORTA_TARDIA)
    try {
      await expect.poll(async () => (await diag(app)).modo, { timeout: 15_000 }).toBe('site')
    } finally {
      await tardio.close()
    }
    await app.evaluate((_e, url) => (globalThis as any).__appmold.navegar(url), `http://localhost:${PORTA}/`)
    await expect.poll(async () => (await diag(app)).modo, { timeout: 15_000 }).toBe('site')
  })

  test('8. fechar e abrir de novo restaura modelo, posição, escala e URL', async () => {
    await app.evaluate(() => (globalThis as any).__appmold.definirEscala(0.7))
    await app.evaluate(() => (globalThis as any).__appmold.win.setPosition(120, 40))
    await new Promise((r) => setTimeout(r, 600))
    const antes = await diag(app)
    const moldura = await pagina(app, 'moldura')
    const fechou = app.waitForEvent('close')
    // Criterion 1: the X closes the app (the click itself loses its page as the app quits).
    await moldura.getByTestId('fechar').click().catch(() => {})
    await fechou

    app = await abrirApp()
    const depois = await diag(app)
    expect(depois.aparelho).toBe('galaxy-s24')
    expect(depois.escala).toBe(0.7)
    expect(depois.janela.x).toBe(antes.janela.x)
    expect(depois.janela.y).toBe(antes.janela.y)
    await expect.poll(async () => (await diag(app)).url, { timeout: 15_000 }).toBe(`http://localhost:${PORTA}/`)
  })
})
