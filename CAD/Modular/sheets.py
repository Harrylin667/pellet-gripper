"""Vector review drawings from OpenCascade hidden-line projections and a mount cut."""
import math
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.colors import HexColor

from drawing import projection  # CAD/drawing.py, shared with the legacy jaw study

INK, BLUE, MID = '#172938', '#066681', '#576B7A'
LINE, FILL, AMBER = '#CDDBE1', '#E6F2F6', '#A53E0F'


def sheets(path, generated, results):
    c = Canvas(str(path), pagesize=landscape(A3), invariant=True)
    c.setTitle("V2 Modular | Finger interfaces and geometry")
    c.setAuthor("Pellet Gripper")
    c.setLineJoin(1)
    c.setLineCap(1)

    def label(x,y,s,size=11,color=INK,bold=False,align="left"):
        c.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
        c.setFillColor(HexColor(color))
        {'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x,y,s)

    def line(x,y,u,v,color=LINE,weight=.8):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(weight)
        c.line(x,y,u,v)

    def render(paths, scale, cx, cy):
        xmin = min(x for path in paths for x,y in path)
        xmax = max(x for path in paths for x,y in path)
        ymin = min(y for path in paths for x,y in path)
        ymax = max(y for path in paths for x,y in path)
        def X(x): return cx+scale*(x-(xmin+xmax)/2)
        def Y(y): return cy+scale*(y-(ymin+ymax)/2)
        c.setStrokeColor(HexColor(INK))
        c.setLineWidth(1.35)
        for path in paths:
            wire=c.beginPath()
            for i,(x,y) in enumerate(path):
                (wire.moveTo if not i else wire.lineTo)(X(x),Y(y))
            c.drawPath(wire)
        return X,Y

    def dim(a,b,offset,title):
        x,y=a
        u,v=b
        c.saveState()
        c.translate(x,y)
        c.rotate(math.degrees(math.atan2(v-y,u-x)))
        span = math.hypot(u-x,v-y)
        side = math.copysign(1,offset)
        for q in [0,span]:
            line(q,side*3,q,offset+side*4,BLUE,.55)
            line(q-2.4,offset-3,q+2.4,offset+3,BLUE)
        line(-3,offset,span+3,offset,BLUE)
        label(span/2,offset+5,title,10.5,BLUE,True,'center')
        c.restoreState()

    def panel(x,y,n,title,sub):
        label(x,y,n,12,BLUE,True)
        label(x+30,y,title,15,INK,True)
        label(x+30,y-19,sub,10.7,MID)

    for number,(p,parts) in enumerate(generated,1):
        data=results[p.name]
        name = 'Flat fingers' if not p.flank else 'V-groove fingers'
        label(42,796,'V2   /   ' + name,25,INK,True)
        label(42,774,'MODULAR END EFFECTOR      /      BOLTED PAIR      /      GEOMETRY REVIEW',10,BLUE,True)
        label(1148,799,'UNBUILT CONCEPT',14,AMBER,True,'right')
        label(1148,777,'Dimensions are assumptions. Verify before fabrication.',11,AMBER,False,'right')
        line(42,755,1148,755,INK,1.4)
        line(602,739,602,87)
        line(42,395,577,395)
        line(627,395,1148,395)
        panel(42,727,'A','Closed pair','View from +Y. Right is +X. Down is +Z. Mirror about X = 0.')
        panel(627,727,'B','Paired modules','Axonometric view. Arms, drive and fasteners omitted.')
        panel(42,368,'C','Right finger section',f'Cut through both bore axes at X = +{p.mount_x:g}. Right is +Z. Up is +Y.')
        panel(627,368,'D','Geometry and assembly','Manual changeover. Both fingers must be replaced together.')

        # Top view: use the CAD projection to transform model coordinates into drawing coordinates.
        k=5.68
        X,Y=render(projection(parts,(0,1,0),(1,0,0)),k,309,555)
        y=lambda z:Y(-z)
        dim((X(-p.mount_x),y(p.holes_z[0])),(X(p.mount_x),y(p.holes_z[0])),43,
            f'{2*p.mount_x:.1f} axis pitch')
        dim((X(-p.tip),y(p.reach)),(X(p.tip),y(p.reach)),-30,f'{2*p.tip:.3f}')
        dim((X(-p.outside),y(p.reach)),(X(-p.outside),y(p.root_start)),45,
            f'{p.reach-p.root_start:g}')
        dim((X(p.outside),y(p.reach)),(X(p.outside),y(p.rear)),-44,f'{p.reach-p.rear:g}')
        c.saveState()
        c.setDash(5,3)
        line(X(0),y(p.reach)+4,X(0),y(p.root_start)+10,BLUE,.6)
        for s in [-1,1]:
            mx=X(s*p.mount_x)
            line(mx,y(p.root_start)+8,mx,y(p.rear)-10,BLUE,.6)
            for z in p.holes_z:
                line(mx-12,y(z),mx+12,y(z),BLUE,.65)
        c.restoreState()
        label(69,470,'Minimum',10,MID,True)
        label(69,455,'clearance',10,MID,True)
        line(103,447,126,417,BLUE)
        line(126,417,X(-p.tip)-5,417,BLUE)
        render(projection(parts,(1.1,1.3,1.55),(1.55,0,-1.1)),5.71,888,552)

        # Physical cut through the right finger. The same stepped holes are cut in both jaws.
        X=lambda z:146+7.7*(z-p.root_start)
        Y=lambda h:132+7.7*(h-p.floor)
        points=[(p.root_start,p.root_top),(p.root_end,p.root_top),(p.root_end,p.crown),
                (p.reach,p.crown),(p.reach,p.floor),(p.root_start,p.floor)]
        shape=c.beginPath()
        shape.moveTo(X(points[0][0]),Y(points[0][1]))
        for z,h in points[1:]:
            shape.lineTo(X(z),Y(h))
        shape.close()
        c.setStrokeColor(HexColor(INK))
        c.setLineWidth(1.25)
        c.setFillColor(HexColor(FILL))
        c.drawPath(shape,fill=1)
        c.saveState()
        c.clipPath(shape,stroke=0)
        for t in range(-150,330,10):
            line(146+t,132,146+t+170,302,'#9CC6D1',.48)
        c.restoreState()
        for z in p.holes_z:
            x0=X(z)
            low=Y(p.floor)
            high=Y(p.root_top)
            shoulder=Y(p.floor+p.recess_depth)
            c.setFillColor(HexColor('#FFFFFF'))
            c.rect(X(z-p.bore/2),low-1,p.bore*7.7,high-low+2,fill=1,stroke=0)
            c.rect(X(z-p.recess/2),low-1,p.recess*7.7,shoulder-low+1,fill=1,stroke=0)
            for s in [-1,1]:
                x=X(z+s*p.bore/2)
                cb=X(z+s*p.recess/2)
                line(x,high,x,shoulder,INK,1.1)
                line(x,shoulder,cb,shoulder,INK,1.1)
                line(cb,shoulder,cb,low,INK,1.1)
            c.saveState()
            c.setDash(5,3)
            line(x0,low-7,x0,high+7,BLUE,.55)
            c.restoreState()

        a,b=p.holes_z
        dim((X(p.root_start),Y(p.root_top)),(X(a),Y(p.root_top)),34,f'{a-p.root_start:g}')
        dim((X(a),Y(p.root_top)),(X(b),Y(p.root_top)),34,f'{b-a:g}')
        dim((X(p.root_start),Y(p.floor)),(X(p.root_start),Y(p.root_top)),35,
            f'{p.root_top-p.floor:g}')
        dim((X(p.reach),Y(p.floor)),(X(p.reach),Y(p.crown)),-35,f'{p.crown-p.floor:g}')
        x=X(b+p.recess/2)
        line(x,Y(p.floor+1),x+24,110,BLUE)
        line(x+24,110,x+48,110,BLUE)
        label(x+53,106,f'2x Ø{p.bore:g} THRU    /    Ø{p.recess:g} x {p.recess_depth:g} deep from below',10,BLUE,True)

        def angle(kind):
            value = data['first_touch_deg'][kind]
            return f'{value:.3f}°' if value is not None else 'clear'

        rows = [
            ('Head profile', f'{p.flank:g}° flanks from Z    /    {180-2*p.flank:g}° included' if p.flank
             else f'Straight face at |X| = {p.inner:g}'),
            (f'At Z = {p.center:g}',f'{2*p.inner:.3f} between opposed faces'),
            ('Mount envelope',f'|X| = {p.root_inner:g} to {p.outside:g}    /    Z = {p.root_start:g} to {p.root_end:g}    /    Y = {p.floor:g} to {p.root_top:g}'),
            ('Through axes',f'|X| = {p.mount_x:g}    /    Z = {a:g} and {b:g}    /    parallel to Y'),
            ('Volume per finger',f'{p.volume():,.2f} mm³    /    CAD solid before infill'),
            ('First touch',f"20 mm block   {angle('box')}    /    Ø20 pin   {angle('cylinder')}"),
        ]
        for i,(key,value) in enumerate(rows):
            row=319-i*26
            label(628,row,key,11,INK,True)
            label(770,row,value,11,MID)
            line(628,row-8,1148,row-8)
        label(628,155,f'Static targets centred at X = 0, Z = {p.center:g}. Contact does not establish frictional retention.',10.5,MID)
        label(628,128,f'Check the {p.side_wall:.2f} mm wall at each counterbore before printing.',11.4,AMBER,True)
        label(628,107,'Review M2 screw length, clamp load, nut access and head clearance on the actual rig.',10.4,MID)
        line(42,75,1148,75,INK,1.3)
        label(42,47,'PELLET GRIPPER     /     MODULAR V2',12,INK,True)
        label(432,47,'MM     /     NOT TO SCALE     /     NOMINAL GEOMETRY',10.3,BLUE,True)
        label(1148,47,f'VER. A     /     {p.name.upper()}     /     {number:02d} OF 02',11,INK,True,'right')
        c.showPage()
    c.save()

