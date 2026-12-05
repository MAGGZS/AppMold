<p align="center">
  <img src="assets/logo.svg" alt="AppMold" width="360">
</p>

<p align="center">
  <a href="https://github.com/MAGGZS/AppMold/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/MAGGZS/AppMold?label=download&color=2f6bff"></a>
  <a href="https://github.com/MAGGZS/AppMold/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/MAGGZS/AppMold/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0a1033"></a>
</p>

<p align="center">
  <img src="assets/banner.svg" alt="your site, on a real phone. A floating phone simulator for Windows, now a Claude Code plugin." width="100%">
</p>

A phone that floats on your desktop to test websites and web apps. The window has the exact shape of a real device (iPhone 16 by default): drawn frame, no title bar, transparent background. Any URL runs inside the screen (production, preview or `http://localhost:port`) with the device's viewport, pixel density, touch input and user agent. It is a real Chromium browser, so Vite/Next HMR works as usual.

## Download (Windows)

Get the latest build from the [Releases page](https://github.com/MAGGZS/AppMold/releases/latest):

- `AppMold-<version>-instalador.exe`: installer with Start menu and desktop shortcuts.
- `AppMold-<version>-portatil.exe`: portable, runs without installing.

The builds are not code-signed, so Windows SmartScreen may show "Windows protected your PC". Click **More info** and then **Run anyway**.

## Claude Code plugin

<p align="center">
  <img src="assets/plugin-flow.svg" alt="Run /appmold:preview, AppMold opens your dev server on a phone, Claude reads the capture and fixes the layout." width="100%">
</p>

The plugin gives Claude Code a `preview` skill. Claude finds your dev server (or starts it), opens it in AppMold, captures the phone screen and reads it, so it can tell you what breaks on mobile and fix it. The phone window stays open on your desktop.

Install AppMold first (see Download above), then in Claude Code:

```
/plugin marketplace add MAGGZS/AppMold
/plugin install appmold@appmold
```

Use it by asking ("how does this look on an iPhone SE?") or with the command:

```
/appmold:preview
/appmold:preview localhost:3000/pricing pixel-9 landscape
```

The skill is Windows only for now. It lives in [plugin/skills/preview](plugin/skills/preview).

## Command line and links

AppMold accepts what to open on the command line. If it is already running, the request goes to the open window.

```powershell
AppMold.exe --url localhost:5173 --device iphone-se-3 --landscape
AppMold.exe --url localhost:5173 --capture C:\temp\mobile.png --wait 1500
```

| Option | Meaning |
| --- | --- |
| `--url <address>` | Page to open, same rules as the address field |
| `--device <id>` | `iphone-16`, `iphone-16-plus`, `iphone-16-pro`, `iphone-16-pro-max`, `iphone-se-3`, `galaxy-s24`, `pixel-9`, `android-compacto` |
| `--landscape`, `--portrait` | Orientation |
| `--capture <file.png>` | After the page loads, save the screen (viewport × DPR) to this absolute path. On failure `<file.png>.error.txt` holds the reason |
| `--wait <ms>` | Extra delay before the capture (max 30000) |
| `--exit` | Quit after the capture (first launch only) |

The installer also registers `appmold://` links, for example `appmold://open?url=localhost:5173&device=pixel-9&rotation=landscape`. Links can only open pages; they cannot capture or write files.

## Devices

<p align="center">
  <img src="assets/devices.svg" alt="iPhone 16, 16 Plus, 16 Pro, 16 Pro Max, SE, Galaxy S24, Pixel 9 and a compact Android." width="100%">
</p>

## Run from source

```powershell
npm install
npm run dev
```

`npm install` may skip Electron's download script under npm 11's `allowScripts`. If `npm run dev` says Electron is missing, run `node node_modules/electron/install.js` once.

## Build the installer

```powershell
npm run dist
```

Output goes to `dist/`: `AppMold-<version>-instalador.exe` (NSIS) and `AppMold-<version>-portatil.exe` (portable). `npm run dist:mac` builds a `.dmg` on macOS.

## Tests

```powershell
npm test           # Vitest: URL normalization, catalog, scale fit, window position, command line
npm run test:e2e   # Playwright for Electron: criteria 1, 3, 4, 5, 6, 8 and 10
```

The e2e suite starts its own Vite dev server on ports 5199/5198 and uses a throwaway profile.

## Using it

Type an address in the field on the phone screen: `localhost:5173`, `192.168.0.10:3000`, `viston.site` or `https://...`. Local hosts get `http://`, everything else `https://`. Recent addresses appear below the field.

If a local server is down, the screen shows an error page and retries every 2 s for up to 1 minute, so you can open the app before the dev server finishes starting.

Right-click the frame for every control. Shortcuts:

| Shortcut | Action |
| --- | --- |
| `Ctrl+L` (or double-click the island / home bar) | Address bar (`Esc` closes) |
| `Ctrl+R` | Rotate portrait/landscape |
| `F5` / `Ctrl+Shift+R` | Reload / reload without cache |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Scale up / down / 100% |
| `Alt+←` / `Alt+→` | Back / forward (also: drag from the left screen edge) |
| `Ctrl+Shift+I` | Site DevTools in a separate window |
| `Ctrl+Shift+S` | Screenshot of the screen only, at real resolution (viewport × DPR), saved to `Pictures\AppMold` and copied to the clipboard |

Drag the outer edge of the frame (sides, top, bottom or corners) to resize it freely from 35% to 100%. The aspect ratio is kept, the opposite edge stays put and the CSS viewport does not change. Drag anywhere else on the frame to move the window.

Tapping the status bar scrolls the page to the top, as on iOS.

The context menu also has: device model, frame color, scale, always on top, status bar, home indicator, CSS safe-area variables, clear session data, about and quit.

Logins and cookies persist in a separate session (`persist:moldura`). Settings are saved in `%APPDATA%\AppMold\estado.json`.

## Adding a device

Add one record to `CATALOGO` in [src/aparelhos/catalogo.ts](src/aparelhos/catalogo.ts). The type is in [src/aparelhos/tipos.ts](src/aparelhos/tipos.ts):

- `largura`, `altura`: CSS viewport in portrait; `deviceScaleFactor`;
- `userAgent` (`{chrome}` becomes the running Chromium version), `navigatorPlatform`, `uaMetadata` (Android only);
- `safeArea.retrato` / `safeArea.paisagem`, `alturaBarraStatus`, `raioTela`;
- `recorte`: `ilha`, `notch`, `furo` or `nenhum`, with its rectangle relative to the screen;
- `indicadorHome` or `botaoHome`;
- `moldura`: bezels, metal band width, body radius, side buttons (as fractions of the body height) and colors.

The SVG frame is generated from these numbers. Cite the source of the measurements in the comment at the top of the file. `npm test` checks that every record has coherent values.

## How it works

- One frameless transparent `BrowserWindow` draws the frame (SVG/CSS) and the close button.
- The site runs in a `WebContentsView` (not an `<iframe>`, so `X-Frame-Options` / `frame-ancestors` do not apply), clipped with `setBorderRadius` over the screen area. It has no preload and no Node.
- Three more transparent views sit on top: the status bar with the cutout, the home indicator, and the screen overlay (home screen, address bar, error page).
- Emulation uses the Chrome DevTools Protocol: `Emulation.setDeviceMetricsOverride` (with `scale` for window zoom, so the CSS viewport never changes), `setTouchEmulationEnabled`, `setEmitTouchEventsForMouse`, `setUserAgentOverride` and `setSafeAreaInsetsOverride`.
- Click-through: the main process polls the cursor every 30 ms and calls `setIgnoreMouseEvents(true, { forward: true })` while it is outside the device outline (rounded body, side buttons, close button). `setShape` was rejected: on Windows it clips the window to the shape, which cuts off the CSS shadow and the close button that sit outside the body.

## What is not emulated exactly

- **Fractional Windows scaling (125%, 150%, 175%).** Chromium rounds the emulated viewport to whole physical pixels, so 393 CSS px became 393.6 (`innerWidth` 394). At such scales AppMold starts Chromium with `--force-device-scale-factor` set to the nearest whole number. The CSS metrics are then exact, but the phone looks a bit smaller (or larger at 150%) than other windows. Set `APPMOLD_DPI_NATIVO=1` to turn this off. The scale is read from the registry at startup, so restart AppMold after changing Windows scaling.
- **Frame larger than 100%.** Chromium ignores the `scale` parameter of `Emulation.setDeviceMetricsOverride` above 1, so a bigger frame would leave the page at its 100% size with black bands on the right and bottom. Resizing therefore stops at 100%.
- **Safe areas.** Chromium 156 (Electron 45) has `Emulation.setSafeAreaInsetsOverride`, so `env(safe-area-inset-*)` returns the device values (59/34 on iPhone 16 in portrait). Older Chromium builds lack it; there the "CSS safe area variables" menu item injects `--safe-area-inset-*` custom properties instead, which the site has to opt into.
- **Browser chrome.** The device shows the page full screen, like a Capacitor app or an installed PWA. Safari's and Chrome's address and tab bars are not drawn, so `100vh` and the safe areas match a standalone app, not a browser tab.
- **Rendering engine.** iPhone models run Chromium (Blink) with a Safari user agent, not WebKit. WebKit-only bugs and features will not show up.
- **Status bar in landscape.** It is hidden on every model; only the cutout is drawn. Real Android phones keep a slim status bar in landscape.
- **Status bar color.** Light or dark text is picked by sampling the page behind it every 1.2 s, not from `theme-color` or `apple-mobile-web-app-status-bar-style`.
- **Touch.** The mouse becomes a single touch point. Pinch and multi-touch gestures cannot be produced.
- **Out of scope.** Native apps (APK/IPA), camera, GPS, push notifications and sensors.

AppMold makes no network calls of its own and has no telemetry. The frames and the images in `assets/` are original drawings: they use no images, logos or trademarks of Apple, Samsung or Google.

## Contributing

Issues and pull requests are welcome. Before opening a pull request, run `npm run typecheck` and `npm test`. CI runs both on every push and pull request.

### Publishing a release

1. Bump `version` in `package.json` and commit.
2. Tag and push: `git tag v1.0.1` and `git push origin v1.0.1`.
3. The Release workflow builds both `.exe` files on Windows and attaches them to a new GitHub Release.

## License

[MIT](LICENSE)
