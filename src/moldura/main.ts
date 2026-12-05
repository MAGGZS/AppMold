import type { Animacao, EstadoTela, Papel } from '../comum/estado'
import { alcasCanto } from '../comum/layout'
import { urlCurta } from '../comum/url'
import { FOLGA_SVG, iconesStatus, svgMoldura } from './desenho'

interface Api {
  estado(): Promise<EstadoTela | null>
  aoMudarEstado(cb: (e: unknown) => void): () => void
  aoAnimar(cb: (a: unknown) => void): () => void
  aoFlash(cb: (a: unknown) => void): () => void
  fechar(): Promise<unknown>
  abrir(texto: string): Promise<{ ok: boolean; erro?: string }>
  removerRecente(url: string): Promise<unknown>
  abrirBarra(): Promise<unknown>
  fecharBarra(): Promise<unknown>
  tentarDeNovo(): Promise<unknown>
  trocarEndereco(): Promise<unknown>
  menu(): Promise<unknown>
  topo(): Promise<unknown>
  animacaoFim(): Promise<unknown>
  redimensionar(fase: 'inicio' | 'mover' | 'fim', borda: string, x: number, y: number): Promise<unknown>
}

const api = (window as unknown as { appmold: Api }).appmold
const raiz = document.getElementById('raiz')!
const papel = (location.hash.replace('#', '') || 'moldura') as Papel
const reduzirMovimento = matchMedia('(prefers-reduced-motion: reduce)')

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v
    else el.setAttribute(k, v)
  }
  for (const f of filhos) el.append(f)
  return el
}

const ICONE_X =
  '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>'

// =====================================================================
// Frame window
// =====================================================================

