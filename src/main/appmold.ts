import {
  BrowserWindow,
  ClipboardItem,
  WebContentsView,
  app,
  clipboard,
  ipcMain,
  nativeImage,
  screen,
  session,
  shell,
  type Input,
  type WebContents,
  type WebPreferences
} from 'electron'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { buscarAparelho, buscarCor } from '../aparelhos/catalogo'
import type { Aparelho } from '../aparelhos/tipos'
import { motivoErro } from '../comum/erros'
import type { Pedido } from '../comum/linha-comando'
import type { Animacao, EstadoTela, InfoErro, Modo, Papel, Preferencias } from '../comum/estado'
import { calcularLayout, escalaPorArrasto, escalaQueCabe, pontoClicavel, proximaEscala, type Borda, type Layout, type Rect } from '../comum/layout'
import { areaDoAparelho, limitarNaArea, manterCentro, restaurarPosicao, type Ponto } from '../comum/posicao'
import { adicionarRecente, esquemaPermitido, normalizarUrl, urlLocal } from '../comum/url'
import { aplicarEmulacao, aplicarMetricas, capturarTela, cssSafeArea, desligar } from './emulacao'
import { montarMenu } from './menu'
import { Persistencia } from './persistencia'

const PARTICAO = 'persist:moldura'
/** Window icon in dev; the packaged .exe carries its own icon. */
const ICONE_DEV = join(__dirname, '../../build/icon.png')
const TENTATIVA_INTERVALO = 2000
const TENTATIVA_JANELA = 60_000

type Acao =
  | { tipo: 'fechar' }
  | { tipo: 'abrir'; texto: string }
  | { tipo: 'removerRecente'; url: string }
  | { tipo: 'abrirBarra' }
  | { tipo: 'fecharBarra' }
  | { tipo: 'tentarDeNovo' }
  | { tipo: 'trocarEndereco' }
  | { tipo: 'menu' }
  | { tipo: 'topo' }
  | { tipo: 'animacaoFim' }
  | { tipo: 'redim'; fase: 'inicio' | 'mover' | 'fim'; borda: Borda; x: number; y: number }

