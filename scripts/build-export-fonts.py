"""Polices des exports (cartes, planches, dossiers) : le moteur next/og ne lit que TTF/OTF.
Convertit les woff2 auto-hébergés de public/fonts (licence OFL) en TTF, fusionne les
sous-ensembles latin et latin-ext (accents, œ) et fige les polices variables.
Usage : python3 scripts/build-export-fonts.py"""
import os, shutil, tempfile
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
from fontTools.varLib.instancer import instantiateVariableFont

SRC, OUT = "public/fonts", "assets/fonts/export"
JOBS = {
  "Anton-Regular": ("anton", ["anton-latin-400-normal", "anton-latin-ext-400-normal"], None),
  "BarlowCondensed-BlackItalic": ("barlow-condensed", ["barlow-condensed-latin-900-italic", "barlow-condensed-latin-ext-900-italic"], None),
  "BarlowCondensed-Black": ("barlow-condensed", ["barlow-condensed-latin-900-normal", "barlow-condensed-latin-ext-900-normal"], None),
  "BarlowCondensed-Bold": ("barlow-condensed", ["barlow-condensed-latin-700-normal", "barlow-condensed-latin-ext-700-normal"], None),
  "BarlowCondensed-SemiBold": ("barlow-condensed", ["barlow-condensed-latin-600-normal", "barlow-condensed-latin-ext-600-normal"], None),
  "Barlow-Medium": ("barlow", ["barlow-latin-500-normal", "barlow-latin-ext-500-normal"], None),
  "Barlow-SemiBold": ("barlow", ["barlow-latin-600-normal", "barlow-latin-ext-600-normal"], None),
  "Cinzel-Bold": ("cinzel", ["cinzel-latin-700-normal", "cinzel-latin-ext-700-normal"], None),
  "Cinzel-Black": ("cinzel", ["cinzel-latin-900-normal", "cinzel-latin-ext-900-normal"], None),
  "Fraunces-Regular": ("fraunces", ["fraunces-latin-wght-normal", "fraunces-latin-ext-wght-normal"], {"wght": 420}),
  "Fraunces-Italic": ("fraunces", ["fraunces-latin-wght-italic", "fraunces-latin-ext-wght-italic"], {"wght": 420}),
  "Fraunces-SemiBold": ("fraunces", ["fraunces-latin-wght-normal", "fraunces-latin-ext-wght-normal"], {"wght": 620}),
  "Caveat-Bold": ("caveat", ["caveat-latin-700-normal"], None),
}
os.makedirs(OUT, exist_ok=True)
tmp = tempfile.mkdtemp()
for name, (fam, parts, axes) in JOBS.items():
  paths = []
  for i, p in enumerate(parts):
    f = TTFont(f"{SRC}/{fam}/{p}.woff2")
    f.flavor = None
    if axes:
      f = instantiateVariableFont(f, {k: v for k, v in axes.items() if k in [a.axisTag for a in f["fvar"].axes]} | {a.axisTag: a.defaultValue for a in f["fvar"].axes if a.axisTag not in axes})
    out = f"{tmp}/{name}-{i}.ttf"; f.save(out); paths.append(out)
  if len(paths) == 1:
    shutil.copy(paths[0], f"{OUT}/{name}.ttf")
  else:
    try:
      Merger().merge(paths).save(f"{OUT}/{name}.ttf")
    except Exception as e:
      print("fusion impossible", name, e); shutil.copy(paths[0], f"{OUT}/{name}.ttf"); shutil.copy(paths[1], f"{OUT}/{name}-ext.ttf")
  print(name, os.path.getsize(f"{OUT}/{name}.ttf"))
for fam in sorted({j[0] for j in JOBS.values()}):
  shutil.copy(f"{SRC}/{fam}/LICENSE", f"{OUT}/LICENSE-{fam}.txt")