function iniciarMoldura(): void {
  document.documentElement.style.background = 'transparent'
  const palco = h('div', { class: 'palco' })
  const sombra = h('div', { class: 'sombra' })
  const giro = h('div', { class: 'giro', 'data-testid': 'moldura' })
  const flash = h('div', { class: 'flash' })
  const fechar = h('button', { class: 'fechar', title: 'Fechar', 'aria-label': 'Fechar', 'data-testid': 'fechar' })
  fechar.innerHTML = ICONE_X
  fechar.addEventListener('click', () => void api.fechar())
  const arrastos = [0, 1, 2, 3].map(() => h('div', { class: 'arrasto' }))
  // Resize handles on the outer edge of the body (sides, top, bottom, corners).
  const BORDAS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const
  const alcas = BORDAS.map((b) => {
    const el = h('div', { class: `alca alca-${b}`, 'data-borda': b, title: 'Arraste para redimensionar' })
    let ativo = false
    let quadro = 0
    let ultimo = { x: 0, y: 0 }
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return
      ev.preventDefault()
      el.setPointerCapture(ev.pointerId)
      ativo = true
      document.body.classList.add('redimensionando')
      document.body.dataset.borda = b
      void api.redimensionar('inicio', b, ev.screenX, ev.screenY)
    })
    el.addEventListener('pointermove', (ev) => {
      if (!ativo) return
      ultimo = { x: ev.screenX, y: ev.screenY }
      if (quadro) return
      quadro = requestAnimationFrame(() => {
        quadro = 0
        void api.redimensionar('mover', b, ultimo.x, ultimo.y)
      })
    })
    const terminar = (ev: PointerEvent) => {
      if (!ativo) return
      ativo = false
      cancelAnimationFrame(quadro)
      quadro = 0
      document.body.classList.remove('redimensionando')
      void api.redimensionar('fim', b, ev.screenX, ev.screenY)
    }
    el.addEventListener('pointerup', terminar)
    el.addEventListener('pointercancel', terminar)
    return el
  })
  sombra.append(giro)
  palco.append(sombra, flash, ...arrastos, ...alcas, fechar)
  raiz.append(palco)

  let estado: EstadoTela | null = null
  let chaveSvg = ''
  let animando = false
  let imagemTimer: number | undefined

  const angulo = (e: EstadoTela) => (e.layout.rotacao === 'paisagem' ? -90 : 0)

  function posicionarGiro(e: EstadoTela, graus: number): void {
    const { largura, altura } = { largura: (e.aparelho.largura + 2 * e.aparelho.moldura.bordaLateral + 2 * FOLGA_SVG) * e.layout.escala, altura: (e.aparelho.altura + e.aparelho.moldura.bordaTopo + e.aparelho.moldura.bordaBase) * e.layout.escala }
    giro.style.width = `${largura}px`
    giro.style.height = `${altura}px`
    giro.style.transform = `translate(-50%, -50%) rotate(${graus}deg)`
  }

  function render(e: EstadoTela): void {
    estado = e
    const chave = `${e.aparelho.id}|${e.cor.id}`
    if (chave !== chaveSvg) {
      chaveSvg = chave
      giro.innerHTML = svgMoldura(e.aparelho, e.cor).svg
    }
    if (animando) return
    giro.classList.remove('animando')
    posicionarGiro(e, angulo(e))

    const l = e.layout
    const c = l.corpo
    const t = l.tela
    const faixas = [
      { x: c.x, y: c.y, w: c.width, h: t.y - c.y },
      { x: c.x, y: t.y + t.height, w: c.width, h: c.y + c.height - (t.y + t.height) },
      { x: c.x, y: t.y, w: t.x - c.x, h: t.height },
      { x: t.x + t.width, y: t.y, w: c.x + c.width - (t.x + t.width), h: t.height }
    ]
    faixas.forEach((f, i) => {
      Object.assign(arrastos[i].style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px`, display: '' })
    })
    Object.assign(fechar.style, { left: `${l.fechar.x}px`, top: `${l.fechar.y}px`, display: '' })

    // Edge strips sit on the metal band; corner handles fill the empty area
    // outside each rounded corner and reach a little past it.
    const g = Math.max(5, Math.round(7 * l.escala))
    const r = l.raioCorpo
    const cantos = alcasCanto(l)
    const ret = (q: { x: number; y: number; width: number; height: number }) => ({ x: q.x, y: q.y, w: q.width, h: q.height })
    const pos: Record<string, { x: number; y: number; w: number; h: number }> = {
      n: { x: c.x + r, y: c.y, w: c.width - 2 * r, h: g },
      s: { x: c.x + r, y: c.y + c.height - g, w: c.width - 2 * r, h: g },
      w: { x: c.x, y: c.y + r, w: g, h: c.height - 2 * r },
      e: { x: c.x + c.width - g, y: c.y + r, w: g, h: c.height - 2 * r },
      nw: ret(cantos.nw),
      ne: ret(cantos.ne),
      sw: ret(cantos.sw),
      se: ret(cantos.se)
    }
    alcas.forEach((el) => {
      const p = pos[el.dataset.borda!]
      Object.assign(el.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px`, display: '' })
    })
    Object.assign(flash.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.width}px`, height: `${c.height}px`, borderRadius: `${l.raioCorpo}px` })
  }

  /** Puts a snapshot of the screen inside the SVG so it moves with the frame. */
  function mostrarImagem(src: string | null | undefined): void {
    removerImagem()
    if (!src || !estado) return
    const svg = giro.querySelector('svg')
    if (!svg) return
    const a = estado.aparelho
    const x = a.moldura.bordaLateral
    const y = a.moldura.bordaTopo
    const ns = 'http://www.w3.org/2000/svg'
    const clip = document.createElementNS(ns, 'clipPath')
    clip.setAttribute('id', 'clipTela')
    const rect = document.createElementNS(ns, 'rect')
    for (const [k, v] of Object.entries({ x, y, width: a.largura, height: a.altura, rx: a.raioTela })) rect.setAttribute(k, String(v))
    clip.append(rect)
    const img = document.createElementNS(ns, 'image')
    const cx = x + a.largura / 2
    const cy = y + a.altura / 2
    if (estado.layout.rotacao === 'paisagem') {
      img.setAttribute('width', String(a.altura))
      img.setAttribute('height', String(a.largura))
      img.setAttribute('x', String(cx - a.altura / 2))
      img.setAttribute('y', String(cy - a.largura / 2))
      img.setAttribute('transform', `rotate(90 ${cx} ${cy})`)
    } else {
      img.setAttribute('x', String(x))
      img.setAttribute('y', String(y))
      img.setAttribute('width', String(a.largura))
      img.setAttribute('height', String(a.altura))
    }
    img.setAttribute('preserveAspectRatio', 'none')
    img.setAttribute('href', src)
    const g = document.createElementNS(ns, 'g')
    g.setAttribute('id', 'instantaneo')
    g.setAttribute('clip-path', 'url(#clipTela)')
    g.append(clip, img)
    svg.append(g)
  }

  function removerImagem(): void {
    giro.querySelector('#instantaneo')?.remove()
  }

  function quandoTerminar(el: HTMLElement, duracao: number, cb: () => void): void {
    if (reduzirMovimento.matches || duracao === 0) {
      requestAnimationFrame(() => cb())
      return
    }
    let feito = false
    const fim = () => {
      if (feito) return
      feito = true
      el.removeEventListener('transitionend', fim)
      cb()
    }
    el.addEventListener('transitionend', fim)
    setTimeout(fim, duracao + 80)
  }

  function animar(a: Animacao & { imagem?: string | null }): void {
    if (!estado) return void api.animacaoFim()
    clearTimeout(imagemTimer)
    if (a.tipo === 'sumir') {
      mostrarImagem(a.imagem)
      sombra.style.transitionDuration = `${a.duracao}ms`
      sombra.style.opacity = '0'
      quandoTerminar(sombra, a.duracao, () => void api.animacaoFim())
    } else if (a.tipo === 'aparecer') {
      removerImagem()
      sombra.style.transitionDuration = `${a.duracao}ms`
      requestAnimationFrame(() => {
        sombra.style.opacity = '1'
        quandoTerminar(sombra, a.duracao, () => void api.animacaoFim())
      })
    } else if (a.tipo === 'girar') {
      animando = true
      mostrarImagem(a.imagem)
      fechar.style.display = 'none'
      arrastos.forEach((d) => (d.style.display = 'none'))
      alcas.forEach((d) => (d.style.display = 'none'))
      giro.classList.remove('animando')
      posicionarGiro(estado, a.de)
      // Two frames: let the window resize to the square land first.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!reduzirMovimento.matches) giro.classList.add('animando')
          posicionarGiro(estado!, a.para)
          quandoTerminar(giro, a.duracao, () => {
            animando = false
            void api.animacaoFim()
            imagemTimer = window.setTimeout(removerImagem, 450)
          })
        })
      )
    }
  }

  api.aoMudarEstado((e) => render(e as EstadoTela))
  api.aoAnimar((a) => animar(a as Animacao))
  api.aoFlash(() => {
    flash.classList.add('ativo')
    requestAnimationFrame(() => requestAnimationFrame(() => flash.classList.remove('ativo')))
  })
  void api.estado().then((e) => e && render(e))
}

// =====================================================================
// Status bar / cutout overlay
// =====================================================================

function horaAtual(): string {
  const d = new Date()
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

function iniciarStatus(): void {
  const caixa = h('div', { class: 'status', 'data-testid': 'status' })
  raiz.append(caixa)
  let estado: EstadoTela | null = null
  let ultimoClique = 0

  function render(e: EstadoTela): void {
    estado = e
    const l = e.layout
    if (!l.status) {
      caixa.innerHTML = ''
      return
    }
    const a = e.aparelho
    const esc = l.escala
    const W = l.status.width / esc
    const H = l.status.height / esc
    caixa.style.width = `${W}px`
    caixa.style.height = `${H}px`
    caixa.style.transform = `scale(${esc})`
    caixa.className = `status ${e.corStatus === 'escuro' ? 'escuro' : ''}`
    caixa.innerHTML = ''

    const barraCompleta = l.rotacao === 'retrato' && e.mostrarStatus
    const rec = a.recorte
    if (rec.tipo !== 'nenhum') {
      const el = h('div', { class: `recorte ${rec.tipo}`, 'data-testid': 'recorte' })
      let x: number, y: number, w: number, hh: number
      if (barraCompleta) {
        ;[x, y, w, hh] = [rec.x, rec.y, rec.largura, rec.altura]
      } else {
        const paisagem = l.rotacao === 'paisagem'
        ;[x, y, w, hh] = [2, 2, paisagem ? rec.altura : rec.largura, paisagem ? rec.largura : rec.altura]
      }
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px`, borderRadius: `${Math.min(w, hh) / 2}px` })
      if (rec.tipo === 'ilha') {
        const d = Math.min(w, hh) * 0.32
        const lente = h('div', { class: 'lente' })
        const vertical = hh > w
        Object.assign(lente.style, {
          width: `${d}px`,
          height: `${d}px`,
          left: vertical ? `${(w - d) / 2}px` : `${w - d - Math.min(w, hh) * 0.34}px`,
          top: vertical ? `${Math.min(w, hh) * 0.34}px` : `${(hh - d) / 2}px`
        })
        el.append(lente)
      }
      el.addEventListener('dblclick', (ev) => {
        ev.stopPropagation()
        void api.abrirBarra()
      })
      caixa.append(el)
    }
    if (!barraCompleta) return

    const cor = e.corStatus === 'escuro' ? '#000' : '#fff'
    const hora = h('div', { class: 'hora' }, horaAtual())
    const icones = h('div', { class: 'icones' })
    icones.innerHTML = iconesStatus(a.plataforma, cor)
    caixa.append(hora, icones)

    const meio = a.alturaBarraStatus / 2
    if (a.plataforma === 'ios' && rec.tipo === 'ilha') {
      const cy = rec.y + rec.altura / 2
      const orelhaEsq = rec.x
      const inicioDir = rec.x + rec.largura
      Object.assign(hora.style, { fontSize: '17px', left: `${orelhaEsq / 2 + 4}px`, top: `${cy}px`, transform: 'translate(-50%, -50%)' })
      Object.assign(icones.style, { left: `${inicioDir + (W - inicioDir) / 2 - 2}px`, top: `${cy}px`, transform: 'translate(-50%, -50%)', gap: '6px' })
    } else if (a.plataforma === 'ios') {
      Object.assign(hora.style, { fontSize: '12px', left: '50%', top: `${meio}px`, transform: 'translate(-50%, -50%)' })
      Object.assign(icones.style, { right: '6px', top: `${meio}px`, transform: 'translateY(-50%) scale(0.75)', transformOrigin: 'right center' })
    } else {
      const fonte = a.alturaBarraStatus >= 30 ? 14 : 12
      Object.assign(hora.style, { fontSize: `${fonte}px`, fontWeight: '500', left: '22px', top: `${meio}px`, transform: 'translateY(-50%)' })
      Object.assign(icones.style, { right: '20px', top: `${meio}px`, transform: 'translateY(-50%)', gap: '4px' })
    }
  }

  caixa.addEventListener('click', () => {
    const agora = Date.now()
    if (agora - ultimoClique < 350) return
    ultimoClique = agora
    void api.topo()
  })
  setInterval(() => {
    const el = caixa.querySelector('.hora')
    if (el) el.textContent = horaAtual()
  }, 5000)
  api.aoMudarEstado((e) => render(e as EstadoTela))
  void api.estado().then((e) => e && render(e))
  void estado
}

