import type { Aparelho, BotaoLateral, CorMoldura } from './tipos'

/*
 * Device catalog.
 *
 * Sources for viewport, device pixel ratio and safe areas:
 *  - iPhone 16 family: Use Your Loaf, "iPhone 16 Screen Sizes"
 *    https://useyourloaf.com/blog/iphone-16-screen-sizes/
 *    (16/16 Plus: status bar 54, safe top 59, bottom 34, landscape 59/21;
 *     16 Pro/Pro Max: status bar 54, safe top 62, bottom 34, landscape 62/20.)
 *  - iPhone SE (3rd gen): Apple HIG "Layout" device table
 *    https://developer.apple.com/design/human-interface-guidelines/layout
 *    (375 x 667 pt @2x, status bar 20.)
 *  - Galaxy S24: Samsung spec sheet 1080 x 2340 px; Chrome reports DPR 3,
 *    so 360 x 780 CSS px. https://www.samsung.com/global/galaxy/galaxy-s24/specs/
 *  - Pixel 9: Google Store spec sheet 1080 x 2424 px, 422 ppi
 *    https://store.google.com/product/pixel_9_specs ; DPR 2.625 and 412 x 924
 *    per the Chromium DevTools device preset review
 *    https://groups.google.com/a/chromium.org/g/devtools-reviews/c/r-Qw_-wrdNI
 *  - Generic compact Android: classic 360 x 640 @2 test size (Chrome DevTools
 *    "Galaxy S5"-class preset).
 *
 * Bezel widths, corner radii and button positions are approximations derived
 * from the manufacturers' published body dimensions (mm) scaled to CSS px.
 * The frames are original drawings: no images, logos or trademarks are used.
 */

const UA_IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'

/** Chrome on Android uses the reduced UA string ("Android 10; K") since Chrome 110. */
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{chrome}.0.0.0 Mobile Safari/537.36'

const INDICADOR_IOS = { largura: 134, altura: 5, margemBase: 8 }
const BARRA_GESTOS = { largura: 108, altura: 4, margemBase: 7 }

const coresIphone16: CorMoldura[] = [
  { id: 'preto', nome: 'Preto', metal: ['#5b5e63', '#2c2e32', '#151618'], acabamento: 'aluminio' },
  { id: 'branco', nome: 'Branco', metal: ['#fbfbf9', '#dcdcd8', '#b9b9b4'], acabamento: 'aluminio' },
  { id: 'ultramarino', nome: 'Ultramarino', metal: ['#9aa8f2', '#5d6fd8', '#3a47a6'], acabamento: 'aluminio' },
  { id: 'verde-agua', nome: 'Verde-água', metal: ['#c8ebe4', '#8fc8bd', '#5f9c90'], acabamento: 'aluminio' },
  { id: 'rosa', nome: 'Rosa', metal: ['#fde2ea', '#efb5c7', '#c8869b'], acabamento: 'aluminio' }
]

const coresIphone16Pro: CorMoldura[] = [
  { id: 'titanio-natural', nome: 'Titânio natural', metal: ['#e1dbd0', '#b7afa2', '#857e72'], acabamento: 'titanio' },
  { id: 'titanio-preto', nome: 'Titânio preto', metal: ['#6a6863', '#3c3b38', '#1f1e1c'], acabamento: 'titanio' },
  { id: 'titanio-branco', nome: 'Titânio branco', metal: ['#f6f4ef', '#dedbd3', '#b4b0a7'], acabamento: 'titanio' },
  { id: 'titanio-deserto', nome: 'Titânio deserto', metal: ['#ecd2b0', '#c6a47c', '#94754f'], acabamento: 'titanio' }
]

const botoesIphone16: BotaoLateral[] = [
  { lado: 'esquerda', tipo: 'acao', inicio: 0.145, fim: 0.185 },
  { lado: 'esquerda', tipo: 'volume-mais', inicio: 0.235, fim: 0.305 },
  { lado: 'esquerda', tipo: 'volume-menos', inicio: 0.33, fim: 0.4 },
  { lado: 'direita', tipo: 'power', inicio: 0.25, fim: 0.36 },
  { lado: 'direita', tipo: 'camera', inicio: 0.58, fim: 0.66 }
]