const BORDAS: readonly Borda[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

/** Validates an IPC payload coming from a renderer. Returns null when malformed. */
function validarAcao(x: unknown): Acao | null {
  if (!x || typeof x !== 'object') return null
  const a = x as Record<string, unknown>
  switch (a.tipo) {
    case 'abrir':
      return typeof a.texto === 'string' && a.texto.length <= 4096 ? { tipo: 'abrir', texto: a.texto } : null
    case 'removerRecente':
      return typeof a.url === 'string' && a.url.length <= 4096 ? { tipo: 'removerRecente', url: a.url } : null
    case 'redim': {
      const fases = ['inicio', 'mover', 'fim']
      const ok =
        fases.includes(a.fase as string) &&
        BORDAS.includes(a.borda as Borda) &&
        typeof a.x === 'number' &&
        typeof a.y === 'number' &&
        Number.isFinite(a.x) &&
        Number.isFinite(a.y)
      return ok ? { tipo: 'redim', fase: a.fase as 'inicio' | 'mover' | 'fim', borda: a.borda as Borda, x: a.x as number, y: a.y as number } : null
    }
    case 'fechar':
    case 'abrirBarra':
    case 'fecharBarra':
    case 'tentarDeNovo':
    case 'trocarEndereco':
    case 'menu':
    case 'topo':
    case 'animacaoFim':
      return { tipo: a.tipo }
    default:
      return null
  }
}

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export class AppMold {
  readonly persistencia = new Persistencia()
  prefs: Preferencias
  win!: BrowserWindow
  site!: WebContentsView
  overlay!: WebContentsView
  status!: WebContentsView
  home!: WebContentsView

  aparelho!: Aparelho
  layout!: Layout
  modo: Modo = 'inicio'
  url: string | null = null
  carregando = false
  barraAberta = false
  erro: InfoErro | null = null
  corStatus: 'claro' | 'escuro' = 'claro'
  safeAreaNativa: boolean | null = null

  private readonly nossos = new Map<number, Papel>()
  private ignorandoMouse: boolean | null = null
  private emTransicao = false
  private viewsOcultas = false
  private fimAnimacao: (() => void) | null = null
  private timerTentativa: NodeJS.Timeout | null = null
  private timerMouse: NodeJS.Timeout | null = null
  private timerCor: NodeJS.Timeout | null = null
  private cssSafeAreaChave: string | null = null
  private gestoInicio: { x: number; y: number } | null = null
  private encerrado = false
  private redim: { borda: Borda; x0: number; y0: number; escala0: number; corpo0: Rect } | null = null
  private metricasEmVoo = false
  private metricasPendentes = false
  private emulacaoPronta: Promise<void> = Promise.resolve()

  constructor(private readonly preload: string) {
    this.prefs = this.persistencia.carregar()
  }

  // ---------- setup ----------

  criar(): void {
    this.aparelho = buscarAparelho(this.prefs.aparelhoId)
    const primaria = screen.getPrimaryDisplay().workArea
    const areas = screen.getAllDisplays().map((d) => d.workArea)

    // Scale: saved choice, but never larger than what fits the target display.
    const provisorio = calcularLayout(this.aparelho, 1, this.prefs.rotacao, this.prefsLayout())
    const salvaValida = this.prefs.posicao ? areaDoAparelho(provisorio, this.prefs.posicao, areas) : undefined
    const area = salvaValida ?? primaria
    const cabe = escalaQueCabe(this.aparelho, this.prefs.rotacao, area, this.prefsLayout())
    const escala = Math.min(this.prefs.escala ?? cabe, cabe)
    this.layout = calcularLayout(this.aparelho, escala, this.prefs.rotacao, this.prefsLayout())
    const pos = restaurarPosicao(this.layout, this.prefs.posicao, areas, primaria)

    const prefsMoldura: WebPreferences = {
      preload: this.preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false
    }

    this.win = new BrowserWindow({
      x: pos.x,
      y: pos.y,
      width: this.layout.janela.width,
      height: this.layout.janela.height,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      minimizable: true,
      alwaysOnTop: this.prefs.sempreNoTopo,
      backgroundColor: '#00000000',
      show: false,
      title: 'AppMold',
      autoHideMenuBar: true,
      thickFrame: false,
      roundedCorners: false,
      icon: existsSync(ICONE_DEV) ? ICONE_DEV : undefined,
      webPreferences: prefsMoldura
    })
    this.win.setMenu(null)
    this.registrar(this.win.webContents, 'moldura')

    this.site = new WebContentsView({
      webPreferences: {
        partition: PARTICAO,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
        spellcheck: false,
        backgroundThrottling: false
      }
    })
    this.site.setBackgroundColor('#ffffff')
    this.overlay = this.criarViewMoldura(prefsMoldura, 'overlay')
    this.status = this.criarViewMoldura(prefsMoldura, 'status')
    this.home = this.criarViewMoldura(prefsMoldura, 'home')

    const cv = this.win.contentView
    cv.addChildView(this.site)
    cv.addChildView(this.overlay)
    cv.addChildView(this.status)
    cv.addChildView(this.home)

    this.configurarSite()
    this.configurarJanela()
    this.configurarIpc()
    this.aplicarBounds()
    // CDP commands only answer once the view has a renderer: load a blank
    // page first, then emulate, then open the last URL.
    this.emulacaoPronta = this.site.webContents
      .loadURL('about:blank')
      .catch(() => {})
      .then(() => this.reemular())

    this.carregarPapel(this.win.webContents, 'moldura')
    this.win.once('ready-to-show', () => {
      this.win.showInactive()
      this.win.focus()
    })

    this.timerMouse = setInterval(() => this.atualizarCliqueAtravessa(), 30)
    this.timerCor = setInterval(() => void this.amostrarCorStatus(), 1200)

    if (this.prefs.ultimaUrl) this.navegar(this.prefs.ultimaUrl)
    this.atualizarVisibilidade()
  }

  private prefsLayout() {
    return { mostrarStatus: this.prefs.mostrarStatus, mostrarHome: this.prefs.mostrarHome }
  }

  private criarViewMoldura(webPreferences: WebPreferences, papel: Papel): WebContentsView {
    const v = new WebContentsView({ webPreferences })
    v.setBackgroundColor('#00000000')
    this.registrar(v.webContents, papel)
    this.carregarPapel(v.webContents, papel)
    return v
  }

  private carregarPapel(wc: WebContents, papel: Papel): void {
    const dev = process.env.ELECTRON_RENDERER_URL
    if (dev) void wc.loadURL(`${dev}#${papel}`)
    else void wc.loadFile(join(__dirname, '../renderer/index.html'), { hash: papel })
  }

  /** Locks down one of our own UI WebContents and wires shortcuts. */
  private registrar(wc: WebContents, papel: Papel): void {
    this.nossos.set(wc.id, papel)
    wc.setWindowOpenHandler(() => ({ action: 'deny' }))
    wc.on('will-navigate', (e) => e.preventDefault())
    wc.on('before-input-event', (e, input) => {
      if (this.tratarAtalho(input)) e.preventDefault()
    })
    wc.on('context-menu', () => this.abrirMenu())
    wc.once('destroyed', () => this.nossos.delete(wc.id))
  }

  private configurarJanela(): void {
    const win = this.win
    // Right-click on a drag region shows the Windows system menu; replace it with ours.
    win.on('system-context-menu', (e) => {
      e.preventDefault()
      this.abrirMenu()
    })
    win.on('move', () => this.salvarPosicao())
    win.on('close', () => this.salvarPosicao())
    win.on('closed', () => this.encerrar())
  }

  private configurarSite(): void {
    const wc = this.site.webContents
    const ses = session.fromPartition(PARTICAO)
    ses.setPermissionRequestHandler((_wc, permissao, cb) => cb(permissao === 'clipboard-sanitized-write'))
    ses.setPermissionCheckHandler((_wc, permissao) => permissao === 'clipboard-sanitized-write')

    wc.setWindowOpenHandler(({ url }) => {
      if (esquemaPermitido(url)) this.navegar(url)
      else this.abrirExterno(url)
      return { action: 'deny' }
    })
    wc.on('will-navigate', (e, url) => {
      if (!esquemaPermitido(url)) {
        e.preventDefault()
        this.abrirExterno(url)
      }
    })
    wc.on('will-redirect', (e, url) => {
      if (!esquemaPermitido(url)) e.preventDefault()
    })
    wc.on('did-start-loading', () => {
      this.carregando = true
      this.transmitir()
    })
    wc.on('did-stop-loading', () => {
      this.carregando = false
      this.transmitir()
    })
    wc.on('did-navigate', (_e, url, codigo) => {
      if (codigo <= 0) return // net error pages commit without an HTTP status
      this.pararTentativas()
      this.erro = null
      this.modo = 'site'
      this.registrarUrl(url)
      this.atualizarVisibilidade()
    })
    wc.on('did-navigate-in-page', (_e, url, principal) => {
      if (principal) this.registrarUrl(url)
    })
    wc.on('did-fail-load', (_e, codigo, descricao, urlFalha, principal) => {
      if (!principal || codigo === -3) return // -3 = ABORTED (user navigated away)
      this.mostrarErro(urlFalha || this.url || '', codigo, descricao)
    })
    wc.on('render-process-gone', (_e, d) => {
      if (d.reason !== 'clean-exit') this.mostrarErro(this.url ?? '', -1, `processo do site encerrou: ${d.reason}`)
    })
    wc.on('dom-ready', () => void this.injetarCssSafeArea())
    wc.on('before-input-event', (e, input) => {
      if (this.tratarAtalho(input)) e.preventDefault()
    })
    wc.on('context-menu', () => this.abrirMenu())
    wc.on('input-event', (_e, input) => this.gestoVoltar(input))
  }

  private configurarIpc(): void {
    ipcMain.handle('appmold:estado', (e) => {
      if (!this.nossos.has(e.sender.id)) return null
      return this.estadoTela()
    })
    ipcMain.handle('appmold:acao', async (e, bruto) => {
      if (!this.nossos.has(e.sender.id)) return { ok: false, erro: 'origem desconhecida' }
      const acao = validarAcao(bruto)
      if (!acao) return { ok: false, erro: 'ação inválida' }
      return this.executar(acao)
    })
  }

  private async executar(a: Acao): Promise<{ ok: boolean; erro?: string }> {
    switch (a.tipo) {
      case 'fechar':
        this.win.close()
        break
      case 'abrir': {
        const r = normalizarUrl(a.texto)
        if (!r.ok) return { ok: false, erro: r.erro }
        this.prefs.recentes = adicionarRecente(this.prefs.recentes, r.url)
        this.salvar()
        this.navegar(r.url)
        break
      }
      case 'removerRecente':
        this.prefs.recentes = this.prefs.recentes.filter((u) => u !== a.url)
        this.salvar()
        this.transmitir()
        break
      case 'abrirBarra':
        this.abrirBarra()
        break
      case 'fecharBarra':
        this.fecharBarra()
        break
      case 'tentarDeNovo':
        if (this.erro) this.navegar(this.erro.url)
        break
      case 'trocarEndereco':
        this.abrirBarra()
        break
      case 'menu':
        this.abrirMenu()
        break
      case 'topo':
        if (this.modo === 'site') {
          void this.site.webContents.executeJavaScript('window.scrollTo({top:0,behavior:"smooth"})', true).catch(() => {})
        }
        break
      case 'animacaoFim':
        this.fimAnimacao?.()
        break
      case 'redim':
        this.redimensionar(a.fase, a.borda, a.x, a.y)
        break
    }
    return { ok: true }
  }

  // ---------- state broadcast ----------

  estadoTela(): EstadoTela {
    return {
      aparelho: this.aparelho,
      cor: buscarCor(this.aparelho, this.prefs.cores[this.aparelho.id]),
      layout: this.layout,
      modo: this.modo,
      url: this.url,
      carregando: this.carregando,
      barraAberta: this.barraAberta,
      erro: this.erro,
      recentes: this.prefs.recentes,
      mostrarStatus: this.prefs.mostrarStatus,
      corStatus: this.barraAberta ? 'claro' : this.modo === 'site' ? this.corStatus : this.modo === 'erro' ? 'escuro' : 'claro'
    }
  }

  private transmitir(): void {
    const estado = this.estadoTela()
    for (const wc of this.wcsNossos()) wc.send('appmold:estado', estado)
  }

  private wcsNossos(): WebContents[] {
    if (this.encerrado || this.win.isDestroyed()) return []
    const lista: WebContents[] = []
    for (const v of [this.win, this.overlay, this.status, this.home]) {
      const wc = v.webContents
      if (wc && !wc.isDestroyed()) lista.push(wc)
    }
    return lista
  }

  // ---------- geometry ----------

  private aplicarBounds(): void {
    const l = this.layout
    const rel = (r: Rect): Rect => ({ x: r.x, y: r.y, width: r.width, height: r.height })
    this.site.setBounds(rel(l.tela))
    this.site.setBorderRadius(Math.round(l.raioTela))
    this.overlay.setBounds(rel(l.tela))
    this.overlay.setBorderRadius(Math.round(l.raioTela))
    if (l.status) this.status.setBounds(rel(l.status))
    if (l.home) this.home.setBounds(rel(l.home))
    this.atualizarVisibilidade()
  }

  private atualizarVisibilidade(): void {
    if (this.encerrado || this.win.isDestroyed()) return
    const l = this.layout
    const ocultas = this.viewsOcultas
    const overlayVisivel = this.modo !== 'site' || this.barraAberta
    this.site.setVisible(!ocultas && this.modo === 'site')
    this.overlay.setVisible(!ocultas && overlayVisivel)
    this.status.setVisible(!ocultas && !!l.status)
    this.home.setVisible(!ocultas && !!l.home)
    if (overlayVisivel && !ocultas) this.overlay.webContents.focus()
    else if (this.modo === 'site' && !ocultas) this.site.webContents.focus()
    this.transmitir()
  }

  /** Re-applies CDP emulation for the current device, scale and orientation. */
  private async reemular(): Promise<void> {
    try {
      const r = await aplicarEmulacao(this.site.webContents, this.aparelho, this.layout)
      this.safeAreaNativa = r.safeAreaNativa
      await this.injetarCssSafeArea()
    } catch (e) {
      console.error('[AppMold] falha na emulação:', e)
    }
  }

  private async injetarCssSafeArea(): Promise<void> {
    const wc = this.site.webContents
    if (this.cssSafeAreaChave) {
      await wc.removeInsertedCSS(this.cssSafeAreaChave).catch(() => {})
      this.cssSafeAreaChave = null
    }
    if (this.prefs.safeAreaCss && this.modo === 'site') {
      this.cssSafeAreaChave = await wc.insertCSS(cssSafeArea(this.layout)).catch(() => null)
    }
  }

  /** Replaces the layout keeping the body center fixed on screen. */
  private async trocarLayout(novo: Layout): Promise<void> {
    const antigo = this.layout
    const b = this.win.getBounds()
    let pos: Ponto = manterCentro(antigo, { x: b.x, y: b.y }, novo)
    const area = screen.getDisplayMatching({ ...b }).workArea
    pos = limitarNaArea(novo, pos, area)
    this.layout = novo
    this.transmitir()
    this.win.setBounds({ x: pos.x, y: pos.y, width: novo.janela.width, height: novo.janela.height })
    this.aplicarBounds()
    await this.reemular()
    this.salvarPosicao()
  }

  private atualizarCliqueAtravessa(): void {
    if (!this.win || this.win.isDestroyed() || !this.win.isVisible()) return
    if (this.redim) return // the body shrinks under the cursor while resizing
    const p = screen.getCursorScreenPoint()
    const b = this.win.getBounds()
    const clicavel = pontoClicavel(this.layout, p.x - b.x, p.y - b.y)
    const ignorar = !clicavel
    if (ignorar !== this.ignorandoMouse) {
      this.ignorandoMouse = ignorar
      this.win.setIgnoreMouseEvents(ignorar, { forward: true })
    }
  }

  // ---------- navigation ----------

  navegar(url: string): void {
    if (!esquemaPermitido(url)) return
    this.barraAberta = false
    this.url = url
    if (this.erro && this.erro.url !== url) {
      this.pararTentativas()
      this.erro = null
    }
    this.carregando = true
    this.transmitir()
    void this.emulacaoPronta.then(() =>
      this.site.webContents.loadURL(url).catch(() => {
        /* did-fail-load reports the error */
      })
    )
    this.atualizarVisibilidade()
  }

  private registrarUrl(url: string): void {
    this.url = url
    this.prefs.ultimaUrl = url
    this.salvar()
    this.transmitir()
  }

  private mostrarErro(url: string, codigo: number, descricao: string): void {
    const local = urlLocal(url)
    const anterior = this.erro && this.erro.url === url ? this.erro.tentandoAte : null
    const tentandoAte = local ? (anterior ?? Date.now() + TENTATIVA_JANELA) : null
    this.erro = { url, codigo, local, motivo: motivoErro(codigo, descricao, local), tentandoAte }
    this.modo = 'erro'
    this.url = url
    this.carregando = false
    if (tentandoAte && Date.now() < tentandoAte) {
      this.agendarTentativa(url)
    } else if (this.erro) {
      this.erro.tentandoAte = null
    }
    this.atualizarVisibilidade()
  }

  private agendarTentativa(url: string): void {
    if (this.timerTentativa) clearTimeout(this.timerTentativa)
    this.timerTentativa = setTimeout(() => {
      this.timerTentativa = null
      if (this.modo !== 'erro' || !this.erro || this.erro.url !== url) return
      this.site.webContents.loadURL(url).catch(() => {})
    }, TENTATIVA_INTERVALO)
  }

  private pararTentativas(): void {
    if (this.timerTentativa) clearTimeout(this.timerTentativa)
    this.timerTentativa = null
  }

  private abrirExterno(url: string): void {
    // Only hand mail and phone links to the OS; every other scheme is ignored.
    try {
      const p = new URL(url).protocol
      if (p === 'mailto:' || p === 'tel:') void shell.openExternal(url)
    } catch {
      /* ignore malformed */
    }
  }

  abrirBarra(): void {
    if (this.emTransicao) return
    this.barraAberta = true
    this.atualizarVisibilidade()
  }

  fecharBarra(): void {
    if (!this.barraAberta) return
    this.barraAberta = false
    this.atualizarVisibilidade()
  }

  voltar(): void {
    const h = this.site.webContents.navigationHistory
    if (h.canGoBack()) h.goBack()
  }

  avancar(): void {
    const h = this.site.webContents.navigationHistory
    if (h.canGoForward()) h.goForward()
  }

  recarregar(semCache = false): void {
    if (this.modo === 'erro' && this.erro) return this.navegar(this.erro.url)
    if (!this.url) return
    if (semCache) this.site.webContents.reloadIgnoringCache()
    else this.site.webContents.reload()
  }

  /** iOS-style back gesture: press near the left edge and drag right. */
  private gestoVoltar(input: { type: string; x?: number; y?: number }): void {
    const m = input
    if (typeof m.x !== 'number' || typeof m.y !== 'number') return
    const borda = 18 * this.layout.escala
    if (input.type === 'mouseDown' && m.x <= borda) this.gestoInicio = { x: m.x, y: m.y }
    else if (input.type === 'mouseUp' && this.gestoInicio) {
      const dx = m.x - this.gestoInicio.x
      const dy = Math.abs(m.y - this.gestoInicio.y)
      this.gestoInicio = null
      if (dx > 80 * this.layout.escala && dy < dx) this.voltar()
    }
  }

  // ---------- device, scale, rotation ----------

  private async capturarParaTransicao(): Promise<string | null> {
    try {
      const alvo = this.overlay.getVisible() ? this.overlay : this.site.getVisible() ? this.site : null
      if (!alvo) return null
      const img = await alvo.webContents.capturePage()
      return img.isEmpty() ? null : img.toDataURL()
    } catch {
      return null
    }
  }

  private animar(anim: Animacao & { imagem?: string | null }): Promise<void> {
    return new Promise((resolve) => {
      const t = setTimeout(done, anim.duracao + 400)
      function done() {
        clearTimeout(t)
        resolve()
      }
      this.fimAnimacao = () => {
        this.fimAnimacao = null
        done()
      }
      this.win.webContents.send('appmold:animar', anim)
    })
  }

  private ocultarViews(ocultar: boolean): void {
    this.viewsOcultas = ocultar
    this.atualizarVisibilidade()
  }

  async trocarAparelho(id: string): Promise<void> {
    if (this.emTransicao || id === this.aparelho.id) return
    this.emTransicao = true
    try {
      const imagem = await this.capturarParaTransicao()
      this.ocultarViews(true)
      await this.animar({ tipo: 'sumir', duracao: 120, imagem })
      this.aparelho = buscarAparelho(id)
      this.prefs.aparelhoId = this.aparelho.id
      const area = screen.getDisplayMatching(this.win.getBounds()).workArea
      const cabe = escalaQueCabe(this.aparelho, this.prefs.rotacao, area, this.prefsLayout())
      const escala = Math.min(this.prefs.escala ?? cabe, cabe)
      await this.trocarLayout(calcularLayout(this.aparelho, escala, this.prefs.rotacao, this.prefsLayout()))
      this.salvar()
      if (this.modo === 'site') this.site.webContents.reload()
      await this.animar({ tipo: 'aparecer', duracao: 160 })
    } finally {
      this.ocultarViews(false)
      this.emTransicao = false
    }
  }

  trocarCor(corId: string): void {
    if (!this.aparelho.moldura.cores.some((c) => c.id === corId)) return
    this.prefs.cores[this.aparelho.id] = corId
    this.salvar()
    this.transmitir()
  }

  async girar(): Promise<void> {
    if (this.emTransicao) return
    this.emTransicao = true
    try {
      const de = this.prefs.rotacao === 'paisagem' ? -90 : 0
      const novaRot = this.prefs.rotacao === 'paisagem' ? 'retrato' : 'paisagem'
      const novo = calcularLayout(this.aparelho, this.layout.escala, novaRot, this.prefsLayout())
      const imagem = await this.capturarParaTransicao()
      this.ocultarViews(true)

      // Grow the window to a square around the body center so the rotating
      // frame is never clipped, then animate, then shrink to the final size.
      const b = this.win.getBounds()
      const lado = Math.max(this.layout.janela.width, this.layout.janela.height, novo.janela.width, novo.janela.height)
      const cx = b.x + b.width / 2
      const cy = b.y + b.height / 2
      this.win.setBounds({ x: Math.round(cx - lado / 2), y: Math.round(cy - lado / 2), width: lado, height: lado })
      await this.animar({ tipo: 'girar', de, para: novaRot === 'paisagem' ? -90 : 0, duracao: 300, imagem })

      this.prefs.rotacao = novaRot
      const antigo = this.layout
      this.layout = novo
      const pos = limitarNaArea(
        novo,
        { x: Math.round(cx - novo.janela.width / 2), y: Math.round(cy - novo.janela.height / 2) },
        screen.getDisplayNearestPoint({ x: Math.round(cx), y: Math.round(cy) }).workArea
      )
      void antigo
      this.transmitir()
      this.win.setBounds({ x: pos.x, y: pos.y, width: novo.janela.width, height: novo.janela.height })
      this.aplicarBounds()
      await this.reemular()
      await esperar(60)
      this.salvar()
      this.salvarPosicao()
    } finally {
      this.ocultarViews(false)
      this.emTransicao = false
    }
  }

  async definirEscala(escala: number | 'auto'): Promise<void> {
    if (this.emTransicao) return
    const area = screen.getDisplayMatching(this.win.getBounds()).workArea
    const cabe = escalaQueCabe(this.aparelho, this.prefs.rotacao, area, this.prefsLayout())
    const alvo = escala === 'auto' ? cabe : escala
    this.prefs.escala = escala === 'auto' ? null : alvo
    this.salvar()
    if (Math.abs(alvo - this.layout.escala) < 0.001) return
    await this.trocarLayout(calcularLayout(this.aparelho, alvo, this.prefs.rotacao, this.prefsLayout()))
  }

  /**
   * Free resize by dragging a frame edge. The opposite edge stays put, the
   * aspect ratio is kept and the CSS viewport never changes.
   */
  redimensionar(fase: 'inicio' | 'mover' | 'fim', borda: Borda, x: number, y: number): void {
    if (fase === 'inicio') {
      if (this.emTransicao) return
      const b = this.win.getBounds()
      const c = this.layout.corpo
      this.redim = { borda, x0: x, y0: y, escala0: this.layout.escala, corpo0: { x: b.x + c.x, y: b.y + c.y, width: c.width, height: c.height } }
      if (this.ignorandoMouse !== false) {
        this.ignorandoMouse = false
        this.win.setIgnoreMouseEvents(false)
      }
      return
    }
    const r = this.redim
    if (!r) return
    const escala = escalaPorArrasto(r.escala0, r.corpo0, r.borda, x - r.x0, y - r.y0)
    if (Math.abs(escala - this.layout.escala) >= 0.002) {
      const novo = calcularLayout(this.aparelho, escala, this.prefs.rotacao, this.prefsLayout())
      const c0 = r.corpo0
      const corpoX = r.borda.includes('e') ? c0.x : r.borda.includes('w') ? c0.x + c0.width - novo.corpo.width : c0.x + (c0.width - novo.corpo.width) / 2
      const corpoY = r.borda.includes('s') ? c0.y : r.borda.includes('n') ? c0.y + c0.height - novo.corpo.height : c0.y + (c0.height - novo.corpo.height) / 2
      this.layout = novo
      this.transmitir()
      this.win.setBounds({
        x: Math.round(corpoX - novo.corpo.x),
        y: Math.round(corpoY - novo.corpo.y),
        width: novo.janela.width,
        height: novo.janela.height
      })
      this.aplicarBounds()
      void this.atualizarMetricas()
    }
    if (fase === 'fim') {
      this.redim = null
      this.prefs.escala = this.layout.escala
      this.salvar()
      void this.reemular()
      this.salvarPosicao()
    }
  }

  /** Coalesces metric updates so a fast drag never queues up CDP calls. */
  private async atualizarMetricas(): Promise<void> {
    if (this.metricasEmVoo) {
      this.metricasPendentes = true
      return
    }
    this.metricasEmVoo = true
    try {
      do {
        this.metricasPendentes = false
        await aplicarMetricas(this.site.webContents, this.aparelho, this.layout).catch(() => {})
      } while (this.metricasPendentes)
    } finally {
      this.metricasEmVoo = false
    }
  }

  mudarEscala(direcao: 1 | -1): void {
    void this.definirEscala(proximaEscala(this.layout.escala, direcao))
  }

  async alternarPreferencia(chave: 'mostrarStatus' | 'mostrarHome' | 'safeAreaCss' | 'sempreNoTopo'): Promise<void> {
    this.prefs[chave] = !this.prefs[chave]
    this.salvar()
    if (chave === 'sempreNoTopo') {
      this.win.setAlwaysOnTop(this.prefs.sempreNoTopo)
    } else if (chave === 'safeAreaCss') {
      await this.injetarCssSafeArea()
    } else {
      this.layout = calcularLayout(this.aparelho, this.layout.escala, this.prefs.rotacao, this.prefsLayout())
      this.aplicarBounds()
    }
    this.transmitir()
  }

  // ---------- tools ----------

  abrirDevTools(): void {
    const wc = this.site.webContents
    if (wc.isDevToolsOpened()) wc.closeDevTools()
    else wc.openDevTools({ mode: 'detach', activate: true })
  }

  /** Screen only, at real resolution (viewport x DPR). */
  private async gerarPng(): Promise<Buffer> {
    let png = await capturarTela(this.site.webContents, this.aparelho, this.layout)
    let img = nativeImage.createFromBuffer(png)
    const w = Math.round(this.layout.viewport.width * this.aparelho.deviceScaleFactor)
    const h = Math.round(this.layout.viewport.height * this.aparelho.deviceScaleFactor)
    const s = img.getSize()
    if (s.width !== w || s.height !== h) {
      img = img.resize({ width: w, height: h, quality: 'best' })
      png = img.toPNG()
    }
    return png
  }

  // ---------- command line / appmold:// ----------

  /** Applies a request that arrived after the window exists (second launch or link). */
  async aplicarPedido(p: Pedido): Promise<void> {
    if (this.win.isMinimized()) this.win.restore()
    this.win.show()
    this.win.focus()
    if (p.aparelho && p.aparelho !== this.aparelho.id) await this.trocarAparelho(p.aparelho)
    if (p.rotacao && p.rotacao !== this.prefs.rotacao) await this.girar()
    if (p.url) {
      this.prefs.recentes = adicionarRecente(this.prefs.recentes, p.url)
      this.salvar()
      this.navegar(p.url)
    }
    if (p.captura) await this.capturarPara(p.captura, p.espera)
  }

  /**
   * Waits for the page to finish loading, then writes the screen to `destino`.
   * On failure writes `<destino>.error.txt` instead, so a caller can poll for
   * either file. Returns true on success.
   */
  async capturarPara(destino: string, espera = 800): Promise<boolean> {
    const erroArq = `${destino}.error.txt`
    rmSync(erroArq, { force: true })
    const limite = Date.now() + 30_000
    while (Date.now() < limite && (this.carregando || this.modo !== 'site')) {
      await new Promise((r) => setTimeout(r, 200))
    }
    try {
      if (this.modo !== 'site') throw new Error(this.erro ? `${this.erro.motivo}: ${this.erro.url}` : 'Nenhum site aberto.')
      await new Promise((r) => setTimeout(r, espera))
      const png = await this.gerarPng()
      mkdirSync(dirname(destino), { recursive: true })
      const tmp = `${destino}.tmp`
      writeFileSync(tmp, png)
      renameSync(tmp, destino)
      return true
    } catch (e) {
      try {
        mkdirSync(dirname(destino), { recursive: true })
        writeFileSync(erroArq, String(e instanceof Error ? e.message : e))
      } catch {}
      return false
    }
  }

  async tirarPrint(): Promise<string | null> {
    if (this.modo !== 'site') return null
    try {
      const png = await this.gerarPng()
      const pasta = join(app.getPath('pictures'), 'AppMold')
      mkdirSync(pasta, { recursive: true })
      const carimbo = new Date().toISOString().replace(/[:T]/g, '-').replace(/\..+/, '')
      const arquivo = join(pasta, `AppMold-${this.aparelho.id}-${carimbo}.png`)
      writeFileSync(arquivo, png)
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]).catch((e) => console.error('[AppMold] clipboard:', e))
      this.win.webContents.send('appmold:flash')
      return arquivo
    } catch (e) {
      console.error('[AppMold] falha no print:', e)
      return null
    }
  }

  async limparDados(): Promise<void> {
    const ses = session.fromPartition(PARTICAO)
    await ses.clearStorageData()
    await ses.clearCache()
    await ses.clearAuthCache()
    if (this.url) this.recarregar(true)
  }

  abrirMenu(): void {
    if (!this.win || this.win.isDestroyed()) return
    montarMenu(this).popup({ window: this.win })
  }

  // ---------- shortcuts ----------

  /** Handles app shortcuts from any of our WebContents. Returns true when consumed. */
  tratarAtalho(input: Input): boolean {
    if (input.type !== 'keyDown') return false
    const ctrl = input.control || input.meta
    const k = input.key.toLowerCase()
    const code = input.code
    if (ctrl && input.shift && code === 'KeyR') return this.recarregar(true), true
    if (ctrl && input.shift && code === 'KeyI') return this.abrirDevTools(), true
    if (ctrl && input.shift && code === 'KeyS') return void this.tirarPrint(), true
    if (ctrl && !input.shift && code === 'KeyL') return this.abrirBarra(), true
    if (ctrl && !input.shift && code === 'KeyR') return void this.girar(), true
    if (k === 'f5') return this.recarregar(input.control), true
    if (ctrl && (k === '=' || k === '+' || code === 'Equal' || code === 'NumpadAdd')) return this.mudarEscala(1), true
    if (ctrl && (k === '-' || code === 'Minus' || code === 'NumpadSubtract')) return this.mudarEscala(-1), true
    if (ctrl && (k === '0' || code === 'Digit0' || code === 'Numpad0')) {
      void this.definirEscala(1)
      return true
    }
    if (input.alt && k === 'arrowleft') return this.voltar(), true
    if (input.alt && k === 'arrowright') return this.avancar(), true
    if (k === 'escape' && this.barraAberta) return this.fecharBarra(), true
    return false
  }

  // ---------- persistence & teardown ----------

  private amostrandoCor = false
  private async amostrarCorStatus(): Promise<void> {
    if (this.encerrado) return
    if (this.amostrandoCor || this.modo !== 'site' || !this.site.getVisible() || this.layout.rotacao !== 'retrato') return
    const st = this.layout.status
    if (!st) return
    this.amostrandoCor = true
    try {
      const img = await this.site.webContents.capturePage({ x: 0, y: 0, width: this.layout.tela.width, height: st.height })
      const { width, height } = img.getSize()
      if (!width || !height) return
      const bmp = img.toBitmap() // BGRA
      let soma = 0
      let n = 0
      const passoX = Math.max(1, Math.floor(width / 24))
      const passoY = Math.max(1, Math.floor(height / 6))
      for (let y = 0; y < height; y += passoY) {
        for (let x = 0; x < width; x += passoX) {
          const i = (y * width + x) * 4
          soma += (0.0722 * bmp[i] + 0.7152 * bmp[i + 1] + 0.2126 * bmp[i + 2]) / 255
          n++
        }
      }
      const cor = soma / n > 0.6 ? 'escuro' : 'claro'
      if (cor !== this.corStatus) {
        this.corStatus = cor
        this.transmitir()
      }
    } catch {
      /* page busy or view hidden */
    } finally {
      this.amostrandoCor = false
    }
  }

  private salvarPosicao(): void {
    if (this.encerrado || this.emTransicao || !this.win || this.win.isDestroyed()) return
    const b = this.win.getBounds()
    if (b.width !== this.layout.janela.width) return // mid-rotation square window
    this.prefs.posicao = { x: b.x, y: b.y }
    this.salvar()
  }

  private salvar(): void {
    this.persistencia.salvar(this.prefs)
  }

  private encerrar(): void {
    this.encerrado = true
    if (this.timerMouse) clearInterval(this.timerMouse)
    if (this.timerCor) clearInterval(this.timerCor)
    this.pararTentativas()
    this.persistencia.gravarAgora()
    if (!this.site.webContents.isDestroyed()) desligar(this.site.webContents)
    ipcMain.removeHandler('appmold:estado')
    ipcMain.removeHandler('appmold:acao')
  }

  /** Values exposed for end-to-end tests. */
  diagnostico() {
    return {
      aparelho: this.aparelho.id,
      rotacao: this.prefs.rotacao,
      escala: this.layout.escala,
      modo: this.modo,
      url: this.url,
      janela: this.win.getBounds(),
      tela: this.layout.tela,
      safeAreaNativa: this.safeAreaNativa
    }
  }
}
