# Gromnica: zlecenie grafik dla ChatGPT

Gotowe prompty do generatora obrazów (ChatGPT). Prompty są po angielsku, bo generator lepiej go słucha. Opisy wokół nich są po polsku.

## Jak pracować

1. Otwórz **nowy czat** w ChatGPT i wklej najpierw **Prompt główny (rola grafika)**. Poczekaj, aż odpowie „Ready”.
2. W **tym samym czacie** wklejaj prompty pakietu po kolei, jeden obraz na raz. Dzięki temu styl się trzyma.
3. Jeśli obraz jest prawie dobry, nie generuj od nowa. Napisz poprawkę, np. „Same image, but make the church smaller and remove the moon glow on the left”.
4. Gdy styl zacznie się rozjeżdżać, napisz: `Keep exactly the same pixel size, palette and lighting as the first image in this chat.`
5. Zapisuj pliki jako **PNG**, nie JPG. JPG brudzi krawędzie pikseli.
6. Wrzuć pliki do tego repo (GitHub → folder → Add file → Upload files) pod nazwami podanymi przy każdym zadaniu.

Ja potem: przytnę obrazy, zamienię tło na przezroczyste, dopasuję wielkość piksela do gry, skleję krawędzie, żeby się zapętlały, podepnę do gry i wyślę Ci zrzuty do oceny.

### Kontrola przed wysłaniem (30 sekund)

