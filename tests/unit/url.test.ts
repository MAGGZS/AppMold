import { describe, expect, it } from 'vitest'
import { adicionarRecente, esquemaPermitido, hostLocal, normalizarUrl, urlCurta } from '../../src/comum/url'

const ok = (entrada: string) => {
  const r = normalizarUrl(entrada)
  if (!r.ok) throw new Error(`esperava ok para "${entrada}", veio: ${r.erro}`)
  return r.url
}
const falha = (entrada: string) => {
  const r = normalizarUrl(entrada)
  expect(r.ok, entrada).toBe(false)
  return r.ok ? '' : r.erro
}

describe('normalizarUrl', () => {
  it('uses http:// for localhost and local IPs', () => {
    expect(ok('localhost:5173')).toBe('http://localhost:5173/')
    expect(ok('localhost')).toBe('http://localhost/')
    expect(ok('192.168.0.10:3000')).toBe('http://192.168.0.10:3000/')
    expect(ok('127.0.0.1:8080/app')).toBe('http://127.0.0.1:8080/app')
    expect(ok('10.0.0.5')).toBe('http://10.0.0.5/')
    expect(ok('172.20.1.1:4000')).toBe('http://172.20.1.1:4000/')
    expect(ok('meuapp.local:3000')).toBe('http://meuapp.local:3000/')
    expect(ok('app.localhost:5173')).toBe('http://app.localhost:5173/')
  })

  it('uses https:// for public hosts', () => {
    expect(ok('viston.site')).toBe('https://viston.site/')
    expect(ok('github.com/user/repo?x=1#y')).toBe('https://github.com/user/repo?x=1#y')
    expect(ok('8.8.8.8')).toBe('https://8.8.8.8/')
    expect(ok('172.32.0.1')).toBe('https://172.32.0.1/')
  })

  it('keeps an explicit http(s) scheme', () => {
    expect(ok('https://example.com')).toBe('https://example.com/')
    expect(ok('http://example.com/a')).toBe('http://example.com/a')
    expect(ok('HTTPS://Example.COM')).toBe('https://example.com/')
    expect(ok('  https://example.com  ')).toBe('https://example.com/')
  })

  it('rejects other schemes', () => {
    expect(falha('ftp://example.com')).toMatch(/http/)
    expect(falha('javascript:alert(1)')).toMatch(/http/)
    expect(falha('file:///C:/x.html')).toMatch(/http/)
    expect(falha('mailto:a@b.com')).toMatch(/http/)
    expect(falha('data:text/html,hi')).toMatch(/http/)
  })

  it('rejects garbage', () => {
    falha('')
    falha('   ')
    falha('não é url')
    falha('palavra')
    falha('http://')
    falha('999.1.1.1')
    falha('-ruim.com')
    falha('https://user:senha@site.com')
  })
})

describe('helpers', () => {
  it('hostLocal', () => {
    expect(hostLocal('localhost')).toBe(true)
    expect(hostLocal('[::1]')).toBe(true)
    expect(hostLocal('192.168.1.1')).toBe(true)
    expect(hostLocal('example.com')).toBe(false)
    expect(hostLocal('172.15.0.1')).toBe(false)
  })

  it('esquemaPermitido', () => {
    expect(esquemaPermitido('https://a.com')).toBe(true)
    expect(esquemaPermitido('http://a.com')).toBe(true)
    expect(esquemaPermitido('intent://x')).toBe(false)
    expect(esquemaPermitido('tel:123')).toBe(false)
    expect(esquemaPermitido('lixo')).toBe(false)
  })

  it('urlCurta', () => {
    expect(urlCurta('https://viston.site/')).toBe('viston.site')
    expect(urlCurta('http://localhost:5173/app')).toBe('localhost:5173/app')
  })

  it('adicionarRecente keeps 5 unique, newest first', () => {
    let l: string[] = []
    for (const u of ['a', 'b', 'c', 'd', 'e', 'f']) l = adicionarRecente(l, u)
    expect(l).toEqual(['f', 'e', 'd', 'c', 'b'])
    expect(adicionarRecente(l, 'c')).toEqual(['c', 'f', 'e', 'd', 'b'])
  })
})
