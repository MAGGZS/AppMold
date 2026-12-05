/** SVG device frame generated from catalog data. Original drawing, no trademarks. */
import type { Aparelho, BotaoLateral, CorMoldura } from '../aparelhos/tipos'
import { PROJECAO_BOTOES, tamanhoCorpo } from '../comum/layout'

/** Horizontal padding in the SVG so side buttons are not clipped. */
export const FOLGA_SVG = PROJECAO_BOTOES + 2

function rr(x: number, y: number, w: number, h: number, r: number, extra = ''): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.max(0, r)}" ry="${Math.max(0, r)}" ${extra}/>`
}

function botao(b: BotaoLateral, alturaCorpo: number, larguraCorpo: number, faixa: number): string {
  const y = b.inicio * alturaCorpo
  const h = (b.fim - b.inicio) * alturaCorpo
  const esquerda = b.lado === 'esquerda'
  if (b.tipo === 'camera') {
    // Flush capacitive control: sapphire inset in the band, no protrusion.
    const x = esquerda ? 0.4 : larguraCorpo - faixa + 0.4
    return (
      rr(x, y, faixa - 0.8, h, (faixa - 0.8) / 2, 'fill="url(#safira)"') +
      rr(x + 0.5, y + 1, 0.6, h - 2, 0.3, 'fill="rgba(255,255,255,0.35)"')
    )
  }
  const p = PROJECAO_BOTOES
  const x = esquerda ? -p : larguraCorpo - 2
  const w = p + 2
  const raio = b.tipo === 'acao' ? 1.6 : 1.4
  const brilhoX = esquerda ? -p + 0.6 : larguraCorpo + p - 1.4
  return (
    rr(x, y, w, h, raio, 'fill="url(#botao)"') +
    rr(brilhoX, y + 1.5, 0.8, h - 3, 0.4, 'fill="rgba(255,255,255,0.45)"') +
    rr(x, y + h - 0.9, w, 0.9, 0.4, 'fill="rgba(0,0,0,0.25)"')
  )
}

