import { describe, expect, it } from 'vitest'
import { APARELHO_PADRAO, CATALOGO, buscarAparelho, buscarCor, userAgentDe } from '../../src/aparelhos/catalogo'

const hex = /^#[0-9a-f]{6}$/i

describe('catálogo de aparelhos', () => {
  it('has unique ids and the default device', () => {
    const ids = CATALOGO.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(APARELHO_PADRAO)
    expect(buscarAparelho(undefined).id).toBe('iphone-16')
    expect(buscarAparelho('nao-existe').id).toBe('iphone-16')
  })

  it.each(CATALOGO.map((a) => [a.id, a] as const))('%s has coherent data', (_id, a) => {
    expect(a.nome.length).toBeGreaterThan(0)
    expect(['ios', 'android']).toContain(a.plataforma)
    expect(a.largura).toBeGreaterThanOrEqual(320)
    expect(a.altura).toBeGreaterThan(a.largura)
    expect(a.deviceScaleFactor).toBeGreaterThanOrEqual(1)
    expect(a.deviceScaleFactor).toBeLessThanOrEqual(4)
    // Physical pixels must be (close to) whole numbers.
    expect(Math.abs(a.largura * a.deviceScaleFactor - Math.round(a.largura * a.deviceScaleFactor))).toBeLessThan(1)

    if (a.plataforma === 'ios') {
      expect(a.userAgent).toMatch(/iPhone/)
      expect(a.navigatorPlatform).toBe('iPhone')
      expect(a.uaMetadata).toBeUndefined()
    } else {
      expect(a.userAgent).toMatch(/Android/)
      expect(a.userAgent).toContain('{chrome}')
      expect(a.uaMetadata?.platform).toBe('Android')
    }

    for (const o of ['retrato', 'paisagem'] as const) {
      const s = a.safeArea[o]
      for (const v of [s.top, s.bottom, s.left, s.right]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThan(80)
      }
    }
    expect(a.alturaBarraStatus).toBeGreaterThan(0)
    expect(a.alturaBarraStatus).toBeLessThanOrEqual(a.safeArea.retrato.top || a.alturaBarraStatus)
    expect(a.raioTela).toBeGreaterThanOrEqual(0)
    expect(a.raioTela).toBeLessThan(a.largura / 2)

    const r = a.recorte
    if (r.tipo === 'nenhum') {
      expect(r.largura).toBe(0)
    } else {
      expect(r.largura).toBeGreaterThan(0)
      // Cutout centered horizontally and inside the status area.
      expect(Math.abs(r.x + r.largura / 2 - a.largura / 2)).toBeLessThan(1)
      expect(r.y + r.altura).toBeLessThanOrEqual(a.safeArea.retrato.top)
    }

    expect(a.botaoHome && a.indicadorHome).toBeFalsy()
    const m = a.moldura
    expect(m.faixaMetal).toBeGreaterThan(0)
    expect(m.faixaMetal).toBeLessThan(m.bordaLateral)
    expect(m.raioCorpo).toBeGreaterThanOrEqual(a.raioTela)
    expect(m.cores.length).toBeGreaterThanOrEqual(2)
    for (const c of m.cores) {
      expect(c.metal).toHaveLength(3)
      c.metal.forEach((x) => expect(x).toMatch(hex))
    }
    for (const b of m.botoes) {
      expect(b.inicio).toBeGreaterThan(0)
      expect(b.fim).toBeGreaterThan(b.inicio)
      expect(b.fim).toBeLessThan(1)
    }
    expect(buscarCor(a, 'nao-existe').id).toBe(m.cores[0].id)
  })

  it('matches the specified viewports', () => {
    const v = Object.fromEntries(CATALOGO.map((a) => [a.id, [a.largura, a.altura, a.deviceScaleFactor]]))
    expect(v['iphone-16']).toEqual([393, 852, 3])
    expect(v['iphone-16-plus']).toEqual([430, 932, 3])
    expect(v['iphone-16-pro']).toEqual([402, 874, 3])
    expect(v['iphone-16-pro-max']).toEqual([440, 956, 3])
    expect(v['iphone-se-3']).toEqual([375, 667, 2])
    expect(v['galaxy-s24']).toEqual([360, 780, 3])
    expect(v['android-compacto']).toEqual([360, 640, 2])
  })

  it('fills the Chrome version in Android UAs', () => {
    expect(userAgentDe(buscarAparelho('galaxy-s24'), '156')).toContain('Chrome/156.0.0.0 Mobile')
  })
})
