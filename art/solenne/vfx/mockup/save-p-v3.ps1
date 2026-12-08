Add-Type -AssemblyName System.Drawing
$root='D:\Repositories\starci-league\art\solenne\vfx\mockup'
$base=[System.Drawing.Bitmap]::new("$root\board.png")
$source=[System.Drawing.Bitmap]::new('C:\Users\Hi\.codex\generated_images\01a241ee-4084-7280-b705-ca04d839e235\exec-147e0bce-5aaf-4b23-a7e1-027e05fe6257.png')
$scaled=[System.Drawing.Bitmap]::new(1280,720)
$g=[System.Drawing.Graphics]::FromImage($scaled)
$g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($source,0,0,1280,720)
$g.Dispose()
for($y=310;$y -lt 543;$y++) {
 for($x=515;$x -lt 735;$x++) {
  if($x -ge 573 -and $x -le 673 -and $y -ge 499 -and $y -le 525){continue}
  $a=$base.GetPixel($x,$y);$b=$scaled.GetPixel($x,$y)
  $warm=[Math]::Min(1,[Math]::Max(0,($b.R-$b.B-8)/30.0))
  $bright=[Math]::Min(1,[Math]::Max(0,([Math]::Max($b.R-$a.R,$b.G-$a.G)-8)/30.0))
  $edge=[Math]::Min(1,[Math]::Min([Math]::Min(($x-515)/15.0,(735-$x)/15.0),[Math]::Min(($y-310)/15.0,(543-$y)/15.0)))
  $dist=[Math]::Sqrt([Math]::Pow(($x-623)/111.0,2)+[Math]::Pow(($y-426)/116.0,2)); $f=[Math]::Min(1,[Math]::Max(0,(1-$dist)/0.22))*[Math]::Max($warm,[Math]::Min(1,[Math]::Max(0,($b.B-200)/40.0)))*[Math]::Min(1,[Math]::Max(0,($b.R-35)/70.0)); if($y -ge 398 -and $y -le 409 -and $x -ge 593 -and $x -le 655 -and $a.R -gt 140 -and $a.G -gt 140 -and $a.B -gt 140){$f=0}
  if($f -le 0){continue}
  $base.SetPixel($x,$y,[System.Drawing.Color]::FromArgb([int]($a.R+($b.R-$a.R)*$f),[int]($a.G+($b.G-$a.G)*$f),[int]($a.B+($b.B-$a.B)*$f)))
 }
}
$base.Save("$root\fx-p-v3.png",[System.Drawing.Imaging.ImageFormat]::Png)
$base.Dispose();$scaled.Dispose();$source.Dispose()


