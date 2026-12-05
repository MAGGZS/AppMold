---
name: preview
description: Open the current project's front end in AppMold, a floating phone simulator, and capture the mobile screen so you can see and fix the mobile layout. Use when the user asks to see the site or app on mobile, on a phone or iPhone or Android, to check responsiveness, or runs /appmold:preview. Windows only.
argument-hint: "[url] [device] [landscape]"
allowed-tools: Bash, PowerShell, Read
---

# AppMold preview

AppMold is a desktop app that shows any URL inside an exact phone frame (viewport, pixel density, touch, user agent, safe areas). This skill opens the project in it and reads back a capture of the phone screen.

The helper script is `${CLAUDE_PLUGIN_ROOT}/skills/preview/scripts/appmold.ps1`. Run it with PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "${CLAUDE_PLUGIN_ROOT}/skills/preview/scripts/appmold.ps1" <arguments>
```

## Steps

1. **Check AppMold is installed.** Run the script with `-Locate`.
   - Exit code 2 means it is not installed. Tell the user to install it from https://github.com/MAGGZS/AppMold/releases/latest (the `instalador.exe`), or ask whether you may download and run the installer for them. Do not download anything without a clear yes. Stop until it is installed.

2. **Find the URL.**
   - If the user gave a URL or port, use it.
   - Otherwise run the script with `-FindDevServer`. It prints `http://localhost:<port>` for each dev server that is listening.
   - If none is listening, read `package.json` (or the framework config) to find the dev command, start it in the background, and wait for its "ready" or "Local:" line to learn the port. Do not stop a server the user started.
   - A built static site with no server: serve it (for example `npx serve dist`) instead of opening a `file://` path. AppMold only opens http and https.

3. **Open it and capture.** Save captures in a temporary folder, not in the project:

   ```powershell
   ... appmold.ps1 -Url http://localhost:5173 -Capture "$env:TEMP\appmold\home-iphone-16.png"
   ```

   Options: `-Device` (`iphone-16`, `iphone-16-plus`, `iphone-16-pro`, `iphone-16-pro-max`, `iphone-se-3`, `galaxy-s24`, `pixel-9`, `android-compacto`), `-Landscape` or `-Portrait`, `-Wait <ms>` for pages that animate in. The phone window stays open on the user's desktop afterwards so they can use it.

   For a deeper route, pass it in the URL (`http://localhost:5173/pricing`).

4. **Look at the capture** with the Read tool. The image is the phone screen at real resolution (viewport x DPR), without the frame.

5. **Report what you see** on mobile, concretely: horizontal overflow or content cut at the right edge, text too small to read, tap targets smaller than about 44 px, content hidden under the notch, island or home indicator (missing `env(safe-area-inset-*)`), fixed headers covering content, images that do not scale, broken menus.

6. **When asked to fix**, edit the code, wait for the dev server to reload, capture again with the same arguments, and compare. Check the smallest phone too (`-Device iphone-se-3`, 375 x 667) and landscape when the layout is tight.

## Comparing with desktop

AppMold shows the mobile view. To compare with the desktop layout, open the same URL in a browser tool you have (for example the built-in browser pane) at a desktop width, and put the two side by side in your report.

## Notes

- Exit code 1 from a capture includes the reason (for example the dev server refused the connection). AppMold keeps retrying local servers for a minute, so starting it before the server is ready is fine.
- iPhone models run Chromium with a Safari user agent, not WebKit. Say so if the user is chasing a Safari-only bug.
- macOS and Linux are not supported by this script yet.
