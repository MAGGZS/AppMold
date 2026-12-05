import { describe, expect, it } from 'vitest'
import { buscarAparelho, CATALOGO } from '../../src/aparelhos/catalogo'
import { alcasCanto, calcularLayout, escalaPorArrasto, escalaQueCabe, pontoClicavel, proximaEscala, tamanhoCorpo } from '../../src/comum/layout'
import { limitarNaArea, manterCentro, posicaoPadrao, restaurarPosicao } from '../../src/comum/posicao'
import { sanitizarPreferencias } from '../../src/comum/estado'

const prefs = { mostrarStatus: true, mostrarHome: true }
const iphone = buscarAparelho('iphone-16')

describe('escala para caber no monitor', () => {
  it('opens at 100% on a tall monitor', () => {
    expect(escalaQueCabe(iphone, 'retrato', { width: 1920, height: 1040 })).toBe(1)
  })

  it('shrinks on a 1366 x 768 monitor and keeps the body on screen', () => {
    const area = { width: 1366, height: 728 } // 768 minus the taskbar
    for (const a of CATALOGO) {
      const e = escalaQueCabe(a, 'retrato', area)
      expect([1, 0.9, 0.8, 0.7, 0.6]).toContain(e)
      const l = calcularLayout(a, e, 'retrato', prefs)
      expect(l.corpo.height).toBeLessThanOrEqual(area.height - 24)
    }
    expect(escalaQueCabe(iphone, 'retrato', area)).toBeLessThan(1)
  })

  it('falls back to 60% when nothing fits', () => {
    expect(escalaQueCabe(iphone, 'retrato', { width: 300, height: 300 })).toBe(0.6)
  })

  it('keeps the exact aspect ratio at every step', () => {
    const base = tamanhoCorpo(iphone)
    for (const e of [1, 0.9, 0.8, 0.7, 0.6]) {
      const l = calcularLayout(iphone, e, 'retrato', prefs)
      expect(l.corpo.width / l.corpo.height).toBeCloseTo(base.width / base.height, 2)
      expect(l.tela.width / l.tela.height).toBeCloseTo(393 / 852, 2)
      expect(l.viewport).toEqual({ width: 393, height: 852 }) // scale never touches the CSS viewport
    }
  })

  it('steps through scales', () => {
    expect(proximaEscala(1, 1)).toBe(1)
    expect(proximaEscala(1, -1)).toBe(0.9)
    expect(proximaEscala(0.6, -1)).toBe(0.6)
    expect(proximaEscala(0.7, 1)).toBe(0.8)
    // Free values from edge dragging snap to the next preset in the chosen direction.
    expect(proximaEscala(0.73, -1)).toBe(0.7)
    expect(proximaEscala(0.73, 1)).toBe(0.8)
    expect(proximaEscala(0.45, -1)).toBe(0.45)
  })

  it('edge dragging scales proportionally within limits', () => {
    const c = { width: 400, height: 800 }
    expect(escalaPorArrasto(1, c, 'e', -100, 0)).toBe(0.75) // right edge 100px in
    expect(escalaPorArrasto(1, c, 'w', 100, 0)).toBe(0.75) // left edge 100px in
    expect(escalaPorArrasto(1, c, 's', 0, -200)).toBe(0.75)
    expect(escalaPorArrasto(1, c, 'n', 0, 200)).toBe(0.75)
    expect(escalaPorArrasto(0.8, c, 'se', -40, -400)).toBe(0.72) // corner follows the larger ratio
    expect(escalaPorArrasto(1, c, 'e', -1000, 0)).toBe(0.35)
    expect(escalaPorArrasto(1, c, 'e', 1000, 0)).toBe(1)
    expect(escalaPorArrasto(0.9, c, 'e', 0, 50)).toBe(0.9) // vertical motion ignored on a side edge
  })
})

