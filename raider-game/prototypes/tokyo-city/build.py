#!/usr/bin/env python3
"""Bundle the Tokyo city-map prototype into single HTML files.

dist/tokyo-city.html           full document, three.js inlined (open directly in Safari, works offline)
dist/tokyo-city.artifact.html  page body only (the Artifact publisher adds the document skeleton)

three.js r160 (MIT) comes from the repository's assets/vendor copy; nothing is fetched.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SRC = os.path.join(HERE, 'src')
ORDER = ['engine.js', 'styles.js', 'assets-common.js', 'assets-japan.js', 'assets-tokyo.js', 'assets-usa.js', 'assets-hk.js', 'assets-uk.js', 'assets-chicago.js', 'assets-latam.js', 'assets-au.js', 'assets-osaka.js', 'assets-sapporo.js', 'assets-de.js', 'assets-frankfurt.js', 'assets-fr.js', 'assets-paris.js', 'assets-kr.js', 'assets-seoul.js', 'assets-sf.js', 'assets-sanfrancisco.js', 'assets-gulf.js', 'assets-dubai.js', 'profile-tokyo.js', 'districts-tokyo.js', 'profile-newyork.js', 'districts-newyork.js', 'profile-hongkong.js', 'districts-hongkong.js', 'profile-london.js', 'districts-london.js', 'profile-chicago.js', 'districts-chicago.js', 'profile-buenosaires.js', 'districts-buenosaires.js', 'profile-sydney.js', 'districts-sydney.js', 'profile-osaka.js', 'districts-osaka.js', 'profile-sapporo.js', 'districts-sapporo.js', 'profile-frankfurt.js', 'districts-frankfurt.js', 'profile-paris.js', 'districts-paris.js', 'profile-seoul.js', 'districts-seoul.js', 'profile-sanfrancisco.js', 'districts-sanfrancisco.js', 'profile-dubai.js', 'districts-dubai.js', 'profiles-qa.js', 'profile-schema.js', 'generator.js', 'runtime.js', 'cityapi.js', 'econ-mock.js', 'econ-dev.js', 'econ-rev85-readonly.js', 'econ-ro-session.js', 'econ-bridge-session.js', 'app.js', 'nav.js', 'bench.js']

three = open(os.path.join(ROOT, 'assets', 'vendor', 'three-r160.min.js'), encoding='utf-8').read()
three = three.replace('console.warn(\'Scripts "build/three.js" and "build/three.min.js" are deprecated with r150+, and will be removed with r160. Please use ES Modules or alternatives: https://threejs.org/docs/index.html#manual/en/introduction/Installation\'),', 'void 0,', 1)
shell = open(os.path.join(SRC, 'shell.html'), encoding='utf-8').read()
app = '\n'.join(open(os.path.join(SRC, f), encoding='utf-8').read() for f in ORDER)
# Phase 5 B0: the REAL rev85 snapshot timelines (captured from a copy of the game) ride along for ?econ=rev85ro.
# They are data only (compact JSON); the adapter reads them and never writes anywhere.
import json, glob
FIX = os.path.join(HERE, 'fixtures', 'rev85', 'real')
fx = {}
for f in sorted(glob.glob(os.path.join(FIX, 't*.json'))):
    fx[os.path.splitext(os.path.basename(f))[0]] = json.load(open(f, encoding='utf-8'))
fxjs = 'window.CE_RO_FIXTURES = ' + json.dumps(fx, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
app = fxjs + '\n' + app
for bad in ('</script', '<!--'):
    assert bad not in app, bad
body = shell + '\n<script>/* three.js r160 — MIT License, Copyright 2010-2023 three.js authors */\n' + three + '\n</script>\n<script>\n' + app + '\n</script>\n'
DIST = os.environ.get('DIST') or os.path.join(HERE, 'dist')  # DIST=... builds elsewhere (tests running on dist/ are not disturbed)
os.makedirs(DIST, exist_ok=True)
full = ('<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n'
        '</head>\n<body>\n' + body + '</body>\n</html>\n')
open(os.path.join(DIST, 'tokyo-city.html'), 'w', encoding='utf-8').write(full)
open(os.path.join(DIST, 'tokyo-city.artifact.html'), 'w', encoding='utf-8').write(body)
print('dist/tokyo-city.html', len(full.encode('utf-8')), 'bytes')
