# Cuts the fonts of the other languages down to the letters in src/i18n/*.js. Needed again when their texts change:
#   uv run --with fonttools --with brotli python assets/build_fonts.py <folder with the .ttf files of https://github.com/google/fonts>
import re
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONTS = {
    "fa": "Lalezar-Regular", "ar": "Lalezar-Regular", "hi": "Baloo2[wght]", "tr": "Baloo2[wght]", "ru": "Rubik[wght]",
    "zh": "ZCOOLKuaiLe-Regular", "ja": "MochiyPopOne-Regular", "ko": "Jua-Regular",
}
root = Path(__file__).parent
for lang, name in FONTS.items():
    words = (root.parent / f"src/i18n/{lang}.js").read_text()
    letters = set(re.sub(r'^ *"(?:[^"\\]|\\.)*": ', "", words, flags=re.M)) | set(map(chr, range(32, 127))) | set("“”…—·")
    font = TTFont(Path(sys.argv[1]) / f"{name}.ttf")
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": 800})
    if lang == "fa":  # draws 0-9 as Persian digits
        for table in font["cmap"].tables:
            table.cmap.update({ord("0") + i: table.cmap[ord("۰") + i] for i in range(10) if ord("۰") in table.cmap})
    options = subset.Options(flavor="woff2", layout_features=["*"], name_IDs=["*"], drop_tables=["FFTM", "DSIG"])
    cutter = subset.Subsetter(options)
    cutter.populate(text="".join(letters))
    cutter.subset(font)
    subset.save_font(font, root / f"fonts/{lang}.woff2", options)
    print(lang, "has no", "".join(sorted(c for c in letters if ord(c) not in font.getBestCmap())))
