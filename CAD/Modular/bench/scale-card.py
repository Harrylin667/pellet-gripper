"""Produce the A4 scale card. Run with Python 3 and ReportLab.

If fontTools and Noto Sans CJK SC are available, draw Chinese labels as
vector artwork for printing without a CJK font pack. Otherwise use a
standard Chinese CID font. No raster assets or network calls required.
"""
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfgen.canvas import Canvas

HERE = Path(__file__).resolve().parent
INK, GREY, BLUE, GUIDE = '#14171c', '#495361', '#05569f', '#d9dde2'


def chinese_labels(canvas):
    # Noto Sans CJK SC, SIL Open Font License 1.1. Only outlines of
    # the printed labels are included in this document.
    try:
        from fontTools.pens.reportLabPen import ReportLabPen
        from fontTools.ttLib import TTFont

        font = TTFont('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
                      fontNumber=2)
    except (ImportError, OSError):
        pdfmetrics.registerFont(UnicodeCIDFont('STSong-Light'))

        def cid(text, size):
            canvas.setFont('STSong-Light', size)
            canvas.drawString(0, 0, text)

        return cid

    class CanvasPen(ReportLabPen):
        def _closePath(self):
            self.path.close()

    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()

    def outlines(text, size):
        factor = size / font['head'].unitsPerEm
        canvas.scale(factor, factor)
        for ch in text:
            glyph = glyphs[cmap[ord(ch)]]
            path = canvas.beginPath()
            glyph.draw(CanvasPen(glyphs, path))
            canvas.drawPath(path, stroke=0, fill=1)
            canvas.translate(glyph.width, 0)

    return outlines


def build():
    c = Canvas(str(HERE / 'scale-card.pdf'), pagesize=A4,
               invariant=1, pageCompression=1)
    c.setTitle('Grip Lab | Camera scale card')
    c.setAuthor('Grip Lab')
    draw_cn = chinese_labels(c)

    def xy(x, y):
        return x * mm, A4[1] - y * mm

    def label(x, y, text, size=10, color=INK, *, bold=False, right=False):
        c.saveState()
        c.setFillColor(HexColor(color))
        c.translate(*xy(x, y))
        if not text.isascii():
            draw_cn(text, size)
        else:
            c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
            (c.drawRightString if right else c.drawString)(0, 0, text)
        c.restoreState()

    def line(x, y, u, v, weight=.25, color=INK):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(weight * mm)
        c.line(*xy(x, y), *xy(u, v))

    def cut(x, y, w, h):
        c.saveState()
        c.setStrokeColor(HexColor(GUIDE))
        c.setDash(1.6 * mm, 1.1 * mm)
        c.setLineWidth(.18 * mm)
        c.rect(*xy(x, y + h), w * mm, h * mm, fill=0, stroke=1)
        c.restoreState()

    def disc(x, y, diameter, color=INK):
        c.setFillColor(HexColor(color))
        c.circle(*xy(x, y), diameter * mm / 2, stroke=0, fill=1)

    # Millimetres from upper left. No content inside the two cutouts
    # except their respective reference circles.
    for x, sign in [(16, 1), (23, -1)]:
        line(x, 14, x, 20, .8)
        for y in (14, 20):
            line(x, y, x + sign * 1.8, y, .8)
    disc(19.5, 17, 3.4, BLUE)
    label(26, 19, 'Grip Lab', 15, bold=True)
    label(194, 18.5, 'V3.2     /     A4     /     1 : 1', 10, GREY, bold=True, right=True)
    label(16, 34, 'Camera scale card', 27, bold=True)
    label(153, 33, '相机标定卡', 18, GREY)
    line(16, 40, 194, 40, .3, GUIDE)

    label(16, 50, '01   Print check', 13, BLUE, bold=True)
    label(55, 50, '打印检查', 10, GREY)
    label(116, 50, '100 mm', 11, bold=True, right=True)
    line(16, 59, 116, 59, .32)
    for x in range(16, 117, 10):
        h = 3 if x in (16, 116) else 1.4
        line(x, 59 - h, x, 59 + h, .32)
    label(125, 50, 'Print at actual size (100%).', 10.5, bold=True)
    label(125, 55.5, 'Verify 100 mm between the end ticks.', 10, GREY)
    label(125, 61, '按原尺寸打印，用尺复核两端间距。', 10, GREY)
    line(16, 69, 194, 69, .3, GUIDE)

    label(16, 79, '02   Reference object', 13, BLUE, bold=True)
    label(67, 79, '参照物', 10, GREY)
    label(194, 79, 'Cut along the dashed lines.', 10, GREY, right=True)
    for x, d in [(58, 20), (152, 40)]:
        label(x - 42, 89, f'{d} mm', 14, bold=True)
        label(x - 21, 89, '直径', 10, GREY)
        label(x + 42, 89, 'DIAMETER', 9, GREY, bold=True, right=True)
        cut(x - 42, 94, 84, 64)
        disc(x, 126, d)

    label(16, 171, '03   Two-point scale', 13, BLUE, bold=True)
    label(66, 171, '双点标尺', 10, GREY)
    label(194, 171, '80 mm   /   CENTRE TO CENTRE', 10, bold=True, right=True)
    cut(16, 177, 178, 36)
    line(65, 195, 145, 195, .24, GREY)
    for x in (65, 145):
        disc(x, 195, 7)
        disc(x, 195, 5, '#ffffff')
        disc(x, 195, 2)
    label(16, 224, 'Using the card', 13, bold=True)
    label(54, 224, '操作说明', 10, GREY)
    steps = [
        ('Cut out one card. Check its printed diameter or centre spacing with a ruler.',
         '沿虚线剪下一张卡片，用尺复核圆的直径或两个圆心的间距。'),
        ('Keep the card level with the top of the part. Use a plain background and aim straight down.',
         '将卡片垫至工件顶面高度，背景保持纯色，镜头垂直俯拍。'),
        ('In Scan parts, choose the reference circle or mark both dot centres. Enter the measured length.',
         '在“识别工件”中选择参照圆，或点选标尺的两个圆心，输入实测长度。'),
    ]
    for i, (en, cn) in enumerate(steps):
        y = 233 + i * 16
        label(16, y, f'{i + 1:02}', 10, BLUE, bold=True)
        label(26, y, en, 10)
        label(26, y + 5.6, cn, 9.8, GREY)
    line(16, 278, 194, 278, .3, GUIDE)
    label(16, 285, 'GRIP LAB    /    VISION', 8.5, GREY, bold=True)
    label(194, 285, 'Scale reference only. Verify measured parts independently.', 8.5, GREY, right=True)
    c.showPage()
    c.save()


if __name__ == '__main__':
    build()
