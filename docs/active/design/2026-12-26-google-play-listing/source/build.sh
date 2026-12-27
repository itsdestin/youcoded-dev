#!/usr/bin/env bash
# Redraws the Play listing pictures from source/*.png (real screens from scripts/shoot) into images/.
set -euo pipefail
cd "$(dirname "$0")"; PROBE=../../../../../scripts/ui-probe.mjs
page() { cat <<H
<!doctype html><meta charset=utf-8>
<style>@font-face{font-family:Outfit;src:url(outfit-latin.woff2);font-weight:100 900}@font-face{font-family:"DM Sans";src:url(dm-sans-900.woff2);font-weight:900}*{margin:0;box-sizing:border-box}body{background:#F7F0FB;color:#21152C;overflow:hidden;width:$1px;height:$2px;font-family:"DM Sans"}
h1{font-weight:900;letter-spacing:-.05em;line-height:1.02;font-size:47px;text-align:center;padding:54px 30px 0;text-wrap:balance}b{color:#9750AA;font-weight:900}
.p{position:absolute;left:50%;top:190px;width:352px;transform:translateX(-50%);border-radius:34px;overflow:hidden;border:7px solid #21152C;box-shadow:0 18px 50px #21152C30}.p img{display:block;width:100%}
.w{font-family:Outfit;font-weight:600;letter-spacing:-.035em}.w span{background:linear-gradient(100deg,#9D5BD0,#D25AA0);-webkit-background-clip:text;color:transparent}</style>$3
H
}
shot() { node $PROBE "file://$PWD/$1.html" --size "$2" --wait 'document.fonts.status=="loaded"&&[...document.images].every(i=>i.complete)' --settle 500 --shot "$PWD/$1.raw.png" >/dev/null; }
i=0
while IFS='|' read -r img words; do i=$((i+1))
  phones="<div class=p><img src=$img.png></div>"
  # Three looks of the same screen, the middle one in front.
  [ "$img" = theme ] && phones="<div class=p style='left:24%;top:250px;width:300px'><img src=theme-meadow-mist.png></div><div class=p style='left:76%;top:250px;width:300px'><img src=theme-halftone-dimension.png></div><div class=p style='top:210px;width:330px'><img src=theme-golden-sunbreak.png></div>"
  page 540 960 "<h1>$words</h1>$phones" > s$i.html
  shot s$i 540x960
  magick s$i.raw.png -filter Lanczos -resize 1080x1920! -background '#F7F0FB' -alpha remove -alpha off PNG24:../images/screenshot-$i.png
done <<'L'
home|ask for an app. <b>use it.</b>
picture|your assistant, <b>right on your phone.</b>
theme|make it look like <b>you.</b>
market|share what you make. <b>use what others made.</b>
ask|it asks <b>before it acts.</b>
games|play a friend <b>while it works.</b>
L
page 1024 500 "<div style='position:absolute;left:82px;top:0;height:500px;display:flex;flex-direction:column;justify-content:center;gap:26px'><div style='display:flex;align-items:center;gap:22px'><img src=icon.png width=104><div class=w style='font-size:92px;line-height:1'><span>you</span>coded</div></div><div style='font:400 38px Outfit;color:#43354E'>open source everything</div></div><div class=p style='left:auto;right:70px;top:52px;width:290px;transform:none'><img src=home.png></div>" > f.html
shot f 1024x500
magick f.raw.png -resize 1024x500! -background '#F7F0FB' -alpha remove -alpha off PNG24:../images/feature-1024x500.png
rm -f ./*.html ./*.raw.png