describe('layout', () => {
  it('swaps viewport and body in landscape', () => {
    const r = calcularLayout(iphone, 1, 'retrato', prefs)
    const p = calcularLayout(iphone, 1, 'paisagem', prefs)
    expect(p.viewport).toEqual({ width: 852, height: 393 })
    expect(p.corpo.width).toBe(r.corpo.height)
    expect(p.corpo.height).toBe(r.corpo.width)
    expect(p.tela.width).toBe(r.tela.height)
    expect(p.safeArea.left).toBe(59)
  })

  it('centers the body in the window', () => {
    for (const a of CATALOGO) {
      for (const rot of ['retrato', 'paisagem'] as const) {
        const l = calcularLayout(a, 0.8, rot, prefs)
        expect(l.corpo.x * 2 + l.corpo.width).toBe(l.janela.width)
        expect(l.corpo.y * 2 + l.corpo.height).toBe(l.janela.height)
        // Screen fully inside the body.
        expect(l.tela.x).toBeGreaterThan(l.corpo.x)
        expect(l.tela.x + l.tela.width).toBeLessThan(l.corpo.x + l.corpo.width)
        // Close button fully inside the window.
        expect(l.fechar.x + l.fechar.raio).toBeLessThanOrEqual(l.janela.width)
        expect(l.fechar.y - l.fechar.raio).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('only the device, its corner handles and the close button are clickable', () => {
    const l = calcularLayout(iphone, 1, 'retrato', prefs)
    expect(pontoClicavel(l, l.corpo.x + l.corpo.width / 2, l.corpo.y + l.corpo.height / 2)).toBe(true)
    expect(pontoClicavel(l, l.fechar.x, l.fechar.y)).toBe(true)
    // Empty area outside the rounded corner, and a bit past it, resizes.
    expect(pontoClicavel(l, l.corpo.x + 2, l.corpo.y + l.corpo.height - 2)).toBe(true)
    expect(pontoClicavel(l, l.corpo.x - 10, l.corpo.y + l.corpo.height + 10)).toBe(true)
    expect(pontoClicavel(l, 2, 2)).toBe(false) // transparent margin
    expect(pontoClicavel(l, l.corpo.x - 20, l.corpo.y + l.corpo.height / 2)).toBe(false) // beside the body
    expect(pontoClicavel(l, l.corpo.x + l.corpo.width / 2, l.janela.height - 3)).toBe(false)
  })

  it('corner handles stay inside the window', () => {
    for (const a of CATALOGO) {
      for (const e of [1, 0.6, 0.35]) {
        const l = calcularLayout(a, e, 'retrato', prefs)
        for (const r of Object.values(alcasCanto(l))) {
          expect(r.x).toBeGreaterThanOrEqual(0)
          expect(r.y).toBeGreaterThanOrEqual(0)
          expect(r.x + r.width).toBeLessThanOrEqual(l.janela.width)
          expect(r.y + r.height).toBeLessThanOrEqual(l.janela.height)
        }
      }
    }
  })

  it('omits the home overlay for the SE and the status strip when hidden', () => {
    const se = calcularLayout(buscarAparelho('iphone-se-3'), 1, 'retrato', prefs)
    expect(se.home).toBeNull()
    const semStatus = calcularLayout(iphone, 1, 'retrato', { mostrarStatus: false, mostrarHome: true })
    // Island still drawn: strip shrinks to the cutout.
    expect(semStatus.status!.width).toBeLessThan(150)
  })
})

describe('posição da janela', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 }
  const l = calcularLayout(iphone, 1, 'retrato', prefs)

  it('default is bottom-right with 24px margin', () => {
    const p = posicaoPadrao(l, area)
    expect(p.x + l.corpo.x + l.corpo.width).toBe(1920 - 24)
    expect(p.y + l.corpo.y + l.corpo.height).toBe(1040 - 24)
  })

  it('restores a valid saved position', () => {
    expect(restaurarPosicao(l, { x: 300, y: 50 }, [area], area)).toEqual({ x: 300, y: 50 })
  })

  it('falls back to default when saved position is on a disconnected monitor', () => {
    const p = restaurarPosicao(l, { x: 2500, y: 100 }, [area], area)
    expect(p).toEqual(posicaoPadrao(l, area))
    expect(restaurarPosicao(l, { x: -4000, y: -4000 }, [area], area)).toEqual(posicaoPadrao(l, area))
    expect(restaurarPosicao(l, null, [area], area)).toEqual(posicaoPadrao(l, area))
  })

  it('accepts positions on a secondary monitor', () => {
    const segunda = { x: 1920, y: 0, width: 1280, height: 1000 }
    expect(restaurarPosicao(l, { x: 2100, y: 40 }, [area, segunda], area)).toEqual({ x: 2100, y: 40 })
  })

  it('pulls a half-visible body back inside', () => {
    const p = limitarNaArea(l, { x: 1700, y: 0 }, area)
    expect(p.x + l.corpo.x + l.corpo.width).toBeLessThanOrEqual(1920)
  })

  it('keeps the body center fixed when the layout changes', () => {
    const novo = calcularLayout(iphone, 0.7, 'retrato', prefs)
    const p = manterCentro(l, { x: 100, y: 100 }, novo)
    expect(Math.abs(p.x + novo.corpo.x + novo.corpo.width / 2 - (100 + l.corpo.x + l.corpo.width / 2))).toBeLessThanOrEqual(1)
  })
})

describe('preferências', () => {
  it('sanitizes garbage from disk', () => {
    const p = sanitizarPreferencias({ aparelhoId: 'x', escala: 3, rotacao: 'diagonal', recentes: ['javascript:alert(1)', 'https://ok.com/'], posicao: { x: 'a' } })
    expect(p.aparelhoId).toBe('iphone-16')
    expect(p.escala).toBeNull()
    expect(p.rotacao).toBe('retrato')
    expect(p.recentes).toEqual(['https://ok.com/'])
    expect(p.posicao).toBeNull()
    expect(sanitizarPreferencias('lixo').sempreNoTopo).toBe(true)
    // Above 100% Chromium cannot scale the page, so such a saved size is dropped.
    expect(sanitizarPreferencias({ escala: 1.151 }).escala).toBeNull()
    expect(sanitizarPreferencias({ escala: 0.83 }).escala).toBe(0.83)
  })
})
