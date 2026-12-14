#!/bin/bash
# stage-4 chain resolution clip: out/c4-stage.mp4 (24 fps, 7.8 s)
cd "$(dirname "$0")"; mkdir -p out/c4f; rm -f out/c4f/*.png; P=$(cygpath -m $PWD)
for i in $(seq 0 187); do t=$(python -c "print(round($i/24,4))")
 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=1200 --window-size=1920,1080 --screenshot="$P/out/c4f/f$(printf %03d $i).png" "file:///$P/match.html?s=c4&v=4&t=$t" >/dev/null 2>&1; done
ffmpeg -y -loglevel error -framerate 24 -i out/c4f/f%03d.png -vf "scale=1280:-2:flags=lanczos" -c:v libx264 -crf 20 -pix_fmt yuv420p out/c4-stage.mp4
python -c "
from PIL import Image
fs=[10,30,60,75,100,130,150,180]; c=Image.new('RGB',(1920,540*2))
for k,f in enumerate(fs[:6]): c.paste(Image.open(f'out/c4f/f{f:03d}.png').convert('RGB').resize((640,360)),((k%3)*640,(k//3)*360))
c.crop((0,0,1920,720)).save('out/c4-stage-steps.jpg',quality=86)"
echo DONE
