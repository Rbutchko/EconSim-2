#!/usr/bin/env python3
# Draws the author's digits for ten and eleven (2026-12-26) as a tiny font and a picture, next to this file.
# Only needed again if the shapes change:
#
#   python3 -m pip install fonttools shapely brotli
#   python3 notes/base-twelve/draw.py
#
# Ten is a 9 turned the other way, with a round top, a stem leaning the other way too, and a flat line across its foot. Eleven is ten
# turned upside down: a d leaning opposite a 6, with a flat line over it that touches the stem.
# They stand at the places Unicode has for the ten and eleven of counting in twelves, so without this font a page shows those instead.
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

# the drawing, in units where a digit is about 56 high, y down: (circle: x, y, radius), then lines from point to point
TEN = ((17, 18, 14.5), [((3.1, 22), (12.5, 56)), ((1, 56), (25, 56))])
ELEVEN = ((15, 43, 14.5), [((28.9, 39), (19.5, 5)), ((7, 5), (31, 5))])
TOP, FOOT, MIDDLE = 5, 56, 16    # the flat lines' heights, and the middle from side to side
EM, HEIGHT, WIDE = 1000, 715, 610 # of the font: a digit's height in most fonts, and a little more than its width, so the flat lines stand clear
WEIGHTS = {'normal': 7, 'bold': 10.5} # how thick the lines are drawn

def outline(shape, thick):
    (x, y, r), lines = shape
    parts = [Point(x, y).buffer(r + thick / 2, 24).difference(Point(x, y).buffer(r - thick / 2, 24))]
    parts += [LineString(line).buffer(thick / 2, 12) for line in lines]
    return unary_union(parts).simplify(0.04)

def glyph(shape, thick):
    pen, scale = TTGlyphPen(None), HEIGHT / (FOOT - TOP + thick)
    place = lambda x, y: (round(WIDE / 2 + (x - MIDDLE) * scale), round((FOOT + thick / 2 - y) * scale))
    drawn = orient(outline(shape, thick), 1) # turned over by y up, so its outside goes clockwise, as a font wants
    for ring in [drawn.exterior, *drawn.interiors]:
        points = [place(*point) for point in ring.coords[:-1]]
        pen.moveTo(points[0])
        for point in points[1:]: pen.lineTo(point)
        pen.closePath()
    return pen.glyph()

def font(weight, thick, file):
    build = FontBuilder(EM, isTTF=True)
    names = ['.notdef', 'ten', 'eleven']
    build.setupGlyphOrder(names)
    build.setupCharacterMap({0x218A: 'ten', 0x218B: 'eleven'})
    glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'ten': glyph(TEN, thick), 'eleven': glyph(ELEVEN, thick)}
    build.setupGlyf(glyphs)
    build.setupHorizontalMetrics({name: (WIDE, getattr(glyphs[name], 'xMin', 0)) for name in names})
    build.setupHorizontalHeader(ascent=900, descent=-240)
    build.setupNameTable({'familyName': 'EconSim Twelves', 'styleName': {'normal': 'Regular', 'bold': 'Bold'}[weight]})
    build.setupOS2(sTypoAscender=900, sTypoDescender=-240, usWinAscent=900, usWinDescent=240, usWeightClass={'normal': 400, 'bold': 700}[weight])
    build.setupPost()
    build.font['head'].created = build.font['head'].modified = 3880000000 # so the same shapes always give the same file
    build.font.recalcTimestamp = False
    build.font.flavor = 'woff2'
    build.save(file)

# the two digits side by side, as an SVG path each
def drawing(shape, left, thick=WEIGHTS['normal']):
    drawn = outline(shape, thick)
    return '<path fill-rule="evenodd" d="%s"/>' % ''.join('M' + 'L'.join('%g %g' % (round(x + left, 2), round(y, 2)) for x, y in ring.coords[:-1]) + 'Z' for ring in [drawn.exterior, *drawn.interiors])

here = os.path.dirname(os.path.abspath(__file__))
for weight, thick in WEIGHTS.items(): font(weight, thick, os.path.join(here, 'digits-%s.woff2' % weight))
with open(os.path.join(here, 'digits.svg'), 'w', newline='\n') as file:
    file.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 62" width="368" height="248"><rect width="92" height="62" fill="#fff"/>' + drawing(TEN, 12) + drawing(ELEVEN, 52) + '</svg>\n')
