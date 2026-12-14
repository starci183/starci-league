#!/bin/bash
cd "$(dirname "$0")"
for v in ${@:-1 2 3 4 5}; do "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=3000 --window-size=1920,1900 --screenshot="$(cygpath -m $PWD)/out/c4-$v.png" "file:///$(cygpath -m $PWD)/match.html?s=c4&v=$v" 2>/dev/null
python -c "
from PIL import Image; import numpy as np; im=Image.open('out/c4-$v.png').convert('RGB'); a=np.array(im); rows=np.where(a.reshape(a.shape[0],-1).std(1)>2)[0]; b=rows.max()+40
im.crop((0,0,1920,min(b,a.shape[0]))).save('out/c4-$v.jpg',quality=88); im.crop((0,0,1920,1080)).save('out/c4-$v-screen.png')"; done
