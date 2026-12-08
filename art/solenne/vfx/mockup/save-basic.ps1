Add-Type -AssemblyName System.Drawing
$root = 'D:/Repositories/starci-league/art/solenne/vfx/mockup'
$base = [System.Drawing.Bitmap]::new("$root/board.png")
$source = [System.Drawing.Bitmap]::new('C:/Users/Hi/.codex/generated_images/01a241dc-81f0-7c30-aa2f-77abec1866a2/exec-5d90b02a-5b15-41b3-aa68-c850c17bfdf8.png')
$paint = [System.Drawing.Bitmap]::new(1280,720)
$graphics = [System.Drawing.Graphics]::FromImage($paint)
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.DrawImage($source,0,0,1280,720)
$graphics.Dispose()
for ($y=150; $y -lt 272; $y++) {
 for ($x=574; $x -lt 715; $x++) {
  if ($y -ge 170 -and $y -le 183 -and $x -lt 660) { continue }
  $p=$paint.GetPixel($x,$y); $b=$base.GetPixel($x,$y)
  $dr=[Math]::Max(0,[int]$p.R-[int]$b.R)
  $dg=[Math]::Max(0,[int]$p.G-[int]$b.G)
  $db=[Math]::Max(0,[int]$p.B-[int]$b.B)
  $strength=[Math]::Max(0,[Math]::Min(1,($dr-22)/45.0))
  if ($p.R -lt $p.B*1.07 -or $p.R -lt $p.G*0.98) {$strength=0}
  $edge=[Math]::Min([Math]::Min(($x-574)/9.0,(715-$x)/9.0),[Math]::Min(($y-150)/7.0,(272-$y)/7.0))
  $strength *= [Math]::Max(0,[Math]::Min(1,$edge))
  if ($strength -gt 0) {
   $r=[Math]::Min(255,[int]($b.R+$dr*$strength));$g=[Math]::Min(255,[int]($b.G+$dg*$strength));$bl=[Math]::Min(255,[int]($b.B+$db*$strength))
   $base.SetPixel($x,$y,[System.Drawing.Color]::FromArgb($r,$g,$bl))
  }
 }
}
$base.Save("$root/fx-basic-v1.png",[System.Drawing.Imaging.ImageFormat]::Png)
$base.Dispose();$paint.Dispose();$source.Dispose()
