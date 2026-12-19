"""Builds the ArchCRM measuring-tape logo SVGs from one set of geometry.

The mark is a lowercase "a": a measuring tape curls round into the bowl and
drops straight down as the stem. Everything is drawn as filled shapes on a
48-unit grid; tick marks and the gap where the stem passes in front of the
tape are cut out with a mask, so the files work on any background.

Run: python3 design/logo/build.py   (writes into design/logo/)
"""
import math
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
BLUE = "#0C66E4"
NAVY = "#172B4D"
WHITE = "#FFFFFF"
FONT_DIR = HERE.parent.parent / "web/node_modules/@fontsource/ibm-plex-sans/files"

# Measured from the concept Aman picked (concept 6), then squared up.
# Bowl: a ribbon loop in perspective. Its faces show wide at the top and bottom,
# and it is seen edge-on at the left, where it is thin.
OUT = dict(cx=23.8, cy=21.7, rx=18.8, ry=16.7)
INN = dict(cx=22.2, cy=20.8, rx=14.6, ry=8.4)
# Stem: the straight run of tape, in front of the loop.
STEM = dict(x=34.2, y=13.6, w=8.6, h=28.2)
GAP = 1.4  # clear space where the stem passes in front of the loop


def ellipse(e, fill):
    return f'<ellipse cx="{e["cx"]}" cy="{e["cy"]}" rx="{e["rx"]}" ry="{e["ry"]}" fill="{fill}"/>'


def rect(x, y, w, h, fill):
    return f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" fill="{fill}"/>'


def _tick(e, a, length, width, outward):
    """A tick cut from the edge of ellipse e at angle a, along the normal (in or out)."""
    t = math.radians(a)
    px, py = e["cx"] + e["rx"] * math.cos(t), e["cy"] + e["ry"] * math.sin(t)
    nx, ny = math.cos(t) / e["rx"], math.sin(t) / e["ry"]
    ang = math.degrees(math.atan2(ny, nx)) + (0 if outward else 180)
    return (f'<rect x="{px - 0.6:.2f}" y="{py - width / 2:.2f}" width="{length + 0.6:.2f}" height="{width:.2f}" '
            f'rx="{width / 2:.2f}" transform="rotate({ang:.2f} {px:.2f} {py:.2f})" fill="black"/>')


def bowl_ticks(top, bottom, length, width):
    """Top face: ticks cut in from the outer edge. Bottom face (its inside shows): ticks cut out from the hole."""
    return [_tick(OUT, a, length, width, False) for a in top] + [_tick(INN, a, length, width, True) for a in bottom]


def stem_ticks(ys, longs, short, width):
    """Ticks cut in from the right edge of the stem, long and short like a real tape."""
    right = STEM["x"] + STEM["w"]
    out = []
    for i, y in enumerate(ys):
        ln = longs if i % 2 == 0 else short
        out.append(f'<rect x="{right - ln:.2f}" y="{y - width / 2:.2f}" width="{ln + 1:.2f}" height="{width:.2f}" '
                   f'rx="{width / 2:.2f}" fill="black"/>')
    return out


def mark(color, uid, simple=False):
    """The tape "a" as a <g>, cut-outs done with a mask so it sits on any background."""
    s = STEM
    if simple:  # favicon: fewer, chunkier ticks that survive 16px
        bt = bowl_ticks([-125, -85], [95], 3.4, 2.6)
        st = stem_ticks([24, 32], 3.6, 3.6, 2.6)
    else:
        bt = bowl_ticks([-146, -127, -108, -89, -70], [62, 80, 98, 116, 134, 152], 2.8, 1.3)
        st = stem_ticks([19.5, 24, 28.5, 33, 37.5], 3.4, 2.2, 1.3)
    # The twist: a thin diagonal cut across the bowl's lower left, where the tape folds over itself.
    twist = _tick(OUT, 162, 7, 1.6, False)
    bowl_mask = "".join([
        rect(-2, -2, 52, 52, "white"),
        ellipse(INN, "black"),
        rect(s["x"] - GAP, s["y"] - GAP, s["w"] + GAP + 8, s["h"] + 2 * GAP + 8, "black"),
        twist,
        *bt,
    ])
    stem_mask = "".join([rect(-2, -2, 52, 52, "white"), *st])
    return (
        f'<defs><mask id="b{uid}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="52" height="52">{bowl_mask}</mask>'
        f'<mask id="s{uid}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="52" height="52">{stem_mask}</mask></defs>'
        f'<g fill="{color}"><g mask="url(#b{uid})">{ellipse(OUT, color)}</g>'
        f'<g mask="url(#s{uid})">{rect(s["x"], s["y"], s["w"], s["h"], color)}</g></g>'
    )


