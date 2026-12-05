/** Types shared between main process and renderers, plus preference sanitizing. */
import type { Aparelho, CorMoldura } from '../aparelhos/tipos'
import { APARELHO_PADRAO, CATALOGO } from '../aparelhos/catalogo'
import { ESCALA_LIVRE_MAX, ESCALA_LIVRE_MIN, type Layout, type Rotacao } from './layout'
import { esquemaPermitido } from './url'

export interface Preferencias {
  aparelhoId: string
  /** Chosen color per device id. */
  cores: Record<string, string>
  rotacao: Rotacao
  /** Scale chosen by the user; null = automatic fit. */
  escala: number | null
  sempreNoTopo: boolean
  mostrarStatus: boolean
  mostrarHome: boolean
  /** Inject --safe-area-inset-* CSS variables (fallback when CDP override is missing). */
  safeAreaCss: boolean
  recentes: string[]
  ultimaUrl: string | null
  posicao: { x: number; y: number } | null
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  aparelhoId: APARELHO_PADRAO,
  cores: {},
  rotacao: 'retrato',
  escala: null,
  sempreNoTopo: true,
  mostrarStatus: true,
  mostrarHome: true,
  safeAreaCss: false,
  recentes: [],
  ultimaUrl: null,
  posicao: null
}

/** Accepts anything read from disk and returns valid preferences. */
export function sanitizarPreferencias(bruto: unknown): Preferencias {
  const p: Preferencias = structuredClone(PREFERENCIAS_PADRAO)
  if (!bruto || typeof bruto !== 'object') return p
  const b = bruto as Record<string, unknown>
  if (typeof b.aparelhoId === 'string' && CATALOGO.some((a) => a.id === b.aparelhoId)) p.aparelhoId = b.aparelhoId
  if (b.cores && typeof b.cores === 'object') {
    for (const [k, v] of Object.entries(b.cores as Record<string, unknown>)) {
      if (typeof v === 'string' && CATALOGO.some((a) => a.id === k)) p.cores[k] = v
    }
  }
  if (b.rotacao === 'retrato' || b.rotacao === 'paisagem') p.rotacao = b.rotacao
  if (typeof b.escala === 'number' && b.escala >= ESCALA_LIVRE_MIN && b.escala <= ESCALA_LIVRE_MAX) p.escala = b.escala
  for (const k of ['sempreNoTopo', 'mostrarStatus', 'mostrarHome', 'safeAreaCss'] as const) {
    if (typeof b[k] === 'boolean') p[k] = b[k] as boolean
  }
  if (Array.isArray(b.recentes)) p.recentes = b.recentes.filter((u): u is string => typeof u === 'string' && esquemaPermitido(u)).slice(0, 5)
  if (typeof b.ultimaUrl === 'string' && esquemaPermitido(b.ultimaUrl)) p.ultimaUrl = b.ultimaUrl
  const pos = b.posicao as Record<string, unknown> | null | undefined
  if (pos && typeof pos.x === 'number' && typeof pos.y === 'number' && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
    p.posicao = { x: Math.round(pos.x), y: Math.round(pos.y) }
  }
  return p
}

export type Modo = 'inicio' | 'site' | 'erro'

export interface InfoErro {
  url: string
  motivo: string
  codigo: number
  local: boolean
  /** Epoch ms until which automatic retries keep running (localhost only). */
  tentandoAte: number | null
}

export interface EstadoTela {
  aparelho: Aparelho
  cor: CorMoldura
  layout: Layout
  modo: Modo
  url: string | null
  carregando: boolean
  barraAberta: boolean
  erro: InfoErro | null
  recentes: string[]
  mostrarStatus: boolean
  /** Status bar text color, sampled from the page behind it. */
  corStatus: 'claro' | 'escuro'
}

export type Animacao =
  | { tipo: 'girar'; de: number; para: number; duracao: number }
  | { tipo: 'sumir'; duracao: number }
  | { tipo: 'aparecer'; duracao: number }

export type Papel = 'moldura' | 'status' | 'home' | 'overlay'
