#!/bin/bash
# Render match.html states to PNG/JPG for the phone. Usage: render.sh [state...]
cd "$(dirname "$0")"; mkdir -p out
for s in ${@:-main answer resolve draw pick}; do
 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=3000 --window-size=1920,${H:-1900} --screenshot="$(cygpath -m $PWD)/out/$s.png" "file:///$(cygpath -m $PWD)/match.html?s=$s" 2>/dev/null
 python -c "
from PIL import Image; im=Image.open('out/$s.png').convert('RGB')
import numpy as np; a=np.array(im); rows=np.where(a.reshape(a.shape[0],-1).std(1)>2)[0]; b=rows.max()+40 if len(rows) else a.shape[0]
im.crop((0,0,1920,min(b,a.shape[0]))).save('out/$s.jpg',quality=88); im.crop((0,0,1920,1080)).save('out/$s-screen.png')"
done; ls out
