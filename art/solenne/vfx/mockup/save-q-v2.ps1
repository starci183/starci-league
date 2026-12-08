Add-Type -AssemblyName System.Drawing
$base = [System.Drawing.Bitmap]::new((Join-Path $PWD 'board.png'))
$paint = [System.Drawing.Bitmap]::new('C:/Users/Hi/.codex/generated_images/01a241e8-7c55-7300-9410-ad4322e4b757/exec-e6ed40e3-c802-4ca0-bfe1-0bb3ae4bc807.png')
$scaled = [System.Drawing.Bitmap]::new(1280,720)
$g = [System.Drawing.Graphics]::FromImage($scaled)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($paint,0,0,1280,720)
$g.Dispose()
$out = [System.Drawing.Bitmap]::new($base)
for ($y=139; $y -lt 374; $y++) {
 for ($x=535; $x -lt 711; $x++) {
  # Only retain the warm painted overlay; preserve the exact source elsewhere.
  $b=$base.GetPixel($x,$y); $p=$scaled.GetPixel($x,$y)
  $warm=($p.R-$b.R)-0.35*($p.B-$b.B)
  $edge=[Math]::Min([Math]::Min(($x-535)/15.0,(710-$x)/15.0),[Math]::Min(($y-139)/15.0,(373-$y)/15.0))
  $a=[Math]::Min(1.0,[Math]::Max(0.0,($warm-8)/28.0))*[Math]::Min(1.0,[Math]::Max(0.0,$edge))
  # Existing names and HP values/bars stay exactly above the effect.
  if (($x -ge 573 -and $x -le 674 -and $y -ge 273 -and $y -le 284) -or ($x -ge 585 -and $x -le 660 -and $y -ge 166 -and $y -le 184 -and $b.R -gt 140 -and $b.G -gt 140) -or ($y -ge 287 -and $y -le 298 -and $b.R -gt 150 -and $b.G -gt 150)) { $a=0 }
  if ($a -gt 0) {
   $r=[int][Math]::Round($b.R+($p.R-$b.R)*$a)
   $gg=[int][Math]::Round($b.G+($p.G-$b.G)*$a)
   $bb=[int][Math]::Round($b.B+($p.B-$b.B)*$a)
   $out.SetPixel($x,$y,[System.Drawing.Color]::FromArgb($r,$gg,$bb))
  }
 }
}
$out.Save((Join-Path $PWD 'fx-q-v2.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$out.Dispose(); $scaled.Dispose(); $paint.Dispose(); $base.Dispose()
Get-Item ./fx-q-v2.png | Select-Object FullName,Length