- [ ] Piksele są ostre i wszędzie tej samej wielkości (powiększ obraz).
- [ ] Brak napisów, ramek, podpisów i znaku wodnego.
- [ ] Tło jest przezroczyste albo jednolicie różowe (#FF00FF) bez cieni i poświaty.
- [ ] Nic ważnego nie jest ucięte u góry.
- [ ] Warstwa nie jest za jasna. Ma być tłem, a nie konkurować z rycerzem.

Krawędzi do zapętlenia nie musisz sprawdzać. Jeśli się nie zgadzają, poprawię je sam.

---

## Prompt główny (rola grafika)

Wklej raz, na początku czatu.

```
You are a senior pixel-art artist and art director for a 2D game. You create environments, props and characters for GROMNICA, a dark gothic soulslike side-scroller. I will ask for one asset at a time. Keep the style below identical in every image you make in this chat. If my request conflicts with these rules, follow the rules and tell me.

THE WORLD
- Polish folk horror, 17th-18th century countryside under an eclipsed black sun that never sets. Wooden churches with onion-dome bell towers, roadside shrines (kapliczki) with candles, wayside crosses, village cemeteries, peat swamps, willows, burnt villages, ash falling like snow.
- Themes: grief, penance, holy candles (gromnice), church bells, decay. Beautiful but grim, quiet and sad rather than gory.
- The player is a knight in dark worn steel armor with a long tattered red cape and a big sword. Enemies come from Slavic folklore: drowned men (utopce), horned forest devils (biesy), will-o'-the-wisps (bledne ogniki), the two-souled strzyga.

STYLE RULES
- True pixel art: hard pixel edges, no anti-aliasing, no blur, no smooth airbrush gradients. Shade with flat color bands and ordered dithering. No painterly look, no 3D render look, no photo textures.
- Pixel scale: at 1536x1024, one art pixel is a 4x4 block of image pixels (effective canvas about 384x256). Keep this pixel size the same in every image.
- Pure side view, camera at ground level, no top-down tilt, no fisheye.
- Limited palette of about 16-24 colors built from: near-black #0c0410 and #14060a, dark plum #2a0c16, #170610, #0d0408, maroon #34101a and #4a1416, rust red #7a2c1e, ember orange #c0502a, sun gold #f4cc8c, pale ash #d8c8b8, cold steel grey #6a6670. Ghost cyan #8ae8d4 is reserved for spirits and magic only.
- Light: red-gold glow of the eclipsed sun from the upper right. Silhouettes get a thin rim light on their right edges. Candles and lanterns, when lit, give small warm pools of light.
- Atmospheric depth: far things are flat, hazy and low-contrast; near things are darker with sharper rim light.
- Backgrounds sit behind gameplay, so they must stay dark and calm. The brightest values belong to the sky, fire and the player.

TECHNICAL RULES
- Never draw text, letters, numbers, logos, UI, signatures, watermarks, frames or borders.
- No people or creatures unless I ask for them.
- When I ask for a transparent asset, use real transparency. If you cannot, fill everything outside the asset with flat solid magenta #FF00FF: no shading, no glow, no gradient in it, and never use magenta inside the asset.
- Parallax layers must tile horizontally: the right edge must continue seamlessly into the left edge.
- Do not crop objects at the top or sides unless they continue across the tiling edge.
- Default size: 1536x1024 landscape.

Reply "Ready" and wait for my first asset.
```

---

## Pakiet 1: tło pierwszej krainy (Rozstaje Popiołów)

To 4 obrazy, od najdalszego do najbliższego. W grze przesuwają się z różną prędkością, co daje głębię.

Folder: `game/art_src/tlo1/`. Pliki: `niebo.png`, `daleko.png`, `srodek.png`, `blisko.png`.

### 1/4: Niebo (`niebo.png`), nieprzezroczyste, nie przesuwa się

```
Asset 1 of 4: SKY for the first area, "Crossroads of Ashes". Opaque image, 1536x1024 landscape. This layer does not scroll, so it does not need to tile.
- Vertical gradient made of flat color bands with dithered transitions: top near-black #0c0410, then deep maroon #34101a, a glowing rust-red haze #7a2c1e around 60-65% from the top (the horizon glow), fading back to dark #14060a at the bottom.
- The eclipsed sun: a perfectly round black disc with a thin bright gold ring #f4cc8c, surrounded by a soft red-orange corona drawn as 3-4 dithered concentric rings. Center at 70% from the left and 29% from the top. Ring diameter about 15% of the image height.
- Sparse 1-pixel stars and a few drifting ash flakes, only in the top 35%.
- Two or three long, thin horizontal cloud streaks low in the sky, lit from below in dark red, slightly overlapping the corona.
- Nothing else: no ground, no hills, no trees, no buildings, no birds.
```

### 2/4: Daleki plan (`daleko.png`), przezroczysty, przesuwa się bardzo wolno

```
Asset 2 of 4: FAR PARALLAX LAYER. Transparent background, 1536x1024, must tile horizontally.
- Low rolling hills in the bottom part of the image. The hill line sits about 58-62% from the top and rises and falls gently. Below the hill line everything is filled solid down to the bottom edge.
- Flat silhouette color #2a0c16, with a 1-pixel lighter rim #4a1416 on edges facing up and right. Almost no interior detail: it is far away in red haze.
- Small distant silhouettes on the hills, spaced widely with empty stretches between them: two wooden Polish churches with onion-dome bell towers topped with crosses, a cluster of thatched cottages, one post windmill, a row of thin poplars, a lone wayside cross on a hilltop.
- The tallest building reaches at most 15% of the image height above the hill line.
- Everything above the silhouettes is transparent.
```

### 3/4: Środkowy plan (`srodek.png`), przezroczysty

```
Asset 3 of 4: MIDDLE PARALLAX LAYER. Transparent background, 1536x1024, must tile horizontally. Same style and palette as the previous assets.
- Ground line about 67% from the top, uneven, filled solid down to the bottom edge with #170610.
- On it, in 4-5 groups separated by empty gaps: crooked leafless trees with long hanging branches; a leaning wooden cemetery cross with a small tin roof; a broken wattle fence; the charred frame of a burnt cottage; a weeping willow bending over a dark pond edge; tufts of tall dry grass and reeds.
- Objects rise at most 35% of the image height above the ground line.
- Colors from #170610 up to #34101a, with a thin dark-red rim light on right-facing edges. A little detail is visible (bark, boards, thatch) but the layer stays dark.
- Everything above the objects is transparent.
```

### 4/4: Bliski plan (`blisko.png`), przezroczysty, przesuwa się najszybciej

```
Asset 4 of 4: NEAR PARALLAX LAYER, right behind the player. Transparent background, 1536x1024, must tile horizontally. Same style and palette as the previous assets.
- Ground line about 79% from the top, filled solid down to the bottom edge with #0d0408.
- Only a few large shapes with wide empty gaps between them (at least 40% of the width is empty sky): a massive gnarled oak trunk with exposed roots and one broken branch; a ruined stone church arch with a fallen column; a tall wooden roadside cross with a small carved crucifix and a hanging unlit lantern; three or four tilted gravestones half sunk in the soil.
- Objects rise up to 55% of the image height above the ground line.
- Nearly black #0d0408 body with a 1-2 pixel crimson-gold rim light only on right edges. Very little interior detail, these are silhouettes.
- Everything above the objects is transparent.
```

---

## Pakiet 2: kapliczka i przedmioty (po pakiecie 1)

Folder: `game/art_src/rekwizyty/`. Każdy przedmiot to osobny obraz na **różowym tle #FF00FF**, wyśrodkowany, podstawa przy dolnej krawędzi.

**Skala:** rycerz ma w grze około **40 pikseli sztuki** wzrostu. Wielkości poniżej są podane w tych pikselach.

### Kapliczka: zgaszona i zapalona (`kapliczka_zgaszona.png`, `kapliczka_zapalona.png`)

```
New asset: ROADSIDE SHRINE (kapliczka), the checkpoint of the game. 1024x1024, flat solid magenta #FF00FF background, object centered, its base touching the bottom of the image. Same pixel size, palette and light as before.
- A small Polish wooden roadside shrine on a thick carved post: a little house-shaped box with a steep shingled roof topped by an iron cross, a glass-less niche with a tiny painted icon of a sorrowful Madonna, carved folk ornaments, a wreath of dried flowers and a faded ribbon on the post. A stone base with moss.
- Height about 56 art pixels (the knight is about 40 art pixels tall).
- This version is UNLIT: no candles burning, cold and dark, slight rim light from the upper right.
```

Potem, w tym samym czacie:

```
Same shrine, identical shape, size and position, pixel for pixel. Now LIT: three thin candles burning in the niche, warm gold #f4cc8c light on the icon and the inside of the niche, small warm glow on the post. Do not add any glow on the magenta background.
```

### Dzwon (`dzwon.png`)

```
New asset: CHURCH BELL on a wooden frame, standing alone at the end of the level. 1024x1024, flat solid magenta #FF00FF background, base touching the bottom. Same style.
- A heavy dark bronze bell with green patina and a cracked rim, hanging from a weathered wooden yoke on two posts with a small shingled roof. A rope hangs down. Size about 70 art pixels tall.
```

### Ikony przedmiotów (`ikony.png`)

```
New asset: ITEM ICONS, one image with 4 icons in a single row on flat solid magenta #FF00FF, evenly spaced, each about 24 art pixels: 1) a gromnica candle (tall white church candle with a ribbon, lit), 2) a small clay urn of grey ash, 3) a rusty iron key, 4) a wooden rosary with a cross. Same style, clean dark outline around each icon.
```

---

## Pakiet 3: test jednego wroga (po pakiecie 2)

Animacja jest dla ChatGPT najtrudniejsza, bo każda klatka wychodzi trochę inaczej. Dlatego najpierw robimy projekt postaci, a dopiero potem arkusz klatek.

Proponowany wróg testowy: **Mamuna**, bagienna wiedźma porywająca dzieci. Pasuje do bagien i nie ma jej jeszcze w grze.

Folder: `game/art_src/mamuna/`.

### Krok A: projekt postaci (`mamuna_projekt.png`)

```
New asset: ENEMY CHARACTER DESIGN, "Mamuna", a swamp hag from Slavic folklore who steals children. 1024x1024, flat solid magenta #FF00FF background. Same pixel size and palette as before.
- Pure side view, facing RIGHT, standing idle pose, full body, feet touching an invisible line at 90% of the image height.
- Hunched tall gaunt woman, long matted black hair with river weed, pale grey-green skin, a torn wet linen shift, very long arms with hooked black nails, bare bony feet, a broken wicker cradle hanging from her back. Small cold cyan #8ae8d4 glints in the eyes.
- Height about 50 art pixels. Clear readable silhouette, strong dark outline.
```

### Krok B: arkusz klatek (`mamuna_arkusz.png`)

```
Using EXACTLY this Mamuna character (same proportions, colors, hair, cradle, outline and pixel size), make a SPRITE SHEET. 1536x1024, flat solid magenta #FF00FF background.
- Invisible grid of 4 columns x 2 rows, all cells equal (384x512). Do not draw grid lines.
- One frame per cell, character centered horizontally, feet on the same baseline at 90% of each cell's height, same size in every frame. Nothing crosses a cell border.
- All frames are pure side view, facing RIGHT.
- Row 1, frames 1-4: a slow shambling walk cycle (contact, down, passing, up).
- Row 2: frame 1 attack wind-up (arms raised high, claws spread), frame 2 attack swing (lunging forward, claws low), frame 3 hurt (recoiling back), frame 4 death (collapsed in a heap on the ground).
```

Jeśli arkusz wyjdzie niespójny, proś o jeden rząd na raz: `Only row 1, 4 frames in a single row, 1536x512`.

---

## Na później (jeszcze nie zlecać)

- **Tekstury podłoża** (ziemia, kamień, deski) jako kafelki 16×16. Generator słabo trzyma siatkę, więc pewnie zrobię je sam albo ułożymy je z jednego większego obrazu.
- **Druga kraina** (bagna, cerkiew w ruinie) z nowym zestawem warstw tła.
- **Portrety** postaci do dialogów.
