Add-Type -AssemblyName System.Drawing
$root='D:\Repositories\starci-league\art\solenne\vfx\mockup'
$base=[System.Drawing.Bitmap]::new("$root\board.png")
$source=[System.Drawing.Bitmap]::new('C:\Users\Hi\.codex\generated_images\01a241e5-c8c1-74e1-9eaa-363d76d3dbf1\exec-0a72c235-3a77-4de4-a51b-3764b0e63f46.png')
$scaled=[System.Drawing.Bitmap]::new(1280,720)
$graphics=[System.Drawing.Graphics]::FromImage($scaled)
$graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.DrawImage($source,0,0,1280,720)
$graphics.Dispose()
for($y=120;$y -lt 490;$y++) {
 for($x=545;$x -lt 707;$x++) {
  $weight=0.0
  if($y -lt 273) {
   $dist=[Math]::Sqrt([Math]::Pow(($x-623)/82.0,2)+[Math]::Pow(($y-221)/100.0,2))
   $weight=[Math]::Min(1,[Math]::Max(0,(1-$dist)/0.18))
   if($y -ge 170 -and $y -le 183 -and $x -ge 588 -and $x -le 661){$weight=0}
  } elseif($y -ge 426 -and $y -lt 486) {
   $dist=[Math]::Sqrt([Math]::Pow(($x-623)/30.0,2)+[Math]::Pow(($y-455)/30.0,2))
   $weight=[Math]::Min(1,[Math]::Max(0,(1-$dist)/0.4))
  }
  if($weight -le 0){continue}
  $a=$base.GetPixel($x,$y);$b=$scaled.GetPixel($x,$y)
  $dr=[Math]::Max(0,$b.R-$a.R);$dg=[Math]::Max(0,$b.G-$a.G);$db=[Math]::Max(0,$b.B-$a.B)
  $warm=[Math]::Min(1,[Math]::Max(0,($dr-$db-3)/18.0))
  $factor=$weight
  $base.SetPixel($x,$y,[System.Drawing.Color]::FromArgb([Math]::Min(255,[int]($a.R+($b.R-$a.R)*$factor)),[Math]::Min(255,[int]($a.G+($b.G-$a.G)*$factor)),[Math]::Min(255,[int]($a.B+($b.B-$a.B)*$factor))))
 }
}
$base.Save("$root\fx-p-v2.png",[System.Drawing.Imaging.ImageFormat]::Png)
$base.Dispose();$scaled.Dispose();$source.Dispose()

