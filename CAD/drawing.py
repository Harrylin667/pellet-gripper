"""CAD-derived orthographic and axonometric views for the review sheet."""
import math
import cadquery as cq
from OCP.BRepLib import BRepLib
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt
from OCP.HLRAlgo import HLRAlgo_Projector
from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, landscape
from reportlab.pdfgen.canvas import Canvas

INK, DIM, MUTED, RULE = '#182C3D', '#036D8E', '#506678', '#CDDBE2'
ORANGE = '#A74111'


def projection(parts, normal, horizontal):
    """Return 2D CAD edges after removing occluded lines."""
    alg = HLRBRep_Algo()
    for part in parts:
        alg.Add(part.wrapped)
    alg.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(), gp_Dir(*normal), gp_Dir(*horizontal))))
    alg.Update()
    alg.Hide()
    result = HLRBRep_HLRToShape(alg)
    paths = []
    for obj in (result.VCompound(), result.OutLineVCompound(), result.Rg1LineVCompound()):
        if obj.IsNull():
            continue
        BRepLib.BuildCurves3d_s(obj, 1e-7)
        for edge in cq.Shape(obj).Edges():
            points = edge.positions([0, 1] if edge.geomType() == 'LINE' else [i / 64 for i in range(65)])
            paths.append([(p.x, p.y) for p in points])
    return paths


