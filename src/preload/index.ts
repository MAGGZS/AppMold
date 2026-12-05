import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

/**
 * Minimal bridge for the frame UI. The site view has no preload at all.
 * Every action is validated again in the main process.
 */
type Ouvinte = (dado: unknown) => void

function ouvir(canal: string, cb: Ouvinte): () => void {
  const h = (_e: IpcRendererEvent, dado: unknown) => cb(dado)
  ipcRenderer.on(canal, h)
  return () => ipcRenderer.removeListener(canal, h)
}

const api = {
  estado: () => ipcRenderer.invoke('appmold:estado'),
  aoMudarEstado: (cb: Ouvinte) => ouvir('appmold:estado', cb),
  aoAnimar: (cb: Ouvinte) => ouvir('appmold:animar', cb),
  aoFlash: (cb: Ouvinte) => ouvir('appmold:flash', cb),
  fechar: () => ipcRenderer.invoke('appmold:acao', { tipo: 'fechar' }),
  abrir: (texto: string) => ipcRenderer.invoke('appmold:acao', { tipo: 'abrir', texto: String(texto) }),
  removerRecente: (url: string) => ipcRenderer.invoke('appmold:acao', { tipo: 'removerRecente', url: String(url) }),
  abrirBarra: () => ipcRenderer.invoke('appmold:acao', { tipo: 'abrirBarra' }),
  fecharBarra: () => ipcRenderer.invoke('appmold:acao', { tipo: 'fecharBarra' }),
  tentarDeNovo: () => ipcRenderer.invoke('appmold:acao', { tipo: 'tentarDeNovo' }),
  trocarEndereco: () => ipcRenderer.invoke('appmold:acao', { tipo: 'trocarEndereco' }),
  menu: () => ipcRenderer.invoke('appmold:acao', { tipo: 'menu' }),
  topo: () => ipcRenderer.invoke('appmold:acao', { tipo: 'topo' }),
  animacaoFim: () => ipcRenderer.invoke('appmold:acao', { tipo: 'animacaoFim' }),
  redimensionar: (fase: string, borda: string, x: number, y: number) =>
    ipcRenderer.invoke('appmold:acao', { tipo: 'redim', fase: String(fase), borda: String(borda), x: Number(x), y: Number(y) })
}

contextBridge.exposeInMainWorld('appmold', api)

export type ApiAppMold = typeof api
