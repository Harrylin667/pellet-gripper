"""Build the 1:1 A4 alignment sheets and a compact, reproducible workshop ZIP."""
from pathlib import Path
from itertools import product
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from math import sqrt
import csv
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
INK, BLUE, GREEN = '#162337', '#1a56b8', '#087267'
GREY, LIGHT, ORANGE = '#485567', '#b1bcca', '#b2480a'
WIDTHS = (16, 20, 24)
OFFSETS = (0, -2, 2)
SIZES = list(product(WIDTHS, OFFSETS))


def page(c, width, dx, number):
    # Coordinates in mm from the top left. +X right, +Z down the page.
    def pos(x, y):
        return x * mm, A4[1] - y * mm

    def label(x, y, text, size=10, color=INK, bold=False, align='l'):
        c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
        c.setFillColor(HexColor(color))
        fn = {'l': c.drawString, 'r': c.drawRightString, 'c': c.drawCentredString}
        fn[align](*pos(x, y), str(text))

    def pen(color, weight, dash=()):
        c.setLineWidth(weight * mm)
        c.setStrokeColor(HexColor(color))
        c.setDash([v * mm for v in dash])

    def path(points, color=INK, weight=.2, dash=()):
        pen(color, weight, dash)
        trail = c.beginPath()
        trail.moveTo(*pos(*points[0]))
        for xy in points[1:]:
            trail.lineTo(*pos(*xy))
        c.drawPath(trail)

    def circle(x, y, radius, color=INK, weight=.2, dash=()):
        pen(color, weight, dash)
        c.circle(*pos(x, y), radius * mm)

    def cross(x, y, size=2, color=INK):
        path([(x-size, y),(x+size, y)], color)
        path([(x, y-size),(x, y+size)], color)

    def horizontal(y):
        path([(17,y),(193,y)], LIGHT)

    offset = f'{dx:+d}' if dx else '0'
    label(17, 16, 'MODULAR V2.1    /    BENCH SERIES', 9, GREEN, True)
    label(193, 16, f'A4    /    1:1    /    {number:02d} of 09', 9, GREY, True, 'r')
    label(17, 30, 'Transfer alignment', 25, INK, True)
    label(193, 30, f'{width} mm     /     X {offset} mm', 15, BLUE, True, 'r')
    label(17, 39, 'Print at actual size. Verify both scales. Use the four crosses to register each sheet.', 10, GREY)
    label(17, 45, 'Transfer the outlines to the test surface. Remove the sheet to avoid changing friction.', 10, GREY)
    horizontal(52)

    x0, x1, y = 57, 153, 101
    for x in (23,187):
        for z in (62,140):
            cross(x,z,2.5)
    label(105, 64, '96 mm carriage travel', 10, INK, True, 'c')
    path([(x0,72),(x0,67),(x1,67),(x1,72)],GREY)
    for x in (x0,x1):
        path([(x-1.2,68.2),(x+1.2,65.8)], GREY)
    label(x0, 78, 'START', 9, GREY, True, 'c')
    label(x1, 78, 'TARGET', 9, BLUE, True, 'c')
    # A nominal centre is fixed to the carriage, while each outline follows dx.
    for x in (x0,x1):
        path([(x-24,y),(x+24,y)], LIGHT, .13,(2,.8))
        path([(x,y-20),(x,y+20)], LIGHT, .13,(2,.8))
    circle(x1,y,18,BLUE,.28)
    cross(x1,y,3,BLUE)
    cx, r, h = x0+dx, width/2, width/sqrt(3)
    path([(cx-r,y-8),(cx+r,y-8),(cx+r,y+8),(cx-r,y+8),(cx-r,y-8)],INK,.22)
    path([(cx,y-h),(cx+r,y-h/2),(cx+r,y+h/2),(cx,y+h),(cx-r,y+h/2),
          (cx-r,y-h/2),(cx,y-h)],GREEN,.27,(1.7,.7))
    circle(cx, y, r, ORANGE,.26,(.8,.4))
    cross(x0, y, 1.3)
    if dx:
        circle(cx,y,.5,ORANGE,.3)
    path([(89,101),(121,101),(118,99)],BLUE,.26)
    path([(118,103),(121,101)],BLUE,.26)
    label(105,97,'+X',9,BLUE,True,'c')
    label(x0,128,f'Part centre X {offset} mm',10,INK,True,'c')
    label(x1,128,'Centre within R18 mm',10,INK,True,'c')
    label(105,138,'FRONT   /   +Z',8,GREY,True,'c')
    for x,caption,color,dash in [(17,'Block, depth 16',INK,()),(76,'Cylinder, diameter',ORANGE,(.8,.4)),(140,'Hex, across flats',GREEN,(1.7,.7))]:
        path([(x,151),(x+9,151)],color,.35,dash)
        label(x+12,152,caption,9,color,True)
    horizontal(159)
    label(17,171,'Physical observations',15,INK,True)
    label(193,171,'Part height 16 mm    /    Record one attempt per row',9,GREY,False,'r')
    label(17,180,'Date __________________       Test surface ______________________       Operator ________________',10,GREY)
    for x,txt in [(17,'Part'),(47,'Fingers'),(77,'Mass (g)'),(103,'Lift'),(119,'Carry'),(137,'Place'),(157,'Error (mm)')]:
        label(x,193,txt,9,INK,True)
    for k in range(5):
        horizontal(197+10*k)
    for x in (44,74,100,116,134,154):
        path([(x,197),(x,237)],LIGHT,.14)
    label(17,244,'Mark each stage Y or N. Measure final horizontal centre error from the target cross.',9,GREY)
    label(17,250,'Compare with a recorded simulation only after checking dimensions, mass and the contact surfaces.',9,GREY)
    path([(17,266),(117,266)],INK,.3)
    for i in range(11):
        path([(17+i*10,266),(17+i*10,261 if i%5==0 else 263)], INK,.22)
    label(17,273,'Check 100 mm between end ticks',9,INK,True)
    path([(185,257),(185,277)],INK,.3)
    for v in (257,277):
        path([(181,v),(189,v)],INK)
    label(177,268,'Check 20 mm',9,INK,True,'r')
    label(17,286,'PELLET GRIPPER     /     Experimental fixture reference     /     Dimensions in mm',8,GREY)
    c.showPage()