export const CATALOGO: Aparelho[] = [
  {
    id: 'iphone-16',
    nome: 'iPhone 16',
    fabricante: 'Apple',
    plataforma: 'ios',
    largura: 393,
    altura: 852,
    deviceScaleFactor: 3,
    userAgent: UA_IOS,
    navigatorPlatform: 'iPhone',
    safeArea: {
      retrato: { top: 59, bottom: 34, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 21, left: 59, right: 59 }
    },
    alturaBarraStatus: 54,
    raioTela: 55,
    recorte: { tipo: 'ilha', x: 133.5, y: 11, largura: 126, altura: 37 },
    indicadorHome: INDICADOR_IOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 18,
      bordaTopo: 18,
      bordaBase: 18,
      faixaMetal: 4.5,
      raioCorpo: 73,
      botoes: botoesIphone16,
      cores: coresIphone16
    }
  },
  {
    id: 'iphone-16-plus',
    nome: 'iPhone 16 Plus',
    fabricante: 'Apple',
    plataforma: 'ios',
    largura: 430,
    altura: 932,
    deviceScaleFactor: 3,
    userAgent: UA_IOS,
    navigatorPlatform: 'iPhone',
    safeArea: {
      retrato: { top: 59, bottom: 34, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 21, left: 59, right: 59 }
    },
    alturaBarraStatus: 54,
    raioTela: 55,
    recorte: { tipo: 'ilha', x: 152, y: 11, largura: 126, altura: 37 },
    indicadorHome: INDICADOR_IOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 18,
      bordaTopo: 18,
      bordaBase: 18,
      faixaMetal: 4.5,
      raioCorpo: 73,
      botoes: botoesIphone16,
      cores: [
        coresIphone16[0],
        coresIphone16[1],
        { id: 'verde-agua', nome: 'Verde-água', metal: ['#c8ebe4', '#8fc8bd', '#5f9c90'], acabamento: 'aluminio' },
        { id: 'ultramarino', nome: 'Ultramarino', metal: ['#9aa8f2', '#5d6fd8', '#3a47a6'], acabamento: 'aluminio' }
      ]
    }
  },
  {
    id: 'iphone-16-pro',
    nome: 'iPhone 16 Pro',
    fabricante: 'Apple',
    plataforma: 'ios',
    largura: 402,
    altura: 874,
    deviceScaleFactor: 3,
    userAgent: UA_IOS,
    navigatorPlatform: 'iPhone',
    safeArea: {
      retrato: { top: 62, bottom: 34, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 20, left: 62, right: 62 }
    },
    alturaBarraStatus: 54,
    raioTela: 62,
    recorte: { tipo: 'ilha', x: 138.5, y: 14, largura: 125, altura: 37 },
    indicadorHome: INDICADOR_IOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 14,
      bordaTopo: 14,
      bordaBase: 14,
      faixaMetal: 3.5,
      raioCorpo: 76,
      botoes: botoesIphone16,
      cores: coresIphone16Pro
    }
  },
  {
    id: 'iphone-16-pro-max',
    nome: 'iPhone 16 Pro Max',
    fabricante: 'Apple',
    plataforma: 'ios',
    largura: 440,
    altura: 956,
    deviceScaleFactor: 3,
    userAgent: UA_IOS,
    navigatorPlatform: 'iPhone',
    safeArea: {
      retrato: { top: 62, bottom: 34, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 20, left: 62, right: 62 }
    },
    alturaBarraStatus: 54,
    raioTela: 62,
    recorte: { tipo: 'ilha', x: 157.5, y: 14, largura: 125, altura: 37 },
    indicadorHome: INDICADOR_IOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 14,
      bordaTopo: 14,
      bordaBase: 14,
      faixaMetal: 3.5,
      raioCorpo: 76,
      botoes: botoesIphone16,
      cores: coresIphone16Pro
    }
  },
  {
    id: 'iphone-se-3',
    nome: 'iPhone SE (3ª geração)',
    fabricante: 'Apple',
    plataforma: 'ios',
    largura: 375,
    altura: 667,
    deviceScaleFactor: 2,
    userAgent: UA_IOS,
    navigatorPlatform: 'iPhone',
    safeArea: {
      retrato: { top: 20, bottom: 0, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 0, left: 0, right: 0 }
    },
    alturaBarraStatus: 20,
    raioTela: 0,
    recorte: { tipo: 'nenhum', x: 0, y: 0, largura: 0, altura: 0 },
    indicadorHome: null,
    botaoHome: true,
    moldura: {
      bordaLateral: 24,
      bordaTopo: 104,
      bordaBase: 104,
      faixaMetal: 4,
      raioCorpo: 62,
      botoes: [
        { lado: 'esquerda', tipo: 'acao', inicio: 0.11, fim: 0.15 },
        { lado: 'esquerda', tipo: 'volume-mais', inicio: 0.2, fim: 0.26 },
        { lado: 'esquerda', tipo: 'volume-menos', inicio: 0.285, fim: 0.345 },
        { lado: 'direita', tipo: 'power', inicio: 0.2, fim: 0.28 }
      ],
      cores: [
        { id: 'meia-noite', nome: 'Meia-noite', metal: ['#4b5058', '#23272d', '#121418'], acabamento: 'vidro' },
        { id: 'estelar', nome: 'Estelar', metal: ['#fbf8f2', '#e9e2d6', '#c3baa9'], acabamento: 'vidro' },
        { id: 'vermelho', nome: 'Vermelho', metal: ['#ee5a66', '#c32433', '#8a1420'], acabamento: 'vidro' }
      ]
    }
  },
  {
    id: 'galaxy-s24',
    nome: 'Samsung Galaxy S24',
    fabricante: 'Samsung',
    plataforma: 'android',
    largura: 360,
    altura: 780,
    deviceScaleFactor: 3,
    userAgent: UA_ANDROID,
    navigatorPlatform: 'Linux armv81',
    uaMetadata: { platform: 'Android', platformVersion: '15.0.0', model: 'SM-S921B', architecture: '' },
    safeArea: {
      retrato: { top: 32, bottom: 24, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 24, left: 32, right: 0 }
    },
    alturaBarraStatus: 32,
    raioTela: 30,
    recorte: { tipo: 'furo', x: 174.5, y: 10, largura: 11, altura: 11 },
    indicadorHome: BARRA_GESTOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 11,
      bordaTopo: 11,
      bordaBase: 12,
      faixaMetal: 3,
      raioCorpo: 42,
      botoes: [
        { lado: 'direita', tipo: 'volume', inicio: 0.18, fim: 0.31 },
        { lado: 'direita', tipo: 'power', inicio: 0.36, fim: 0.42 }
      ],
      cores: [
        { id: 'preto-onix', nome: 'Preto ônix', metal: ['#5a5b60', '#2b2b2f', '#141416'], acabamento: 'aluminio' },
        { id: 'cinza', nome: 'Cinza', metal: ['#d5d7da', '#9a9ca0', '#6c6e72'], acabamento: 'aluminio' },
        { id: 'violeta', nome: 'Violeta', metal: ['#e7dcf4', '#c4b2de', '#8f7db0'], acabamento: 'aluminio' },
        { id: 'amarelo', nome: 'Amarelo', metal: ['#fbf1c4', '#ecd88a', '#b9a557'], acabamento: 'aluminio' }
      ]
    }
  },
  {
    id: 'pixel-9',
    nome: 'Google Pixel 9',
    fabricante: 'Google',
    plataforma: 'android',
    largura: 412,
    altura: 924,
    deviceScaleFactor: 2.625,
    userAgent: UA_ANDROID,
    navigatorPlatform: 'Linux armv81',
    uaMetadata: { platform: 'Android', platformVersion: '15.0.0', model: 'Pixel 9', architecture: '' },
    safeArea: {
      retrato: { top: 40, bottom: 24, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 24, left: 40, right: 0 }
    },
    alturaBarraStatus: 40,
    raioTela: 44,
    recorte: { tipo: 'furo', x: 199, y: 13, largura: 14, altura: 14 },
    indicadorHome: BARRA_GESTOS,
    botaoHome: false,
    moldura: {
      bordaLateral: 15,
      bordaTopo: 15,
      bordaBase: 15,
      faixaMetal: 4.5,
      raioCorpo: 60,
      botoes: [
        { lado: 'direita', tipo: 'power', inicio: 0.2, fim: 0.27 },
        { lado: 'direita', tipo: 'volume', inicio: 0.3, fim: 0.42 }
      ],
      cores: [
        { id: 'obsidiana', nome: 'Obsidiana', metal: ['#5e6064', '#2c2d30', '#151617'], acabamento: 'aluminio' },
        { id: 'porcelana', nome: 'Porcelana', metal: ['#fbf8f2', '#e8e1d4', '#bdb4a5'], acabamento: 'aluminio' },
        { id: 'menta', nome: 'Menta', metal: ['#e1f4e8', '#b7dfc6', '#7fac91'], acabamento: 'aluminio' },
        { id: 'peonia', nome: 'Peônia', metal: ['#fcd3e4', '#f19fc1', '#c26a90'], acabamento: 'aluminio' }
      ]
    }
  },
  {
    id: 'android-compacto',
    nome: 'Android compacto (360 × 640)',
    fabricante: 'Genérico',
    plataforma: 'android',
    largura: 360,
    altura: 640,
    deviceScaleFactor: 2,
    userAgent: UA_ANDROID,
    navigatorPlatform: 'Linux armv81',
    uaMetadata: { platform: 'Android', platformVersion: '12.0.0', model: 'Generic Compact', architecture: '' },
    safeArea: {
      retrato: { top: 24, bottom: 0, left: 0, right: 0 },
      paisagem: { top: 0, bottom: 0, left: 0, right: 0 }
    },
    alturaBarraStatus: 24,
    raioTela: 10,
    recorte: { tipo: 'nenhum', x: 0, y: 0, largura: 0, altura: 0 },
    indicadorHome: null,
    botaoHome: false,
    moldura: {
      bordaLateral: 12,
      bordaTopo: 46,
      bordaBase: 46,
      faixaMetal: 3,
      raioCorpo: 40,
      botoes: [
        { lado: 'direita', tipo: 'power', inicio: 0.22, fim: 0.3 },
        { lado: 'esquerda', tipo: 'volume', inicio: 0.2, fim: 0.33 }
      ],
      cores: [
        { id: 'grafite', nome: 'Grafite', metal: ['#5c6066', '#34373c', '#1c1e21'], acabamento: 'plastico' },
        { id: 'azul', nome: 'Azul', metal: ['#7fa9ee', '#2f6fd6', '#1b4594'], acabamento: 'plastico' }
      ]
    }
  }
]

export const APARELHO_PADRAO = 'iphone-16'

export function buscarAparelho(id: string | undefined): Aparelho {
  return CATALOGO.find((a) => a.id === id) ?? CATALOGO.find((a) => a.id === APARELHO_PADRAO)!
}

export function buscarCor(aparelho: Aparelho, corId: string | undefined): CorMoldura {
  return aparelho.moldura.cores.find((c) => c.id === corId) ?? aparelho.moldura.cores[0]
}

/** Fills the `{chrome}` placeholder with the running Chromium major version. */
export function userAgentDe(aparelho: Aparelho, chromeMajor: string): string {
  return aparelho.userAgent.replace('{chrome}', chromeMajor)
}
