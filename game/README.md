# Gromnica

Soulslike 2D w klimacie polskiego folk-horroru. Prowadzisz Hadræna, rycerza w czerwonym płaszczu z dwuręcznym mieczem. Wędrujesz od kapliczki do kapliczki pod czarnym słońcem, a na końcu stajesz do walki ze Strzygą o dwóch duszach.

Otwórz `index.html` w przeglądarce. Gra nie potrzebuje budowania. Poziom i tła powstają w kodzie (`game.js`). Rycerz, wrogowie, muzyka i dźwięki pochodzą z NightBrand (patrz niżej).

## Sterowanie

| Akcja | Klawiatura | Gamepad |
| --- | --- | --- |
| Ruch | A / D, strzałki | lewa gałka, krzyżak |
| Skok | Spacja | A |
| Atak (combo ×3) | J, X | X |
| Unik (nietykalność) | K, Shift, C | B, RT |
| Parowanie | L, V | LB, RB, LT |
| Gromnica (leczenie) | F, R | Y |
| Modlitwa przy kapliczce | E, W | krzyżak w górę |
| Pauza, wycisz | Esc, M | Start |

### Telefon (dotyk)

Przyciski dotykowe pojawiają się same na telefonie i tablecie. Graj w poziomie.

- **Ruch:** dotknij lewej połowy ekranu i przeciągnij. Gałka pojawia się pod palcem.
- **Modlitwa przy kapliczce:** gałka w górę.
- **Przyciski po prawej:** Skok, Atak, Unik, Paruj, Lecz.
- **U góry:** pauza (II) i pełny ekran.

W menu kapliczki gałka wybiera, Atak zatwierdza, a Unik wychodzi.

## Mechaniki

- Parowanie tuż przed ciosem ogłusza wroga, a następne cięcie to kontra (×3, na bossa ×2,5). Pociski ogników da się odbić.
- Czerwona poświata zapowiada cios, którego nie da się sparować: trzeba zrobić unik.
- Po śmierci popiół zostaje przy cieniu pątnika. Jeśli zginiesz drugi raz, zanim go odzyskasz, przepada.
- Modlitwa przy kapliczce leczy, odnawia gromnice i przywraca wrogów. Za popiół kupisz tam ulepszenia: zdrowie, obrażenia i dodatkową gromnicę.
- Postęp zapisuje się w przeglądarce (localStorage, klucz `gromnica_save_v1`).

## Grafika postaci

Rycerz Hadræn (`gra/assets/bohaterowie/`, klatki z boku), utopiec, bies, błędny ognik i Strzyga (obie fazy, `gra/assets/wrogowie/`) pochodzą z arkuszy gry NightBrand (repo `y33bau/wyprawa`). Skok rycerza używa klatek chodu, bo arkusze nie mają osobnej animacji skoku. Narzędzie `tools/build_sprites.py` wycina z nich klatki, przycina je, skaluje i składa w atlas `assets/sprites.webp` z opisem w `assets/sprites.js`:

```
python3 game/tools/build_sprites.py /ścieżka/do/wyprawa
```

Bez atlasu gra nadal działa i rysuje postacie kształtami z kodu.

## Muzyka i dźwięki

`tools/copy_audio.py` kopiuje z NightBrand 37 efektów (Kenney i inne paczki CC0, opis źródeł w `wyprawa/docs/ASSETY_UKLAD.md`) oraz 3 utwory do `assets/audio/`. Utwory są przekodowane do 128 kb/s:

- menu i zakończenie: `intro`,
- eksploracja: `c1` (Spalona Osada),
- walka ze Strzygą: `crypt`.

```
python3 game/tools/copy_audio.py /ścieżka/do/wyprawa
```

Głośność efektów jest wyrównywana w kodzie (`SAMPLE_DB` w `game.js`). Muzyka i dźwięk mają osobne przełączniki w menu pauzy, zapamiętywane w przeglądarce. Gra otwarta z pliku odtwarza efekty przez `<audio>`, a z serwera przez Web Audio. Gdy plik się nie wczyta, gra odtwarza dźwięk generowany w kodzie.
