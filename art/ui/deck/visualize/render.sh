#!/bin/bash
# Render deck.html to deck.png (+ deck.jpg q88 for the phone). Usage: render.sh [height]
cd "$(dirname "$0")"; h=${1:-2300}
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=3000 --window-size=1920,$h --screenshot="$(cygpath -w "$PWD/deck.png")" "file:///$(cygpath -m "$PWD/deck.html")" 2>/dev/null
python -c "from PIL import Image;im=Image.open('deck.png').convert('RGB');im.save('deck.jpg',quality=88);im.crop((0,0,1920,1080)).save('screen.png');print(im.size)"
