/**
 * Reads what to open from the command line or an appmold:// link.
 * Pure, no Electron imports.
 *
 *   AppMold.exe --url localhost:5173 --device pixel-9 --landscape
 *   AppMold.exe --url localhost:5173 --capture C:\tmp\mobile.png --wait 1500
 *   appmold://open?url=localhost:5173&device=iphone-16-pro&rotation=landscape
 *
 * `--capture` and `--wait` are honored only from the command line. A link can
 * be clicked on any web page, so it must never be able to write files.
 */
import type { Rotacao } from './layout'
import { normalizarUrl } from './url'

export const PROTOCOLO = 'appmold'

export interface Pedido {
  url?: string
  aparelho?: string
  rotacao?: Rotacao
  /** Absolute path of a .png to write once the page has loaded. */
  captura?: string
  /** Extra delay before the capture, in ms. */
  espera?: number
  /** Quit after writing the capture. */
  sair?: boolean
}

const ESPERA_MAX = 30_000

function rotacaoDe(v: string | undefined): Rotacao | undefined {
  const t = (v ?? '').toLowerCase()
  if (t === 'landscape' || t === 'paisagem') return 'paisagem'
  if (t === 'portrait' || t === 'retrato') return 'retrato'
  return undefined
}

function caminhoPngAbsoluto(v: string | undefined): string | undefined {
  if (!v) return undefined
  const absoluto = /^[a-z]:[\\/]/i.test(v) || v.startsWith('/') || v.startsWith('\\\\')
  return absoluto && /\.png$/i.test(v) ? v : undefined
}

function lerLink(link: string, ids: readonly string[]): Pedido {
  let u: URL
  try {
    u = new URL(link)
  } catch {
    return {}
  }
  if (u.protocol !== `${PROTOCOLO}:`) return {}
  const p: Pedido = {}
  const url = u.searchParams.get('url')
  if (url) {
    const r = normalizarUrl(url)
    if (r.ok) p.url = r.url
  }
  const aparelho = u.searchParams.get('device') ?? undefined
  if (aparelho && ids.includes(aparelho)) p.aparelho = aparelho
  const rot = rotacaoDe(u.searchParams.get('rotation') ?? undefined)
  if (rot) p.rotacao = rot
  return p
}

/**
 * `argv` is the full process argv. Unknown arguments (Chromium switches,
 * the app path in dev) are ignored.
 */
export function lerPedido(argv: readonly string[], ids: readonly string[]): Pedido {
  const p: Pedido = {}
  const valor = (i: number, nome: string): [string | undefined, number] => {
    const a = argv[i]
    if (a.startsWith(`--${nome}=`)) return [a.slice(nome.length + 3), i]
    const prox = argv[i + 1]
    return prox !== undefined && !prox.startsWith('--') ? [prox, i + 1] : [undefined, i]
  }

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.toLowerCase().startsWith(`${PROTOCOLO}:`)) {
      Object.assign(p, lerLink(a, ids))
      continue
    }
    const nome = /^--([a-z]+)(=|$)/.exec(a)?.[1]
    switch (nome) {
      case 'url': {
        const [v, j] = valor(i, nome)
        i = j
        const r = v ? normalizarUrl(v) : null
        if (r?.ok) p.url = r.url
        break
      }
      case 'device': {
        const [v, j] = valor(i, nome)
        i = j
        if (v && ids.includes(v)) p.aparelho = v
        break
      }
      case 'rotation': {
        const [v, j] = valor(i, nome)
        i = j
        const rot = rotacaoDe(v)
        if (rot) p.rotacao = rot
        break
      }
      case 'landscape':
        p.rotacao = 'paisagem'
        break
      case 'portrait':
        p.rotacao = 'retrato'
        break
      case 'capture': {
        const [v, j] = valor(i, nome)
        i = j
        const c = caminhoPngAbsoluto(v)
        if (c) p.captura = c
        break
      }
      case 'wait': {
        const [v, j] = valor(i, nome)
        i = j
        const n = Number(v)
        if (Number.isFinite(n) && n >= 0) p.espera = Math.min(Math.round(n), ESPERA_MAX)
        break
      }
      case 'exit':
        p.sair = true
        break
    }
  }
  if (!p.captura) {
    delete p.espera
    delete p.sair
  }
  return p
}

export function pedidoVazio(p: Pedido): boolean {
  return !p.url && !p.aparelho && !p.rotacao && !p.captura
}