def build():
    pdf = HERE / 'alignment.pdf'
    c = Canvas(str(pdf), pagesize=A4, pageCompression=1, invariant=1)
    c.setTitle('Modular V2.1 | A4 transfer alignment sheets')
    c.setAuthor('Pellet Gripper')
    for n, (w, offset) in enumerate(SIZES, start=1):
        page(c,w,offset,n)
    c.save()
    blank = HERE / 'observations.csv'
    with blank.open('w', newline='') as stream:
        csv.writer(stream, lineterminator='\n').writerow([
            'trial_id','finger','shape','width_mm','initial_x_mm','measured_mass_g',
            'test_surface','lifted','arrived','placed','final_error_mm','notes'])
    # Include the design references and one file per left/right finger, all
    # nine printable workpieces, the setup sheets and an empty data table.
    parts = [ROOT/'specimens'/f'{shape}-{w}.stl' for shape,w in
             product(('box','cylinder','hex'), WIDTHS)]
    parts += [ROOT/'mini'/name for name in ('left.stl','right.stl','mini.pdf','pair.step')]
    parts += [ROOT/'mini'/'verification.json', ROOT/'specimens'/'check.json']
    parts += [ROOT/sub/'README.md' for sub in ('mini','specimens')]
    parts.append(HERE/'README.md')
    parts += [pdf,blank]
    with ZipFile(HERE/'workshop.zip','w') as pack:
        repo = 'https://github.com/Harrylin667/pellet-gripper/tree/feature/modular-v2/'
        for p in parts:
            info = ZipInfo(p.relative_to(ROOT).as_posix())
            payload = p.read_bytes()
            if p.name == 'README.md':
                payload = (payload.decode().replace('](../README.md)', ']('+repo+'CAD/Modular/)')
                           .replace('](../../../Experiments/Modular/)', ']('+repo+'Experiments/Modular/)')
                           .replace('](build.py)', ']('+repo+'CAD/Modular/mini/build.py)').encode())
            pack.writestr(info,payload,compress_type=ZIP_DEFLATED,compresslevel=9)


if __name__ == '__main__':
    build()
