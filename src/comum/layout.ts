/**
 * Window geometry for a device: where the body, the screen and the overlays
 * go inside the transparent window, for a given scale and orientation.
 * Pure functions, shared by the main process, the renderer and the tests.
 */
import type { Aparelho, Insets } from '../aparelhos/tipos'

export type Rotacao = 'retrato' | 'paisagem'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Layout {
  escala: number
  rotacao: Rotacao
  margem: number
  janela: { width: number; height: number }
  /** Body bounding box in window coordinates (already rotated). */
  corpo: Rect
  raioCorpo: number
  /** Screen area in window coordinates (integer pixels). */
  tela: Rect
  raioTela: number
  /** Close button center and radius, window coordinates. */
  fechar: { x: number; y: number; raio: number }
  /** Overlay strip for status bar / cutout, window coordinates. */
  status: Rect | null
  /** Overlay strip for the home indicator, window coordinates. */
  home: Rect | null
  /** CSS viewport for the current orientation. */
  viewport: { width: number; height: number }
  safeArea: Insets
}

export interface PrefsLayout {
  mostrarStatus: boolean
  mostrarHome: boolean
}

export const ESCALAS = [1, 0.9, 0.8, 0.7, 0.6] as const
export const ESCALA_MIN = 0.6
export const ESCALA_MAX = 1
/**
 * Limits for free resizing by dragging the frame edges. The top is 100%:
 * Chromium ignores Emulation.setDeviceMetricsOverride `scale` above 1, so a
 * larger frame would leave the page stuck at its 100% size in a corner.
 */
export const ESCALA_LIVRE_MIN = 0.35
export const ESCALA_LIVRE_MAX = 1

export function limitarEscala(e: number): number {
  return Math.min(ESCALA_LIVRE_MAX, Math.max(ESCALA_LIVRE_MIN, Math.round(e * 1000) / 1000))
}
const MARGEM_BASE = 44
const MARGEM_MIN = 26
const BOTAO_FECHAR = 24
/** Gap between the device body and the work-area edge in the default position. */
export const MARGEM_TELA = 24
/** How far side buttons stick out of the body, CSS px. */
export const PROJECAO_BOTOES = 3

export function tamanhoCorpo(a: Aparelho): { width: number; height: number } {
  return {
    width: a.largura + 2 * a.moldura.bordaLateral,
    height: a.altura + a.moldura.bordaTopo + a.moldura.bordaBase
  }
}

function margemPara(escala: number): number {
  return Math.max(MARGEM_MIN, Math.round(MARGEM_BASE * escala))
}

export function calcularLayout(a: Aparelho, escala: number, rotacao: Rotacao, prefs: PrefsLayout): Layout {
  const e = escala
  const r = (v: number) => Math.round(v * e)
  const margem = margemPara(e)
  const corpoP = tamanhoCorpo(a)
  const paisagem = rotacao === 'paisagem'

  const corpoW = r(paisagem ? corpoP.height : corpoP.width)
  const corpoH = r(paisagem ? corpoP.width : corpoP.height)
  const corpo: Rect = { x: margem, y: margem, width: corpoW, height: corpoH }
  const janela = { width: corpoW + 2 * margem, height: corpoH + 2 * margem }

  // Rotating the portrait body 90 degrees counter-clockwise moves the top
  // bezel to the left and the left bezel to the bottom.
  const tela: Rect = paisagem
    ? { x: margem + r(a.moldura.bordaTopo), y: margem + r(a.moldura.bordaLateral), width: r(a.altura), height: r(a.largura) }
    : { x: margem + r(a.moldura.bordaLateral), y: margem + r(a.moldura.bordaTopo), width: r(a.largura), height: r(a.altura) }

  const rec = a.recorte
  const temRecorte = rec.tipo !== 'nenhum'
  /** Cutout rectangle in window coords for the current orientation. */
  const recorteJanela = (folga: number): Rect => {
    const rr = paisagem
      ? { x: rec.y, y: a.largura - (rec.x + rec.largura), width: rec.altura, height: rec.largura }
      : { x: rec.x, y: rec.y, width: rec.largura, height: rec.altura }
    return {
      x: tela.x + r(rr.x - folga),
      y: tela.y + r(rr.y - folga),
      width: r(rr.width + 2 * folga),
      height: r(rr.height + 2 * folga)
    }
  }

  let status: Rect | null = null
  if (!paisagem && prefs.mostrarStatus) {
    const altura = Math.max(a.alturaBarraStatus, temRecorte ? rec.y + rec.altura + 2 : 0)
    status = { x: tela.x, y: tela.y, width: tela.width, height: r(altura) }
  } else if (temRecorte) {
    status = recorteJanela(2)
  }

  let home: Rect | null = null
  if (a.indicadorHome && prefs.mostrarHome) {
    const ind = a.indicadorHome
    const larguraInd = paisagem ? ind.largura * 1.6 : ind.largura
    const w = r(larguraInd + 24)
    const h = r(ind.altura + ind.margemBase + 8)
    home = { x: tela.x + Math.round((tela.width - w) / 2), y: tela.y + tela.height - h, width: w, height: h }
  }

  const fechar = { x: corpo.x + corpo.width + 2, y: corpo.y - 2, raio: BOTAO_FECHAR / 2 }

  return {
    escala: e,
    rotacao,
    margem,
    janela,
    corpo,
    raioCorpo: a.moldura.raioCorpo * e,
    tela,
    raioTela: a.raioTela * e,
    fechar,
    status,
    home,
    viewport: paisagem ? { width: a.altura, height: a.largura } : { width: a.largura, height: a.altura },
    safeArea: paisagem ? a.safeArea.paisagem : a.safeArea.retrato
  }
}

