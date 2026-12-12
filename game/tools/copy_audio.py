"""Copy Gromnica's sounds and music from NightBrand.

Usage: python3 game/tools/copy_audio.py /path/to/wyprawa

Sound effects are copied as they are (Kenney and other CC0 packs, see
wyprawa/docs/ASSETY_UKLAD.md). Music is re-encoded to 128 kb/s with ffmpeg
to keep the game light. Everything goes to game/assets/audio/ under
readable names.
"""

import os
import re
import shutil
import subprocess
import sys

O = 'Owlish/80-CC0-RPG-SFX/'
SFX = {
    'swing1': 'Sword Attack 1',
    'swing2': 'Sword Attack 2',
    'swing3': 'Sword Attack 3',
    'hit1': 'Sword Impact Hit 1',
    'hit2': 'Sword Impact Hit 2',
    'hit3': 'Sword Impact Hit 3',
    'parry1': 'Sword Parry 1',
    'parry2': 'Sword Parry 2',
    'block1': 'Sword Blocked 1',
    'block2': 'Sword Blocked 2',
    'hurt': 'Owlish/Impacts/hit.wav',
    'armor': 'kenney_armor',
    'step1': 'kenney_step1',
    'step2': 'kenney_step2',
    'step3': 'kenney_step3',
    'step4': 'kenney_step4',
    'step5': 'kenney_step5',
    'cloth1': 'kenney_cloth1',
    'cloth2': 'kenney_cloth2',
    'heal': O + 'spell_01.ogg',
    'roar1': O + 'creature_roar_01.ogg',
    'roar2': O + 'creature_roar_02.ogg',
    'roar3': O + 'creature_roar_03.ogg',
    'growl1': O + 'creature_monster_03.ogg',
    'growl2': O + 'creature_monster_04.ogg',
    'ehurt': O + 'creature_hurt_01.ogg',
    'edie': O + 'creature_die_01.ogg',
    'fireball': 'Fireball 1',
    'deflect': 'kenney_deflect',
    'summon': 'kenney_summon',
    'blast': 'kenney_blast',
    'quake': 'Owlish/Ambience/earthquake.wav',
    'gem': O + 'item_gem_02.ogg',
    'coins': O + 'item_coins_01.ogg',
    'ui': 'Owlish/UI/UI_001.wav',
    'back': 'kenney_back',
    'levelup': 'Level Up Snare',
}
# the cloth rustles are recorded almost silent (peak about -35 dB)
BOOST = {'cloth1': 30, 'cloth2': 30}
# game music slot -> NightBrand track key
MUSIC = {'title': 'intro', 'explore': 'c1', 'boss': 'crypt'}


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else '../wyprawa'
    gra = os.path.join(root, 'gra')
    src = open(os.path.join(root, 'zrodlo', 'main', '08_sprite_sheets.js'), encoding='utf-8').read()
    sfx_paths = dict(re.findall(r'"([^"]+)":"(assets/dzwieki/[0-9a-f]+\.mp3)"', src))
    music_paths = {}
    for name in os.listdir(os.path.join(gra, 'assets')):
        if name.endswith('.js'):
            text = open(os.path.join(gra, 'assets', name), encoding='utf-8', errors='ignore').read()
            music_paths.update(re.findall(r'"([A-Za-z0-9_]+)":"(assets/muzyka/[0-9a-f]{64}\.mp3)"', text))
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'audio')
    os.makedirs(out, exist_ok=True)
    for name, key in SFX.items():
        dst = os.path.join(out, name + '.mp3')
        if name in BOOST:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(gra, sfx_paths[key]), '-af',
                            'volume=%ddB' % BOOST[name], dst], check=True)
        else:
            shutil.copyfile(os.path.join(gra, sfx_paths[key]), dst)
    for slot, key in MUSIC.items():
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(gra, music_paths[key]), '-b:a', '128k',
             os.path.join(out, 'music_' + slot + '.mp3')],
            check=True)
    total = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))
    print(len(SFX), 'sounds,', len(MUSIC), 'tracks,', round(total / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
