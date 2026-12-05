/** Window placement rules. Pure, shared with tests. */
import { MARGEM_TELA, type Layout, type Rect } from './layout'

export interface Ponto {
  x: number
  y: number
}

/** Default spot: device body in the bottom-right corner, 24px from the edges. */
export function posicaoPadrao(l: Layout, area: Rect): Ponto {
  return {
    x: Math.round(area.x + area.width - MARGEM_TELA - (l.corpo.x + l.corpo.width)),
    y: Math.round(area.y + area.height - MARGEM_TELA - (l.corpo.y + l.corpo.height))
  }
}

function contem(area: Rect, p: Ponto): boolean {
  return p.x >= area.x && p.y >= area.y && p.x < area.x + area.width && p.y < area.y + area.height
}

function centroCorpo(l: Layout, pos: Ponto): Ponto {
  return { x: pos.x + l.corpo.x + l.corpo.width / 2, y: pos.y + l.corpo.y + l.corpo.height / 2 }
}

/** Area (from the list) that holds the body center, or undefined when it is off every display. */
export function areaDoAparelho(l: Layout, pos: Ponto, areas: Rect[]): Rect | undefined {
  const c = centroCorpo(l, pos)
  return areas.find((a) => contem(a, c))
}

/**
 * Restores a saved position. Falls back to the default corner of the
 * primary area when the saved spot is missing or on a disconnected monitor.
 */
export function restaurarPosicao(l: Layout, salva: Ponto | null | undefined, areas: Rect[], primaria: Rect): Ponto {
  if (salva && Number.isFinite(salva.x) && Number.isFinite(salva.y)) {
    const area = areaDoAparelho(l, salva, areas)
    if (area) return limitarNaArea(l, salva, area)
  }
  return posicaoPadrao(l, primaria)
}

/** Moves the window so the whole body stays inside the area (when it fits). */
export function limitarNaArea(l: Layout, pos: Ponto, area: Rect): Ponto {
  // Keep the close button (top-right, outside the body) on screen too.
  const folgaX = Math.ceil(l.fechar.x + l.fechar.raio - (l.corpo.x + l.corpo.width))
  const folgaY = Math.ceil(l.corpo.y - (l.fechar.y - l.fechar.raio))
  const minX = area.x - l.corpo.x
  const maxX = area.x + area.width - (l.corpo.x + l.corpo.width) - folgaX
  const minY = area.y - l.corpo.y + folgaY
  const maxY = area.y + area.height - (l.corpo.y + l.corpo.height)
  return {
    x: Math.round(maxX < minX ? minX : Math.min(Math.max(pos.x, minX), maxX)),
    y: Math.round(maxY < minY ? minY : Math.min(Math.max(pos.y, minY), maxY))
  }
}

/** New window position that keeps the body center still across a layout change. */
export function manterCentro(antigo: Layout, posAntiga: Ponto, novo: Layout): Ponto {
  const c = centroCorpo(antigo, posAntiga)
  return {
    x: Math.round(c.x - novo.corpo.x - novo.corpo.width / 2),
    y: Math.round(c.y - novo.corpo.y - novo.corpo.height / 2)
  }
}