// =====================================================================
// Home indicator overlay
// =====================================================================

function iniciarHome(): void {
  const caixa = h('div', { class: 'home' })
  const barra = h('div', { class: 'barra' })
  caixa.append(barra)
  raiz.append(caixa)
  function render(e: EstadoTela): void {
    const ind = e.aparelho.indicadorHome
    if (!ind) return
    const esc = e.layout.escala
    const largura = e.layout.rotacao === 'paisagem' ? ind.largura * 1.6 : ind.largura
    Object.assign(barra.style, { width: `${largura * esc}px`, height: `${ind.altura * esc}px`, marginBottom: `${ind.margemBase * esc}px` })
    const escuro = e.modo === 'erro' ? !e.barraAberta : e.modo === 'site' && !e.barraAberta && e.corStatus === 'escuro'
    caixa.className = `home ${escuro ? 'escuro' : ''}`
  }
  caixa.addEventListener('dblclick', () => void api.abrirBarra())
  api.aoMudarEstado((e) => render(e as EstadoTela))
  void api.estado().then((e) => e && render(e))
}

// =====================================================================
// Screen overlay: home screen, address bar over the site, error page
// =====================================================================

function iniciarOverlay(): void {
  const tela = h('div', { class: 'tela' })
  raiz.append(tela)

  // Address field, kept alive across renders so typing is never lost.
  const input = h('input', {
    type: 'text',
    placeholder: 'Digite a URL do site',
    spellcheck: 'false',
    autocomplete: 'off',
    autocapitalize: 'off',
    inputmode: 'url',
    enterkeyhint: 'go',
    'aria-label': 'Endereço do site',
    'data-testid': 'endereco'
  })
  const botao = h('button', { type: 'submit', 'data-testid': 'abrir' }, 'Abrir')
  const form = h('form', { class: 'campo', autocomplete: 'off' }, input, botao)
  const msgErro = h('div', { class: 'mensagem-erro', role: 'alert', 'data-testid': 'erro-url' })
  const tituloRecentes = h('div', { class: 'titulo-recentes' }, 'Recentes')
  const lista = h('ul', { class: 'recentes', 'data-testid': 'recentes' })
  const bloco = h('div', { class: 'bloco' }, form, msgErro, tituloRecentes, lista)

  let estado: EstadoTela | null = null
  let tipoAnterior = ''
  let timerAuto: number | undefined

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    msgErro.textContent = ''
    const r = await api.abrir(input.value)
    if (!r.ok) msgErro.textContent = r.erro ?? 'Endereço inválido.'
  })
  input.addEventListener('input', () => (msgErro.textContent = ''))
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && estado?.barraAberta) void api.fecharBarra()
  })
  tela.addEventListener('mousedown', (ev) => {
    if (ev.target === tela && estado?.barraAberta && estado.modo === 'site') void api.fecharBarra()
  })

  function renderRecentes(e: EstadoTela): void {
    lista.innerHTML = ''
    tituloRecentes.style.display = e.recentes.length ? '' : 'none'
    lista.style.display = e.recentes.length ? '' : 'none'
    for (const url of e.recentes) {
      const abrir = h('button', { class: 'url', type: 'button', title: url }, urlCurta(url))
      abrir.addEventListener('click', () => {
        input.value = url
        void api.abrir(url)
      })
      const remover = h('button', { class: 'remover', type: 'button', title: 'Remover', 'aria-label': `Remover ${urlCurta(url)}` })
      remover.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      remover.addEventListener('click', (ev) => {
        ev.stopPropagation()
        void api.removerRecente(url)
      })
      lista.append(h('li', {}, abrir, remover))
    }
  }

  function renderErro(e: EstadoTela): void {
    const err = e.erro!
    tela.innerHTML = ''
    const icone = h('div', { class: 'icone' })
    icone.innerHTML =
      '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 40h22a10 10 0 0 0 1.6-19.9A14 14 0 0 0 13.4 24 8 8 0 0 0 17 40Z"/><path d="M23 27l10 10M33 27 23 37"/></svg>'
    const auto = h('div', { class: 'auto', 'data-testid': 'auto-tentativa' })
    const tentar = h('button', { class: 'primario', type: 'button', 'data-testid': 'tentar' }, 'Tentar de novo')
    const trocar = h('button', { class: 'secundario', type: 'button', 'data-testid': 'trocar' }, 'Trocar endereço')
    tentar.addEventListener('click', () => void api.tentarDeNovo())
    trocar.addEventListener('click', () => void api.trocarEndereco())
    tela.append(
      h(
        'div',
        { class: 'conteudo' },
        icone,
        h('h1', { 'data-testid': 'titulo-erro' }, `Não foi possível abrir ${urlCurta(err.url)}`),
        h('p', { 'data-testid': 'motivo-erro' }, err.motivo),
        auto,
        h('div', { class: 'acoes' }, tentar, trocar)
      )
    )
    const atualizarAuto = () => {
      const fim = estado?.erro?.tentandoAte
      if (!fim || Date.now() > fim) {
        auto.innerHTML = ''
        return
      }
      const s = Math.ceil((fim - Date.now()) / 1000)
      auto.innerHTML = ''
      auto.append(h('span', { class: 'giratorio' }), `Tentando de novo a cada 2 s (${s} s)`)
    }
    clearInterval(timerAuto)
    atualizarAuto()
    timerAuto = window.setInterval(atualizarAuto, 500)
  }

  function render(e: EstadoTela): void {
    estado = e
    const l = e.layout
    const esc = l.escala
    const W = l.tela.width / esc
    const H = l.tela.height / esc
    const plat = e.aparelho.plataforma
    const tipo = e.barraAberta ? 'barra' : e.modo === 'erro' ? 'erro' : e.modo === 'inicio' ? 'inicio' : 'oculto'
    Object.assign(tela.style, { width: `${W}px`, height: `${H}px`, transform: `scale(${esc})` })
    tela.className = `tela ${tipo} ${plat}`
    tela.style.paddingTop = `${l.safeArea.top}px`
    tela.style.paddingBottom = `${l.safeArea.bottom}px`

    if (tipo === 'erro') {
      const chave = `erro|${e.erro?.url}|${e.erro?.motivo}`
      if (chave !== tipoAnterior) renderErro(e)
      tipoAnterior = chave
      return
    }
    clearInterval(timerAuto)
    const mudou = tipo !== tipoAnterior
    if (mudou && (tipo === 'barra' || tipo === 'inicio')) {
      tela.innerHTML = ''
      tela.append(bloco)
      if (tipo === 'inicio') tela.append(h('div', { class: 'marca' }, `AppMold · ${e.aparelho.nome}`))
      msgErro.textContent = ''
      if (tipo === 'barra') input.value = e.url ?? ''
      requestAnimationFrame(() => {
        input.focus()
        input.select()
      })
    }
    tipoAnterior = tipo
    botao.textContent = e.carregando && tipo === 'inicio' ? 'Abrindo…' : 'Abrir'
    renderRecentes(e)
  }

  window.addEventListener('focus', () => {
    if (tela.contains(input)) input.focus()
  })
  api.aoMudarEstado((e) => render(e as EstadoTela))
  void api.estado().then((e) => e && render(e))
}

switch (papel) {
  case 'status':
    iniciarStatus()
    break
  case 'home':
    iniciarHome()
    break
  case 'overlay':
    iniciarOverlay()
    break
  default:
    iniciarMoldura()
}