def text_path(text, font_file, size, x, baseline, tracking=0.0):
    """Outline text with fontTools so the SVG needs no font installed."""
    font = TTFont(font_file)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    upm = font["head"].unitsPerEm
    scale = size / upm
    hmtx = font["hmtx"]
    parts, cursor = [], x
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, cursor, baseline)))
        parts.append(pen.getCommands())
        cursor += hmtx[name][0] * scale + tracking * size
    return " ".join(parts), cursor - tracking * size


def svg(w, h, body, title="ArchCRM", inset=0.0):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w - inset:.2f} {h - inset:.2f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


def font(weight):
    woff = FONT_DIR / f"ibm-plex-sans-latin-{weight}-normal.woff"
    return str(woff)


def wordmark(strong, light, x, base, size):
    a, end = text_path("Arch", font(700), size, x, base, -0.01)
    b, end2 = text_path("CRM", font(400), size, end, base, -0.01)
    return f'<path d="{a}" fill="{strong}"/><path d="{b}" fill="{light}"/>', end2


def write(name, content):
    (HERE / name).write_text(content)
    print("wrote", name)


if __name__ == "__main__":
    # Mark only
    write("archcrm-mark.svg", svg(48, 48, mark(BLUE, "m")))
    write("archcrm-mark-white.svg", svg(48, 48, mark(WHITE, "w")))
    write("archcrm-mark-navy.svg", svg(48, 48, mark(NAVY, "n")))
    # App icon and favicon: white tape on a blue rounded square.
    tile = lambda simple, uid, r=10.5: (f'<rect width="48" height="48" rx="{r}" fill="{BLUE}"/>'
                                         f'<g transform="translate(6.3 6.7) scale(0.74)">{mark(WHITE, uid, simple)}</g>')
    write("archcrm-app-icon.svg", svg(48, 48, tile(False, "ai")))
    write("archcrm-favicon.svg", svg(48, 48, tile(True, "fv")))
    # Maskable PWA icon: content inside the central 80% safe zone, full-bleed blue.
    write("archcrm-icon-maskable.svg", svg(48, 48, f'<rect width="48" height="48" fill="{BLUE}"/>'
                                              f'<g transform="translate(10.6 10.9) scale(0.56)">{mark(WHITE, "mk")}</g>'))
    # Lockups: mark + wordmark. Wordmark cap height lines up with the stem.
    size = 32
    for name, mc, strong, light, uid in [
        ("archcrm-logo.svg", BLUE, NAVY, BLUE, "l"),
        ("archcrm-logo-dark.svg", BLUE, WHITE, "#579DFF", "d"),
        ("archcrm-logo-white.svg", WHITE, WHITE, WHITE, "x"),
    ]:
        words, end = wordmark(strong, light, 50, 41.8, size)
        body = svg(end + 0.5, 42.3, f'<g>{mark(mc, uid)}</g>{words}', inset=4.5)
        # Trim the empty margin above and left of the mark so CSS can size the lockup by height.
        body = body.replace(f'viewBox="0 0 ', f'viewBox="4.5 4.5 ', 1)
        write(name, body)


def write_react(path):
    """Write the mark as a React component for the app (web and admin), coloured by CSS currentColor."""
    import re
    body = mark("currentColor", "@@")
    body = re.sub(r'id="([bs])@@"', r'id={`\1${id}`}', body)
    body = re.sub(r'mask="url\(#([bs])@@\)"', r'mask={`url(#\1${id})`}', body)
    body = body.replace("><", ">\n      <")
    code = f'''// Generated by design/logo/build.py: edit the geometry there, then run it again.
import {{ useId }} from 'react';

/** The ArchCRM mark: a measuring tape curling into a lowercase "a". Colour comes from CSS `color`. */
export function LogoMarkSvg({{ className }}: {{ className?: string }}) {{
  const id = useId().replace(/:/g, '');
  return (
    <svg className={{className}} viewBox="4.5 4.5 38.8 37.8" aria-hidden="true" focusable="false">
      {body}
    </svg>
  );
}}
'''
    Path(path).write_text(code)
    print("wrote", path)


if __name__ == "__main__":
    root = HERE.parent.parent
    write_react(root / "web/src/components/LogoMarkSvg.tsx")
    write_react(root / "admin/src/LogoMarkSvg.tsx")
