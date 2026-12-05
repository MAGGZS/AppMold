import { app } from 'electron'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { sanitizarPreferencias, type Preferencias } from '../comum/estado'

/** Small JSON store in userData. Writes are debounced and atomic (temp file + rename). */
export class Persistencia {
  private readonly arquivo: string
  private timer: NodeJS.Timeout | null = null
  private pendente: Preferencias | null = null

  constructor(arquivo = join(app.getPath('userData'), 'estado.json')) {
    this.arquivo = arquivo
  }

  carregar(): Preferencias {
    try {
      return sanitizarPreferencias(JSON.parse(readFileSync(this.arquivo, 'utf8')))
    } catch {
      return sanitizarPreferencias(null)
    }
  }

  salvar(prefs: Preferencias): void {
    this.pendente = structuredClone(prefs)
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => this.gravarAgora(), 400)
  }

  gravarAgora(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (!this.pendente) return
    try {
      mkdirSync(dirname(this.arquivo), { recursive: true })
      const tmp = this.arquivo + '.tmp'
      writeFileSync(tmp, JSON.stringify(this.pendente, null, 2), 'utf8')
      renameSync(tmp, this.arquivo)
      this.pendente = null
    } catch (e) {
      console.error('[AppMold] falha ao salvar estado:', e)
    }
  }
}
