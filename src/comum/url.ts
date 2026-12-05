/** URL normalization for the address field. Pure, no Electron imports. */

export type ResultadoUrl = { ok: true; url: string } | { ok: false; erro: string }

const ESQUEMA_COM_BARRAS = /^([a-z][a-z0-9+.-]*):\/\//i
const ESQUEMAS_PROIBIDOS = /^(javascript|data|file|mailto|tel|sms|about|chrome|devtools|intent|blob|ws|wss|ftp|view-source):/i

/** True for hostnames that belong to the local machine or a private network. */
export function hostLocal(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.test')) return true
  if (h === '::1' || h === '0.0.0.0') return true
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254)
}

function ipv4Valido(h: string): boolean {
  const partes = h.split('.')
  return partes.length === 4 && partes.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
}

function hostValido(hostname: string): boolean {
  const h = hostname.toLowerCase()
  if (!h) return false
  if (h.startsWith('[')) return true // IPv6 literal, already validated by URL()
  if (/^\d+(\.\d+)*$/.test(h)) return ipv4Valido(h)
  if (h === 'localhost') return true
  if (!h.includes('.')) return false
  return h.split('.').every((rotulo) => /^[a-z0-9¡-￿-]{1,63}$/i.test(rotulo) && !rotulo.startsWith('-') && !rotulo.endsWith('-'))
}

/**
 * Turns what the user typed into an absolute http(s) URL.
 * `localhost:5173` -> `http://localhost:5173/`, `viston.site` -> `https://viston.site/`.
 */
export function normalizarUrl(entrada: string): ResultadoUrl {
  const texto = (entrada ?? '').trim()
  if (!texto) return { ok: false, erro: 'Digite um endereço.' }
  if (/\s/.test(texto)) return { ok: false, erro: 'O endereço não pode ter espaços.' }

  let candidato: string
  const esquema = ESQUEMA_COM_BARRAS.exec(texto)
  if (esquema) {
    const nome = esquema[1].toLowerCase()
    if (nome !== 'http' && nome !== 'https') return { ok: false, erro: 'Só endereços http:// e https://.' }
    candidato = texto
  } else if (ESQUEMAS_PROIBIDOS.test(texto)) {
    return { ok: false, erro: 'Só endereços http:// e https://.' }
  } else {
    if (texto.startsWith('//')) return normalizarUrl('https:' + texto)
    const host = texto.split(/[/?#]/)[0].replace(/:\d*$/, '')
    const protocolo = hostLocal(host) ? 'http://' : 'https://'
    candidato = protocolo + texto
  }

  let url: URL
  try {
    url = new URL(candidato)
  } catch {
    return { ok: false, erro: 'Endereço inválido.' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, erro: 'Só endereços http:// e https://.' }
  if (url.username || url.password) return { ok: false, erro: 'Endereço com usuário e senha não é aceito.' }
  if (!hostValido(url.hostname)) return { ok: false, erro: 'Endereço inválido.' }
  return { ok: true, url: url.href }
}

/** True for http(s) URLs only. Used to vet navigations inside the device. */
export function esquemaPermitido(url: string): boolean {
  try {
    const p = new URL(url).protocol
    return p === 'http:' || p === 'https:'
  } catch {
    return false
  }
}

export function urlLocal(url: string): boolean {
  try {
    return hostLocal(new URL(url).hostname)
  } catch {
    return false
  }
}

/** Short form shown in recents: no protocol, no trailing slash. */
export function urlCurta(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

export function adicionarRecente(lista: string[], url: string, limite = 5): string[] {
  return [url, ...lista.filter((u) => u !== url)].slice(0, limite)
}