/** Largest scale step whose window fits inside the work area. */
export function escalaQueCabe(a: Aparelho, rotacao: Rotacao, area: { width: number; height: number }, prefs: PrefsLayout = { mostrarStatus: true, mostrarHome: true }): number {
  for (const e of ESCALAS) {
    const l = calcularLayout(a, e, rotacao, prefs)
    // The transparent margin may hang off-screen; the body must fit.
    if (l.corpo.height + MARGEM_TELA + 16 <= area.height && l.corpo.width + MARGEM_TELA + 16 <= area.width) return e
  }
  return ESCALA_MIN
}

/** Next preset step above or below the current scale (which may be a free value). */
export function proximaEscala(atual: number, direcao: 1 | -1): number {
  const ordenadas = [...ESCALAS].sort((x, y) => x - y)
  if (direcao === 1) return ordenadas.find((e) => e > atual + 0.001) ?? Math.max(atual, ordenadas[ordenadas.length - 1])
  return [...ordenadas].reverse().find((e) => e < atual - 0.001) ?? Math.min(atual, ordenadas[0])
}

export type Borda = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/**
 * Scale after dragging a frame edge by (dx, dy) screen pixels, keeping the
 * aspect ratio. `corpo0` is the body size when the drag started.
 */
export function escalaPorArrasto(escala0: number, corpo0: { width: number; height: number }, borda: Borda, dx: number, dy: number): number {
  const rw = borda.includes('e') ? (corpo0.width + dx) / corpo0.width : borda.includes('w') ? (corpo0.width - dx) / corpo0.width : null
  const rh = borda.includes('s') ? (corpo0.height + dy) / corpo0.height : borda.includes('n') ? (corpo0.height - dy) / corpo0.height : null
  const r = rw !== null && rh !== null ? Math.max(rw, rh) : (rw ?? rh ?? 1)
  return limitarEscala(escala0 * r)
}

function dentroRetanguloArredondado(px: number, py: number, rect: Rect, raio: number): boolean {
  if (px < rect.x || py < rect.y || px > rect.x + rect.width || py > rect.y + rect.height) return false
  const rr = Math.min(raio, rect.width / 2, rect.height / 2)
  const cx = Math.min(Math.max(px, rect.x + rr), rect.x + rect.width - rr)
  const cy = Math.min(Math.max(py, rect.y + rr), rect.y + rect.height - rr)
  const dx = px - cx
  const dy = py - cy
  return dx * dx + dy * dy <= rr * rr
}

export type Canto = 'nw' | 'ne' | 'sw' | 'se'

/** How far corner resize handles reach out past the body bounding box, px. */
const FOLGA_CANTO = 14

/**
 * Corner resize handles: squares covering the empty area between the rounded
 * body corner and its bounding-box corner, reaching a bit further out.
 */
export function alcasCanto(l: Layout): Record<Canto, Rect> {
  const c = l.corpo
  const dentro = Math.max(16, l.raioCorpo * (1 - Math.SQRT1_2) + 8)
  const lado = dentro + FOLGA_CANTO
  const esq = c.x - FOLGA_CANTO
  const dir = c.x + c.width - dentro
  const cima = c.y - FOLGA_CANTO
  const baixo = c.y + c.height - dentro
  return {
    nw: { x: esq, y: cima, width: lado, height: lado },
    ne: { x: dir, y: cima, width: lado, height: lado },
    sw: { x: esq, y: baixo, width: lado, height: lado },
    se: { x: dir, y: baixo, width: lado, height: lado }
  }
}

function dentroRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && py >= r.y && px <= r.x + r.width && py <= r.y + r.height
}

/**
 * True when a window-relative point is over something clickable:
 * the device body (side buttons included), the corner resize handles or the close button.
 */
export function pontoClicavel(l: Layout, px: number, py: number): boolean {
  const dxF = px - l.fechar.x
  const dyF = py - l.fechar.y
  if (dxF * dxF + dyF * dyF <= (l.fechar.raio + 2) ** 2) return true
  if (Object.values(alcasCanto(l)).some((r) => dentroRect(px, py, r))) return true
  const proj = Math.ceil(PROJECAO_BOTOES * l.escala) + 1
  const corpoComBotoes: Rect =
    l.rotacao === 'retrato'
      ? { x: l.corpo.x - proj, y: l.corpo.y, width: l.corpo.width + 2 * proj, height: l.corpo.height }
      : { x: l.corpo.x, y: l.corpo.y - proj, width: l.corpo.width, height: l.corpo.height + 2 * proj }
  return dentroRetanguloArredondado(px, py, corpoComBotoes, l.raioCorpo + proj)
}
