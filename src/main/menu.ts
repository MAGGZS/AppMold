import { Menu, app, dialog, type MenuItemConstructorOptions } from 'electron'
import { CATALOGO } from '../aparelhos/catalogo'
import { ESCALAS } from '../comum/layout'
import type { AppMold } from './appmold'

/** Context menu with every hidden control. Accelerators are display-only; keys are handled in before-input-event. */
export function montarMenu(m: AppMold): Menu {
  const a = m.aparelho
  const corAtual = m.prefs.cores[a.id] ?? a.moldura.cores[0].id
  const temSite = m.modo === 'site'
  const hist = m.site.webContents.navigationHistory

  const porFabricante = new Map<string, MenuItemConstructorOptions[]>()
  for (const ap of CATALOGO) {
    const lista = porFabricante.get(ap.fabricante) ?? []
    lista.push({
      label: `${ap.nome}   ${ap.largura}×${ap.altura} @${ap.deviceScaleFactor}x`,
      type: 'radio',
      checked: ap.id === a.id,
      click: () => void m.trocarAparelho(ap.id)
    })
    porFabricante.set(ap.fabricante, lista)
  }
  const modelos: MenuItemConstructorOptions[] = []
  for (const [, itens] of porFabricante) {
    if (modelos.length) modelos.push({ type: 'separator' })
    modelos.push(...itens)
  }

  const template: MenuItemConstructorOptions[] = [
    { label: 'Modelo', submenu: modelos },
    {
      label: 'Cor da moldura',
      submenu: a.moldura.cores.map((c) => ({
        label: c.nome,
        type: 'radio' as const,
        checked: c.id === corAtual,
        click: () => m.trocarCor(c.id)
      }))
    },
    { label: m.prefs.rotacao === 'retrato' ? 'Girar para paisagem' : 'Girar para retrato', accelerator: 'Ctrl+R', click: () => void m.girar() },
    {
      label: `Escala (${Math.round(m.layout.escala * 100)}%)`,
      submenu: [
        ...ESCALAS.map((e) => ({
          label: `${Math.round(e * 100)}%`,
          type: 'radio' as const,
          checked: Math.abs(m.layout.escala - e) < 0.001,
          click: () => void m.definirEscala(e)
        })),
        { type: 'separator' as const },
        { label: 'Aumentar', accelerator: 'Ctrl+=', click: () => m.mudarEscala(1) },
        { label: 'Diminuir', accelerator: 'Ctrl+-', click: () => m.mudarEscala(-1) },
        { label: '100%', accelerator: 'Ctrl+0', click: () => void m.definirEscala(1) },
        { label: 'Ajustar ao monitor', click: () => void m.definirEscala('auto') }
      ]
    },
    { type: 'separator' },
    { label: 'Barra de endereço', accelerator: 'Ctrl+L', click: () => m.abrirBarra() },
    { label: 'Voltar', accelerator: 'Alt+Left', enabled: temSite && hist.canGoBack(), click: () => m.voltar() },
    { label: 'Avançar', accelerator: 'Alt+Right', enabled: temSite && hist.canGoForward(), click: () => m.avancar() },
    { label: 'Recarregar', accelerator: 'F5', enabled: !!m.url, click: () => m.recarregar() },
    { label: 'Recarregar sem cache', accelerator: 'Ctrl+Shift+R', enabled: !!m.url, click: () => m.recarregar(true) },
    { type: 'separator' },
    { label: 'Sempre por cima', type: 'checkbox', checked: m.prefs.sempreNoTopo, click: () => void m.alternarPreferencia('sempreNoTopo') },
    { label: 'Barra de status', type: 'checkbox', checked: m.prefs.mostrarStatus, click: () => void m.alternarPreferencia('mostrarStatus') },
    {
      label: 'Indicador de home',
      type: 'checkbox',
      checked: m.prefs.mostrarHome,
      enabled: !!a.indicadorHome,
      click: () => void m.alternarPreferencia('mostrarHome')
    },
    {
      label: m.safeAreaNativa === false ? 'Variáveis CSS de safe area (override nativo indisponível)' : 'Injetar variáveis CSS --safe-area-inset-*',
      type: 'checkbox',
      checked: m.prefs.safeAreaCss,
      click: () => void m.alternarPreferencia('safeAreaCss')
    },
    { type: 'separator' },
    { label: 'DevTools do site', accelerator: 'Ctrl+Shift+I', enabled: temSite, click: () => m.abrirDevTools() },
    { label: 'Print da tela (PNG)', accelerator: 'Ctrl+Shift+S', enabled: temSite, click: () => void m.tirarPrint() },
    {
      label: 'Limpar dados da sessão…',
      click: async () => {
        const r = await dialog.showMessageBox(m.win, {
          type: 'warning',
          buttons: ['Limpar', 'Cancelar'],
          defaultId: 1,
          cancelId: 1,
          title: 'Limpar dados',
          message: 'Apagar cookies, logins, cache e armazenamento local dos sites abertos no AppMold?',
          detail: 'Não dá para desfazer.'
        })
        if (r.response === 0) await m.limparDados()
      }
    },
    { type: 'separator' },
    {
      label: 'Sobre o AppMold',
      click: () =>
        void dialog.showMessageBox(m.win, {
          type: 'info',
          title: 'Sobre o AppMold',
          message: `AppMold ${app.getVersion()}`,
          detail: `Simulador de celular para testar sites e apps web.\nElectron ${process.versions.electron} · Chromium ${process.versions.chrome}\nSafe area nativa: ${m.safeAreaNativa ? 'sim' : 'não'}`
        })
    },
    { label: 'Sair', click: () => m.win.close() }
  ]
  return Menu.buildFromTemplate(template)
}
