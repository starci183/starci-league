# Art style for heroes and skills

How a hero and its skills are drawn. The conventions come from a study of 50 League of Legends champions (their 50 loading-screen
arts and all 250 passive and Q/W/E/R icons, read from Riot's public Data Dragon on 2026-11-29) and are applied to our own anime
look. Only the conventions are borrowed: every character, name and design is our own, and no Riot image is kept in this repository.

## Concept chốt (owner, 2026-11-29): một nét vẽ cho cả game

- **Loài giữ nguyên.** Tướng là người, thú, máy, cây... đều được (cua vẫn là cua, gấu vẫn là gấu). Thứ phải thống nhất là **nét vẽ**.
- **Card tướng:** nét anime sạch như `art/lirien/final/card.jpg`: line sạch, cel shading mềm, chuyển màu nhẹ, khối đơn giản, ít chi tiết
  bẩn, rỉ, sần; không tả thực. Sinh vật thì vẽ như linh vật anime có biểu cảm. Nền: một màu tối của tướng, một quầng sáng sau lưng, vài
  tia; không khói, không cảnh.
- **Icon chiêu và đồ:** cùng nét anime với 4 icon của Lirien (`art/lirien/final/*.png`): khối sạch, cel shading mềm, ánh sáng dịu
  hơi sương, nền tối một màu, chủ thể chéo góc, màu theo tướng (đồ: màu của món). Không bóng đậm kiểu kim loại, không tả thực.
- **Khi vẽ:** luôn đính card Lirien làm ảnh mẫu nét (chỉ lấy nét, không lấy nhân vật); ảnh mẫu nội dung chỉ để giữ dáng, đạo cụ, màu.
  Mẫu đã duyệt nét cho sinh vật: `art/crab/v2/card.png`.

## Hero card art

1. **Three-quarter crop, the character fills the card.** Head in the upper third, the body cut at the thighs or hips, the prop or
   the spell breaking past the edge. A full body standing in empty space reads small on a card.
2. **The face is the focal point.** Three-quarter face toward the viewer, the eyes the brightest or most saturated spot, an
   expression that tells the personality (smirk, glare, grin).
3. **A moment of action on a diagonal.** Leaning, casting, turning; the prop pointed at the viewer. Almost no card stands straight.
4. **The background is magic, not empty.** A darker, softer layer of the hero's own magic: glowing runes, mist, sparks, swirling
   energy in the hero's palette, giving a mysterious mood; never a flat gradient, never a busy scene that competes with the face.
5. **Rim light and value contrast.** The hero is lighter than the background, with a bright edge on the silhouette.
6. **One silhouette mark and one signature prop.** Each hero owns a shape readable at thumbnail size and a prop that shows the kit
   (Mirri: the wide hat with ears through it, the raised mirror).
7. **Palette: one main hue, one secondary, one small accent**, the same hues as the hero's skills.

## Skill art

1. **One hue family per hero, shared by all five images.** In the study nearly every champion's five icons sit in one hue family
   (all fire orange, all ice blue, all violet), with a bright near-white core. The few exceptions are a single icon that marks a
   different mechanic.
2. **Four kinds of subject, in this mix.** Roughly two in five icons are a pure effect (orb, slash, wave, spiral, sigil); about a
   quarter show the hero's silhouette in motion (dash, leap, cast); about a quarter show a close-up of the hero's hand, fist or
   weapon; about one in eight is the hero's face, mostly on the passive or the ultimate.
3. **Diagonal motion.** Slashes, dashes and projectiles run corner to corner, most often from lower left to upper right.
4. **Bright core, dark corners.** One glowing centre, the edges falling into the background colour, so the icon reads at 40 px.
5. **Full bleed: no frame, no border, no text.** The game draws the frame.
6. **The passive is the hero's identity** (face, eye, emblem); **the ultimate is the strongest image** (largest effect or the whole
   hero mid-skill, most light).
7. **Our look:** anime line and cel shading in place of the painterly render, the same hue rules, 1 to 2 colours.
