#!/bin/bash
# Build the Cocos client (run ONLY through tmp/with-lock.sh) and keep a private copy to play/screenshot from.
set -e
cd D:/Repositories/starci-league
node scripts/build-cocos.mjs > art/ui/board/_work/build.log 2>&1
rm -rf art/ui/board/_work/site
cp -r cocos/build/web-desktop art/ui/board/_work/site
echo built
