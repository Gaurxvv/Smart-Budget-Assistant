Add-Type -AssemblyName System.Drawing

function Resize-Icon {
    param(
        [string]$Source,
        [string]$Destination,
        [int]$Size
    )

    $img = [System.Drawing.Image]::FromFile($Source)
    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($img, 0, 0, $Size, $Size)
    $bmp.Save($Destination, [System.Drawing.Imaging.ImageFormat]::Png)
    $graphics.Dispose()
    $bmp.Dispose()
    $img.Dispose()
}

$publicDir = Join-Path $PSScriptRoot "..\public"
$logo = Join-Path $publicDir "logo.png"

Resize-Icon -Source $logo -Destination (Join-Path $publicDir "logo192.png") -Size 192
Resize-Icon -Source $logo -Destination (Join-Path $publicDir "logo512.png") -Size 512

Write-Host "Generated logo192.png and logo512.png"