def drawing(path, variants, pair):
    p = variants['V1']
    width, height = landscape(A3)
    c = Canvas(str(path), pagesize=(width, height), invariant=True)
    c.setTitle("06   /   Scoop pair     -     dimensional study")
    c.setAuthor("Pellet gripper  /  ISE2117")
    c.setLineCap(1)
    c.setLineJoin(1)

    def line(x1, y1, x2, y2, color=RULE, weight=.8):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(weight)
        c.line(x1, y1, x2, y2)

    def text(x, y, body, size=11, color=INK, bold=False, align='left'):
        c.setFillColor(HexColor(color))
        c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
        {'left': c.drawString, 'center': c.drawCentredString, 'right': c.drawRightString}[align](x, y, body)

    def view(paths, scale, x0, y0, weight=1.2):
        c.setStrokeColor(HexColor(INK))
        c.setLineWidth(weight)
        for points in paths:
            pen = c.beginPath()
            pen.moveTo(x0 + scale * points[0][0], y0 + scale * points[0][1])
            for x, y in points[1:]:
                pen.lineTo(x0 + scale * x, y0 + scale * y)
            c.drawPath(pen)

    def dimension(a, b, offset, label):
        x1, y1 = a
        x2, y2 = b
        c.saveState()
        c.translate(x1, y1)
        c.rotate(math.degrees(math.atan2(y2 - y1, x2 - x1)))
        length = math.hypot(x2 - x1, y2 - y1)
        sign = 1 if offset > 0 else -1
        for x in (0, length):
            line(x, sign * 3, x, offset + sign * 4, DIM, .55)
            line(x - 2.4, offset - 3.5, x + 2.4, offset + 3.5, DIM, 1)
        line(-3, offset, length + 3, offset, DIM)
        text(length / 2, offset + 5, label, 11, DIM, True, 'center')
        c.restoreState()

    def section(x, y, number, name, subtitle):
        text(x, y, number, 12, DIM, True)
        text(x + 27, y, name, 14, INK, True)
        text(x + 27, y - 18, subtitle, 10.5, MUTED)

    text(40, 796, '06     /     Opposed scoop pair', 24, INK, True)
    text(40, 774, 'PELLET GRIPPER     /     ISE2117                                     DIMENSIONAL STUDY     +     INTERFACE REVIEW', 10, DIM, True)
    text(1148, 799, 'PHOTO-BASED RECONSTRUCTION', 13, ORANGE, True, 'right')
    text(1148, 777, 'All dimensions assumed.   Do not manufacture from this sheet.', 11, ORANGE, False, 'right')
    line(40, 755, 1148, 755, INK, 1.4)
    line(604, 740, 604, 86)
    line(40, 395, 579, 395)
    line(629, 395, 1148, 395)
    section(40, 727, 'A', 'Closed pair', 'View from +Z     /     +Y up, +X right     /     baseline V1')
    section(629, 727, 'B', 'Assembly study', 'Axonometric projection     /     fasteners and drive omitted')
    section(40, 368, 'C', 'Right scoop', 'View from +Y     /     +X up, +Z right     /     left scoop mirrors through X = 0')
    section(629, 368, 'D', 'Concept comparison', 'Each proposed variant changes one input from V1. Volumes include the pad and bores.')

    # Front elevation. All positions come from the parameter set.
    k, x0, y0 = 9.2, 310, 490
    X = lambda x: x0 + k * x
    Y = lambda y: y0 + k * y
    c.setDash([8, 3, 2, 3])
    line(x0, 476, x0, 680, MUTED, .65)
    c.setDash()
    view(projection(pair, (0, 0, 1), (1, 0, 0)), k, x0, y0)
    dimension((X(-p.inner), y0), (X(p.inner), y0), -34, f'{p.gap:g}')
    dimension((X(p.inner), y0), (X(p.outer), y0), -61, f'{p.width:g}')
    dimension((X(-p.outer), y0), (X(-p.outer), Y(p.top)), 48, f'{p.top:g}')
    edge = X(p.pad_x + p.pad_w / 2)
    line(X(p.outer) + 3, y0, edge, y0, DIM, .55)
    dimension((edge, y0), (edge, Y(p.top + p.pad_h)), -52, f'{p.top + p.pad_h:g}')
    dimension((X(p.inner + p.lip), Y(p.floor)), (X(p.inner + p.lip), Y(p.floor + p.guard)), 34, f'{p.guard:g}')
    line(X(-p.inner - p.lip / 2), Y(p.floor), 223, 550, DIM)
    line(223, 550, 187, 550, DIM)
    text(187, 557, f'{p.floor:g} floor', 10.5, DIM, True)
    text(112, 435, 'Residual gap at full closure', 10, DIM)
    line(244, 438, 281, 452, DIM)

    # Fit a hidden-line removed pair within the upper right panel.
    iso = projection(pair, (-.8, 1.1, 1.15), (1.15, 0, .8))
    xx, yy = zip(*(q for item in iso for q in item))
    scale = min(468 / (max(xx)-min(xx)), 272 / (max(yy)-min(yy)))
    view(iso, scale, 890 - scale * (max(xx) + min(xx)) / 2,
         550 - scale * (max(yy) + min(yy)) / 2, 1.05)

    s = 7.55
    Z = lambda z: 95 + s * (z - p.start_z)
    A = lambda x: 146 + s * (x - p.inner)
    view(projection([pair[1]], (0, 1, 0), (0, 0, 1)), s, Z(0), A(0))
    H = A(p.pad_x)
    c.setDash([8, 2, 1, 2])
    line(Z(p.pad_z - p.pad_l / 2) - 8, H, Z(p.pad_z + p.pad_l / 2) + 8, H, DIM, .55)
    for z in p.holes_z:
        line(Z(z), H - 16, Z(z), H + 16, DIM, .55)
    c.setDash()
    dimension((Z(p.start_z), 146), (Z(p.start_z + p.length), 146), -32, f'{p.length:g}')
    dimension((Z(p.start_z), A(p.inner)), (Z(p.start_z), A(p.inner + p.lip)), 32, f'{p.lip:g}')
    dimension((Z(p.start_z), A(p.outer)), (Z(p.holes_z[0]), A(p.outer)), 43, f'{p.holes_z[0] - p.start_z:g}')
    dimension((Z(p.holes_z[0]), A(p.outer)), (Z(p.holes_z[1]), A(p.outer)), 43, f'{p.holes_z[1] - p.holes_z[0]:g}')
    line(Z(p.holes_z[1]) + 6, H - 6, 342, 214, DIM)
    line(342, 214, 455, 214, DIM)
    text(343, 221, f'2x Ø{p.bore:g}  x  {p.pad_h:g} deep', 10.5, DIM, True)
    text(343, 196, f'Pad   {p.pad_l:g} x {p.pad_w:g} x {p.pad_h:g}', 10.5, MUTED)
    text(343, 179, f'Wall and ends   {p.wall:g}', 10.5, MUTED)

    cols = [632, 821, 890, 954, 1028, 1145]
    for i, heading in enumerate(('VERSION', 'WIDTH', 'LENGTH', 'GUARD', 'GAP', 'mm³  /  PART')):
        text(cols[i], 320, heading, 10, DIM, True, 'right' if i else 'left')
    for j, (key, design) in enumerate(variants.items()):
        y = 294 - j * 26
        line(630, y + 17, 1148, y + 17)
        text(cols[0], y, key + ('    Reference' if key == 'V1' else '    Proposed'), 11, INK, True)
        for i, field in enumerate(('width', 'length', 'guard', 'gap'), 1):
            v = getattr(design, field)
            diff = v != getattr(p, field)
            text(cols[i], y, f'{v:g}', 11, DIM if diff else INK, diff, 'right')
        text(cols[-1], y, f'{design.volume():,.1f}', 11, INK, False, 'right')
    line(630, 206, 1148, 206)
    text(632, 180, 'DESIGN INTENT', 10, DIM, True)
    text(632, 161, f'The {p.gap:g} mm slot is narrower than an assumed Ø{p.pellet:g} mm sphere. End guards limit side spill.', 11)
    text(632, 145, 'Check real pellet size, loaded gap and edge contact before assessing jam risk.', 11)
    text(632, 117, 'MOUNTING INTERFACE', 10, DIM, True)
    text(632, 98, 'Pad recesses stop at the wall crown. Fastener seating, fit and retention remain unresolved.', 11)
    line(40, 74, 1148, 74, INK, 1.4)
    text(40, 46, 'PG   /   06    +    SCOOPS', 13, INK, True)
    text(315, 46, 'mm   /   NTS   /   HIDDEN EDGES OMITTED', 10, MUTED, True)
    text(690, 46, 'MATERIAL AND TOLERANCES UNKNOWN', 10, MUTED, True)
    text(1148, 46, 'REV  A     /     1 OF 1', 11, INK, True, 'right')
    c.showPage()
    c.save()
