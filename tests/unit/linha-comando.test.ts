import { describe, expect, it } from 'vitest'
import { lerPedido, pedidoVazio } from '../../src/comum/linha-comando'

const ids = ['iphone-16', 'pixel-9']
const exe = 'C:\\Program Files\\AppMold\\AppMold.exe'

describe('lerPedido', () => {
  it('reads --url with a space or an equals sign', () => {
    expect(lerPedido([exe, '--url', 'localhost:5173'], ids).url).toBe('http://localhost:5173/')
    expect(lerPedido([exe, '--url=example.com/a'], ids).url).toBe('https://example.com/a')
  })

  it('ignores the dev app path and Chromium switches', () => {
    const p = lerPedido(['electron.exe', '.', '--allow-file-access-from-files', '--url', 'localhost:3000'], ids)
    expect(p).toEqual({ url: 'http://localhost:3000/' })
  })

  it('accepts only catalog devices', () => {
    expect(lerPedido([exe, '--device', 'pixel-9'], ids).aparelho).toBe('pixel-9')
    expect(lerPedido([exe, '--device', 'nokia-3310'], ids).aparelho).toBeUndefined()
  })

  it('reads orientation', () => {
    expect(lerPedido([exe, '--landscape'], ids).rotacao).toBe('paisagem')
    expect(lerPedido([exe, '--rotation', 'portrait'], ids).rotacao).toBe('retrato')
  })

  it('rejects unsafe URLs', () => {
    expect(lerPedido([exe, '--url', 'javascript:alert(1)'], ids).url).toBeUndefined()
    expect(lerPedido([exe, '--url', 'file:///C:/x'], ids).url).toBeUndefined()
  })

  it('reads capture options only with an absolute .png path', () => {
    expect(lerPedido([exe, '--capture', 'C:\\tmp\\a.png', '--wait', '1500', '--exit'], ids)).toEqual({
      captura: 'C:\\tmp\\a.png',
      espera: 1500,
      sair: true
    })
    expect(lerPedido([exe, '--capture', 'a.png'], ids).captura).toBeUndefined()
    expect(lerPedido([exe, '--capture', 'C:\\tmp\\a.exe'], ids).captura).toBeUndefined()
    expect(lerPedido([exe, '--wait', '100', '--exit'], ids)).toEqual({})
    expect(lerPedido([exe, '--capture', 'C:\\a.png', '--wait', '999999'], ids).espera).toBe(30000)
  })

  it('reads appmold:// links', () => {
    const p = lerPedido([exe, 'appmold://open?url=localhost%3A5173&device=pixel-9&rotation=landscape'], ids)
    expect(p).toEqual({ url: 'http://localhost:5173/', aparelho: 'pixel-9', rotacao: 'paisagem' })
  })

  it('never lets a link write files', () => {
    const p = lerPedido([exe, 'appmold://open?url=a.com&capture=C:\\Windows\\x.png'], ids)
    expect(p.captura).toBeUndefined()
  })

  it('pedidoVazio', () => {
    expect(pedidoVazio(lerPedido([exe], ids))).toBe(true)
    expect(pedidoVazio(lerPedido([exe, '--url', 'a.com'], ids))).toBe(false)
  })
})
