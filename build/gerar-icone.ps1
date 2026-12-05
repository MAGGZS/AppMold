# Draws the app icon (a phone silhouette) as build/icon.png, 512x512.
Add-Type -AssemblyName System.Drawing
$s = 512
$bmp = New-Object System.Drawing.Bitmap $s, $s
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)
function Rounded([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = 2 * $r
  $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure(); return $p
}
$corpo = Rounded 116 24 280 464 64
$metal = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point 116, 24), (New-Object System.Drawing.Point 396, 488), [System.Drawing.Color]::FromArgb(255, 225, 219, 208), [System.Drawing.Color]::FromArgb(255, 120, 113, 102))
$g.FillPath($metal, $corpo)
$vidro = Rounded 126 34 260 444 55
$g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 8, 8, 10))), $vidro)
$tela = Rounded 140 48 232 416 44
$fundo = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point 140, 48), (New-Object System.Drawing.Point 372, 464), [System.Drawing.Color]::FromArgb(255, 88, 86, 214), [System.Drawing.Color]::FromArgb(255, 10, 132, 255))
$g.FillPath($fundo, $tela)
$ilha = Rounded 216 64 80 24 12
$g.FillPath([System.Drawing.Brushes]::Black, $ilha)
$campo = Rounded 164 238 184 36 18
$g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(110, 255, 255, 255))), $campo)
$barra = Rounded 206 440 100 8 4
$g.FillPath([System.Drawing.Brushes]::White, $barra)
$bmp.Save((Join-Path $PSScriptRoot 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
