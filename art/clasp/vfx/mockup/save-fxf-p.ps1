Add-Type -AssemblyName System.Drawing
$root='D:\Repositories\starci-league\art\clasp\vfx\mockup'
$base=[System.Drawing.Bitmap]::FromFile("$root\board-full.png")
$source=[System.Drawing.Image]::FromFile('C:\Users\Hi\.codex\generated_images\01a2416e-2ccd-7521-85c0-55250dcac8ff\exec-b8c1ebca-094f-4119-b93d-0099fe230395.png')
$paint=New-Object System.Drawing.Bitmap 1280,720
$pg=[System.Drawing.Graphics]::FromImage($paint)
$pg.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$pg.DrawImage($source,0,0,1280,720)
$pg.Dispose()
$out=New-Object System.Drawing.Bitmap 1280,720
$g=[System.Drawing.Graphics]::FromImage($out)
$g.DrawImageUnscaled($base,0,0)
function Copy-Polygon($coords) {
 $points=@(); for($i=0;$i -lt $coords.Count;$i+=2){$points+=New-Object System.Drawing.PointF $coords[$i],$coords[$i+1]}
 $path=New-Object System.Drawing.Drawing2D.GraphicsPath
 $path.AddPolygon([System.Drawing.PointF[]]$points)
 $g.SetClip($path)
 $g.DrawImageUnscaled($paint,0,0)
 $g.ResetClip(); $path.Dispose()
}
# Card silhouettes only; the unedited UI remains the source screenshot.
Copy-Polygon @(510,0,767,0,748,73,705,61,683,56,639,53,602,56,579,60,534,73)
Copy-Polygon @(374,626,419,605,455,598,469,585,510,580,566,583,583,590,645,589,661,580,718,583,757,594,795,593,828,603,864,610,887,626,874,678,865,720,397,720)
# Cream armour and gear at Clasp's own card centre.
Copy-Polygon @(732,438,776,435,781,449,798,455,800,477,787,485,772,481,755,489,735,476)
$g.Dispose()
# Keep only saturated turquoise paint for the spark ring and the fine landing trail.
for($y=395;$y -lt 636;$y++) {
 for($x=699;$x -lt 864;$x++) {
  $inRing=($x -lt 824 -and $y -lt 509)
  $inTrail=($y -ge 477 -and $x -ge 760 -and $x -le 864)
  if($inRing -or $inTrail){
   $c=$paint.GetPixel($x,$y)
   if($c.G -gt 125 -and $c.G -gt ($c.R*1.48) -and $c.B -gt ($c.R*1.4) -and $c.G -gt ($c.B*.9)){$out.SetPixel($x,$y,$c)}
  }
 }
}
$out.Save("$root\fxf-p.png",[System.Drawing.Imaging.ImageFormat]::Png)
$out.Dispose();$paint.Dispose();$source.Dispose();$base.Dispose()

