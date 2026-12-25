# Prépare les deux tablettes d'étude de cas pour le hero du portfolio.
# Recadre au ratio du hero actuel (2560x1668) et fond le bas vers le blanc
# (les avant-bras se dissolvent déjà vers le blanc dans les sources).
param(
    [string]$Src,
    [string]$Out,
    [int]$CropH = 901,     # hauteur = largeur 1383 / (2560/1668)
    [int]$FadeStart = 800  # y ou commence le fondu vers le blanc (0 = desactive)
)
Add-Type -AssemblyName System.Drawing

$srcPath = (Resolve-Path $Src).Path
$outPath = Join-Path (Resolve-Path '_tmp_img').Path $Out
$W = 1383

$bmp = New-Object System.Drawing.Bitmap($srcPath)
$crop = $bmp.Clone([System.Drawing.Rectangle]::new(0, 0, $W, $CropH), $bmp.PixelFormat)

if ($FadeStart -gt 0) {
    $g = [System.Drawing.Graphics]::FromImage($crop)
    for ($y = $FadeStart; $y -lt $CropH; $y++) {
        $a = [int](255 * [Math]::Pow(($y - $FadeStart) / [double]($CropH - $FadeStart), 1.4))
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb($a, 255, 255, 255))
        $g.DrawLine($pen, 0, $y, $W, $y)
        $pen.Dispose()
    }
    $g.Dispose()
    # Bande blanche pleine en bas : garantit une jonction invisible avec la
    # feuille blanche (aucun artefact d'encodage sur la couture).
    $g2 = [System.Drawing.Graphics]::FromImage($crop)
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g2.FillRectangle($brush, 0, $CropH - 45, $W, 45)
    $g2.Dispose()
    $brush.Dispose()
}
$bmp.Dispose()
$crop.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$crop.Dispose()
Write-Output "$Out : $W x $CropH (fade depuis y=$FadeStart)"
