"""One-page review sheet for the Mini V, generated from checked STEP solids."""
import math

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, landscape
from reportlab.pdfgen.canvas import Canvas

from drawing import projection
from sheets import INK, BLUE, MID, LINE, FILL, AMBER


def draw(path, p, parts, report):
    page = Canvas(str(path), pagesize=landscape(A3), invariant=True)
    page.setTitle("Modular V2.1 | Mini V fingers")
    page.setAuthor("Pellet Gripper")
    page.setLineJoin(1)
    page.setLineCap(1)

    def text(x, y, body, size=11, color=INK, bold=False, align="left"):
        page.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        page.setFillColor(HexColor(color))
        {"left": page.drawString, "center": page.drawCentredString,
         "right": page.drawRightString}[align](x, y, body)

    def line(x, y, u, v, color=LINE, weight=.8):
        page.setStrokeColor(HexColor(color))
        page.setLineWidth(weight)
        page.line(x, y, u, v)

    def render(front, side, scale, cx, cy):
        edges = projection(parts, front, side)
        xs, ys = zip(*(q for edge in edges for q in edge))
        x0 = cx - scale * (min(xs) + max(xs)) / 2
        y0 = cy - scale * (min(ys) + max(ys)) / 2
        page.setStrokeColor(HexColor(INK))
        page.setLineWidth(1.35)
        wire = page.beginPath()
        for edge in edges:
            for i, (x, y) in enumerate(edge):
                (wire.moveTo if not i else wire.lineTo)(x0 + x * scale, y0 + y * scale)
        page.drawPath(wire)
        return x0, y0

    def dimension(a, b, offset, title):
        x, y = a
        u, v = b
        page.saveState()
        page.translate(x, y)
        page.rotate(math.degrees(math.atan2(v - y, u - x)))
        span = math.hypot(v - y, u - x)
        sign = math.copysign(1, offset)
        for q in (0, span):
            line(q, 3 * sign, q, offset + 4 * sign, BLUE, .55)
            line(q - 2.4, offset - 3, q + 2.4, offset + 3, BLUE)
        line(-3, offset, span + 3, offset, BLUE)
        text(span / 2, offset + 5, title, 10.5, BLUE, True, "center")
        page.restoreState()

    def panel(x, y, key, title, subtitle):
        text(x, y, key, 12, BLUE, True)
        text(x + 30, y, title, 15, INK, True)
        text(x + 30, y - 18, subtitle, 10.7, MID)

    text(42, 796, "V2.1   /   Mini V fingers", 25, INK, True)
    text(42, 774, "MODULAR END EFFECTOR      /      16 MM WORKPIECES      /      INTERFACE REVIEW", 10, BLUE, True)
    text(1148, 799, "UNBUILT CONCEPT", 14, AMBER, True, "right")
    text(1148, 777, "Verify dimensions and fit on the actual rig before fabrication.", 11, AMBER, False, "right")
    line(42, 755, 1148, 755, INK, 1.4)
    line(602, 739, 602, 87)
    line(42, 395, 577, 395)
    line(627, 395, 1148, 395)
    panel(42, 727, "A", "Closed pair", "View from +Y. Right is +X. Down is +Z. Left finger mirrors through X = 0.")
    panel(627, 727, "B", "Paired modules", "Axonometric projection of the STEP assembly. Drive, arms and fasteners omitted.")
    panel(42, 368, "C", "Mount section",
          f"Right finger cut through the hole axes at X = {p.mount_x:g}. Right is +Z. Up is +Y.")
    panel(627, 368, "D", "Closed reference geometry", "Y = 0 at the table. Each finger rotates around Y at |X| = 10, Z = 0.")

    # Closed top view. Highlight the four contacting faces.
    scale = 5.7
    x0, y0 = render((0, 1, 0), (1, 0, 0), scale, 309, 555)
    x = lambda v: x0 + scale * v
    z = lambda v: y0 - scale * v
    first, second = p.holes_z
    for sign in (-1, 1):
        for end in (p.rear, p.reach):
            line(x(sign * p.tip), z(end), x(sign * p.inner), z(p.center), BLUE, 2.1)
    page.setDash(5, 3)
    line(x(0), z(p.reach) + 5, x(0), z(p.root_start) + 8, BLUE, .65)
    for sign in (-1, 1):
        mx = x(sign * p.mount_x)
        line(mx, z(p.root_start) + 6, mx, z(p.rear) - 8, BLUE, .65)
        for hole in p.holes_z:
            line(mx - 12, z(hole), mx + 12, z(hole), BLUE, .65)
    page.setDash()
    dimension((x(-p.mount_x), z(first)), (x(p.mount_x), z(first)), 43,
              f"{2 * p.mount_x:.1f} axis pitch")
    dimension((x(-p.tip), z(p.reach)), (x(p.tip), z(p.reach)), -30, "")
    dimension((x(-p.root_outer), z(p.reach)), (x(-p.root_outer), z(p.root_start)), 45,
              f"{p.reach-p.root_start:g}")
    dimension((x(p.outside), z(p.reach)), (x(p.outside), z(p.rear)), -45, f"{p.reach-p.rear:g}")
    line(x(-p.tip), z(p.reach)-30, 233, z(p.reach)-30, BLUE)
    text(226, z(p.reach)-33, f"Minimum gap   {2*p.tip:.3f}", 10.5, BLUE, True, "right")
    line(x(p.root_outer) + 3, z(second), 480, 643, BLUE)
    line(480, 643, 553, 643, BLUE)
    text(484, 650, f"{p.root_outer - p.root_inner:.1f} stem", 10.5, MID, True)

    render((1.1, 1.3, 1.55), (1.55, 0, -1.1), 5.62, 888, 556)

    # Longitudinal cut through each stepped hole, with hatched solid regions.
    k = 7.7
    X = lambda v: 142 + k * (v - p.root_start)
    Y = lambda v: 132 + k * (v - p.floor)
    profile = [(p.root_start, p.root_top), (p.root_end, p.root_top), (p.root_end, p.crown),
               (p.reach, p.crown), (p.reach, p.floor), (p.root_start, p.floor)]
    shape = page.beginPath()
    for i, (u, v) in enumerate(profile):
        (shape.moveTo if i == 0 else shape.lineTo)(X(u), Y(v))
    shape.close()
    page.setStrokeColor(HexColor(INK))
    page.setFillColor(HexColor(FILL))
    page.setLineWidth(1.25)
    page.drawPath(shape, fill=1)
    page.saveState()
    page.clipPath(shape, stroke=0)
    for t in range(-150, 330, 10):
        line(142 + t, 132, 142 + t + 170, 302, "#9CC6D1", .48)
    page.restoreState()
    low, high, shelf = Y(p.floor), Y(p.root_top), Y(p.floor + p.recess_depth)
    for hole in p.holes_z:
        page.setFillColor(HexColor("#FFFFFF"))
        page.rect(X(hole - p.bore/2), low - 1, k * p.bore, high - low + 2, fill=1, stroke=0)
        page.rect(X(hole - p.recess/2), low - 1, k * p.recess, shelf - low + 1, fill=1, stroke=0)
        for s in (-1, 1):
            top = X(hole + s * p.bore / 2)
            base = X(hole + s * p.recess / 2)
            line(top, high, top, shelf, INK, 1.1)
            line(top, shelf, base, shelf, INK, 1.1)
            line(base, shelf, base, low, INK, 1.1)
        page.setDash(5, 3)
        line(X(hole), low - 7, X(hole), high + 7, BLUE, .55)
        page.setDash()
    dimension((X(p.root_start), high), (X(first), high), 34, f"{first-p.root_start:g}")
    dimension((X(first), high), (X(second), high), 34, f"{second-first:g}")
    dimension((X(p.root_start), low), (X(p.root_start), high), 35, f"{p.root_top-p.floor:g}")
    dimension((X(p.reach), low), (X(p.reach), Y(p.crown)), -35, f"{p.crown-p.floor:g}")
    end = X(second + p.recess/2)
    line(end, low + 7.7, end + 24, 109, BLUE)
    line(end + 24, 109, end + 47, 109, BLUE)
    text(end + 52, 106, f"2x Ø{p.bore:g} THRU    /    Ø{p.recess:g} x {p.recess_depth:g} deep from below", 10, BLUE, True)

    a = report["first_touch_16_mm_deg"]
    lines = [
        ("Head", f"Outer |X| = {p.outside:g}    /    Z = {p.rear:g} to {p.reach:g}    /    Y = {p.floor:g} to {p.crown:g}"),
        ("V profile", f"Valley |X| = {p.inner:g} at Z = {p.center:g}    /    {p.flank:g}° to Z    /    {180 - 2*p.flank:g}° included"),
        ("Stem", f"|X| = {p.root_inner:g} to {p.root_outer:g}    /    Z = {p.root_start:g} to {p.root_end:g}    /    Y = {p.floor:g} to {p.root_top:g}"),
        ("Hole centres", f"|X| = {p.mount_x:g}    /    Z = {first:g} and {second:g}    /    parallel to Y"),
        ("Tangent diameter", f"Ø{p.clear_circle:.3f} centred at X = 0, Z = {p.center:g}"),
        ("First touch per jaw", f"16 mm block   {a['box']:.3f}°    /    Ø16 pin   {a['cylinder']:.3f}°    /    16 AF hex   {a['hex']:.3f}°"),
    ]
    for index, (title, desc) in enumerate(lines):
        y = 319 - index * 26
        text(628, y, title, 11, INK, True)
        text(770, y, desc, 11, MID)
        line(628, y - 8, 1148, y - 8)
    text(628, 155, "Fixed, centred targets. First touch describes geometry only. Check retention in motion.", 10.5, MID)
    text(628, 128, f"Each counterbore leaves {p.side_wall:.2f} mm at the sides. Confirm print strength.", 11.4, AMBER, True)
    text(628, 107, "Check stem clearance on both arms, M2 screw length and clamp load before assembly.", 10.4, MID)
    line(42, 75, 1148, 75, INK, 1.3)
    text(42, 47, "PELLET GRIPPER     /     MODULAR V2.1", 12, INK, True)
    text(432, 47, "MM     /     NOT TO SCALE     /     NOMINAL GEOMETRY", 10.3, BLUE, True)
    text(1148, 47, "VER. A     /     MINI V     /     01 OF 01", 11, INK, True, "right")
    page.showPage()
    page.save()
