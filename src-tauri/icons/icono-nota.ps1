param([string]$Out)
Add-Type -AssemblyName System.Drawing
$s = 1024
$bmp = New-Object System.Drawing.Bitmap $s, $s
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)

# Fondo: cuadrado redondeado navy carbÃ³n
$bg = New-Object System.Drawing.Drawing2D.GraphicsPath
$m = 40; $w = $s - 2 * $m; $r = 230
$bg.AddArc($m, $m, $r, $r, 180, 90)
$bg.AddArc($m + $w - $r, $m, $r, $r, 270, 90)
$bg.AddArc($m + $w - $r, $m + $w - $r, $r, $r, 0, 90)
$bg.AddArc($m, $m + $w - $r, $r, $r, 90, 90)
$bg.CloseFigure()
$g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(35, 38, 45))), $bg)
$g.TranslateTransform(-20, 0)

$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(240, 243, 246))
$slate = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(142, 157, 170))

# Dos cabezas de nota (elipses inclinadas)
function Draw-Head($cx, $cy) {
  $st = $g.Save()
  $g.TranslateTransform($cx, $cy)
  $g.RotateTransform(-22)
  $g.FillEllipse($white, -118, -84, 236, 168)
  $g.Restore($st)
}

# Plicas
$stemW = 52
$g.FillRectangle($white, 432, 340, $stemW, 365)
$g.FillRectangle($white, 742, 280, $stemW, 360)

# Barra que une las notas (en azul pizarra, el acento)
$beam = New-Object System.Drawing.Drawing2D.GraphicsPath
$beam.AddPolygon([System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF 432, 301),
  (New-Object System.Drawing.PointF 794, 236),
  (New-Object System.Drawing.PointF 794, 346),
  (New-Object System.Drawing.PointF 432, 411)
))
$g.FillPath($white, $beam)
Draw-Head 375 705
Draw-Head 685 640

$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()