export function svgMoldura(a: Aparelho, cor: CorMoldura): { svg: string; largura: number; altura: number } {
  const { width: W, height: H } = tamanhoCorpo(a)
  const m = a.moldura
  const f = m.faixaMetal
  const R = m.raioCorpo
  const [c0, c1, c2] = cor.metal
  const titanio = cor.acabamento === 'titanio'
  const vb = `${-FOLGA_SVG} 0 ${W + 2 * FOLGA_SVG} ${H}`

  const defs = `
  <defs>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c0}"/>
      <stop offset="${titanio ? 0.22 : 0.18}" stop-color="${c1}"/>
      <stop offset="0.5" stop-color="${c2}"/>
      <stop offset="${titanio ? 0.78 : 0.82}" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c0}"/>
    </linearGradient>
    <linearGradient id="botao" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${c2}"/>
      <stop offset="0.35" stop-color="${c0}"/>
      <stop offset="0.7" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <linearGradient id="safira" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a3d44"/>
      <stop offset="0.5" stop-color="#15171b"/>
      <stop offset="1" stop-color="#2c2f35"/>
    </linearGradient>
    <linearGradient id="brilhoVidro" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="rgba(255,255,255,0.10)"/>
      <stop offset="0.35" stop-color="rgba(255,255,255,0.02)"/>
      <stop offset="1" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <radialGradient id="botaoHome" cx="0.5" cy="0.45" r="0.6">
      <stop offset="0" stop-color="#1b1c1f"/>
      <stop offset="0.85" stop-color="#0c0c0e"/>
      <stop offset="1" stop-color="#2a2b2f"/>
    </radialGradient>
    ${
      titanio
        ? `<filter id="escovado" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9 0.02" numOctaves="2" seed="7" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.08 0"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>`
        : ''
    }
  </defs>`

  const botoes = m.botoes.map((b) => botao(b, H, W, f)).join('')
  const corpo = rr(0, 0, W, H, R, 'fill="url(#metal)"')
  const textura = titanio ? rr(0, 0, W, H, R, 'fill="#fff" filter="url(#escovado)"') : ''
  // Thin light rim on the outer edge and a dark seam where metal meets glass.
  const reflexo = rr(0.5, 0.5, W - 1, H - 1, R - 0.5, 'fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.8"')
  const contorno = rr(0, 0, W, H, R, 'fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="0.6"')
  const vidro = rr(f, f, W - 2 * f, H - 2 * f, R - f, 'fill="#060607"')
  const juncao = rr(f - 0.3, f - 0.3, W - 2 * f + 0.6, H - 2 * f + 0.6, R - f + 0.3, 'fill="none" stroke="rgba(0,0,0,0.75)" stroke-width="0.8"')
  const brilho = rr(f, f, W - 2 * f, H - 2 * f, R - f, 'fill="url(#brilhoVidro)"')
  const tela = `<rect id="tela" x="${m.bordaLateral}" y="${m.bordaTopo}" width="${a.largura}" height="${a.altura}" rx="${a.raioTela}" fill="#000"/>`

  // Antenna lines: small breaks in the metal band.
  const antena = cor.acabamento === 'vidro' || cor.acabamento === 'plastico'
    ? ''
    : [0.085, 0.915]
        .map((t) => `${rr(0, t * H, f, 1.6, 0, 'fill="rgba(0,0,0,0.28)"')}${rr(W - f, t * H, f, 1.6, 0, 'fill="rgba(0,0,0,0.28)"')}`)
        .join('')

  let extras = ''
  if (a.botaoHome) {
    const cx = W / 2
    const cy = H - m.bordaBase / 2
    const r = Math.min(30, m.bordaBase * 0.3)
    extras += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#botaoHome)" stroke="${c1}" stroke-width="1.6"/>`
    extras += `<circle cx="${cx}" cy="${cy}" r="${r - 2.5}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>`
    // Earpiece and front camera.
    extras += rr(cx - 23, m.bordaTopo / 2 - 2.5, 46, 5, 2.5, 'fill="#141416" stroke="#26272a" stroke-width="0.8"')
    extras += `<circle cx="${cx}" cy="${m.bordaTopo / 2 - 20}" r="4" fill="#0d1018" stroke="#22252b" stroke-width="0.8"/>`
    extras += `<circle cx="${cx - 0.9}" cy="${m.bordaTopo / 2 - 21}" r="1" fill="rgba(120,140,200,0.45)"/>`
    extras += `<circle cx="${cx - 44}" cy="${m.bordaTopo / 2}" r="2.6" fill="#0d0e10"/>`
  } else if (m.bordaTopo > 30) {
    // Older-style Android: earpiece slit and camera in the top bezel.
    const cx = W / 2
    extras += rr(cx - 26, m.bordaTopo / 2 - 2, 52, 4, 2, 'fill="#141416" stroke="#26272a" stroke-width="0.7"')
    extras += `<circle cx="${cx + 44}" cy="${m.bordaTopo / 2}" r="4" fill="#0d1018" stroke="#22252b" stroke-width="0.8"/>`
  } else {
    // Hairline earpiece in the top edge of modern phones.
    extras += rr(W / 2 - 22, f + 0.6, 44, 1.4, 0.7, 'fill="rgba(60,62,66,0.9)"')
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="none">${defs}${botoes}${corpo}${textura}${antena}${reflexo}${contorno}${vidro}${brilho}${juncao}${tela}${extras}</svg>`
  return { svg, largura: W + 2 * FOLGA_SVG, altura: H }
}

/** Signal / Wi-Fi / battery icons for the status bar. */
export function iconesStatus(plataforma: 'ios' | 'android', cor: string): string {
  if (plataforma === 'ios') {
    return `
    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><g fill="${cor}">
      <rect x="0" y="8" width="3" height="4" rx="0.8"/><rect x="5" y="5.5" width="3" height="6.5" rx="0.8"/>
      <rect x="10" y="3" width="3" height="9" rx="0.8"/><rect x="15" y="0" width="3" height="12" rx="0.8"/></g></svg>
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><g fill="${cor}">
      <path d="M8 2.2c2.4 0 4.6.9 6.3 2.5l1.2-1.3A10.8 10.8 0 0 0 8 .4 10.8 10.8 0 0 0 .5 3.4l1.2 1.3A9 9 0 0 1 8 2.2Z"/>
      <path d="M8 5.6c1.5 0 2.9.6 4 1.6l1.2-1.3A7.4 7.4 0 0 0 8 3.8c-2 0-3.8.8-5.2 2.1L4 7.2c1.1-1 2.5-1.6 4-1.6Z"/>
      <path d="M8 9c.6 0 1.2.2 1.6.6L8 11.4 6.4 9.6C6.8 9.2 7.4 9 8 9Z"/></g></svg>
    <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden="true">
      <rect x="0.5" y="0.5" width="22" height="12" rx="3.8" fill="none" stroke="${cor}" stroke-opacity="0.4"/>
      <rect x="2" y="2" width="19" height="9" rx="2.4" fill="${cor}"/>
      <path d="M24.5 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="${cor}" fill-opacity="0.45"/></svg>`
  }
  return `
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path fill="${cor}" d="M8 13.5 15.6 4A12.4 12.4 0 0 0 8 1.5 12.4 12.4 0 0 0 .4 4L8 13.5Z"/></svg>
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path fill="${cor}" d="M15 15V1L1 15h14Z"/></svg>
    <svg width="9" height="15" viewBox="0 0 9 16" aria-hidden="true"><rect x="2.8" y="0" width="3.4" height="2" rx="0.6" fill="${cor}"/><rect x="0.6" y="1.6" width="7.8" height="14" rx="1.6" fill="${cor}"/></svg>`
}
