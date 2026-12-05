/**
 * Data model for one emulated device. Every number is in CSS pixels
 * (iOS "points" / Android "dp") unless the name says otherwise.
 */

export type Plataforma = 'ios' | 'android'

export type TipoRecorte = 'ilha' | 'notch' | 'furo' | 'nenhum'

export type TipoBotao = 'volume-mais' | 'volume-menos' | 'power' | 'acao' | 'camera' | 'volume'

export interface Insets {
  top: number
  bottom: number
  left: number
  right: number
}

export interface CorMoldura {
  id: string
  nome: string
  /** Metal band gradient: light, mid, dark. */
  metal: [string, string, string]
  /** Back/frame finish: 'aluminio' is satin, 'titanio' brushed, 'plastico' matte. */
  acabamento: 'aluminio' | 'titanio' | 'plastico' | 'vidro'
}

export interface BotaoLateral {
  lado: 'esquerda' | 'direita'
  tipo: TipoBotao
  /** Start and end as a fraction of the body height (0 = top). */
  inicio: number
  fim: number
}

export interface Recorte {
  tipo: TipoRecorte
  /** Rectangle relative to the screen's top-left corner, portrait. */
  x: number
  y: number
  largura: number
  altura: number
}

export interface Aparelho {
  id: string
  nome: string
  fabricante: string
  plataforma: Plataforma
  /** CSS viewport in portrait. */
  largura: number
  altura: number
  deviceScaleFactor: number
  /** User agent. `{chrome}` is replaced by the running Chromium major version. */
  userAgent: string
  /** navigator.platform value. */
  navigatorPlatform: string
  /** Client hints metadata (Android only; iOS Safari exposes none). */
  uaMetadata?: {
    platform: string
    platformVersion: string
    model: string
    architecture: string
  }
  safeArea: {
    retrato: Insets
    paisagem: Insets
  }
  alturaBarraStatus: number
  raioTela: number
  recorte: Recorte
  /** Home indicator / gesture bar size, or null when there is a physical home button. */
  indicadorHome: { largura: number; altura: number; margemBase: number } | null
  botaoHome: boolean
  moldura: {
    /** Black glass border between metal band and screen. */
    bordaLateral: number
    bordaTopo: number
    bordaBase: number
    /** Width of the visible metal band around the glass. */
    faixaMetal: number
    raioCorpo: number
    botoes: BotaoLateral[]
    cores: CorMoldura[]
  }
}
