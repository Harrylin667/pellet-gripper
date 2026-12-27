"""Rebuild from repository root with reportlab, pillow and the Inter font files."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from PIL import Image
from pathlib import Path
from math import sin,cos,radians
import os

D=Path(__file__).resolve().parent
os.chdir(D.parent)
fontroot=Path(os.environ.get("INTER_DIR","/usr/share/fonts/truetype/artifacts/inter"))
for k,src in [('R','Inter_400Regular.ttf'),('B','Inter_700Bold.ttf')]:
    fm.registerFont(TTFont(k,str(fontroot/src)))
w,h=595,842
pdf=Canvas(str(D/'Gripper-Engineering-Report.pdf'),pagesize=(w,h))
pdf.setTitle("Pellet Gripper | Engineering study")
pdf.setAuthor("Lixun Lin | ISE2117 | AI-assisted reconstruction")
ink='#18212a'
orange='#cb420d'
grey='#4f5d6b'
fog='#eff2f4'
line='#cdd4d9'
page=0

def text(x,y,s,size=10,f='R',color=ink,align='left'):
    pdf.setFont(f,size)
    pdf.setFillColor(HexColor(color))
    width=fm.stringWidth(s,f,size)
    assert (x+width<590 if align=='left' else x-width>0),s
    (pdf.drawString if align=='left' else pdf.drawRightString)(x,h-y,s)

def rule(y):
    pdf.setStrokeColor(HexColor(line))
    pdf.setLineWidth(.55)
    pdf.line(43,h-y,552,h-y)

def rect(x,y,W,H,c=fog):
    pdf.setFillColor(HexColor(c))
    pdf.rect(x,h-y-H,W,H,fill=1,stroke=0)

def pic(path,x,y,W,H):
    im=Image.open(path)
    xx,yy=im.size
    scale=max(W/xx,H/yy)
    pdf.saveState()
    p=pdf.beginPath()
    p.rect(x,h-y-H,W,H)
    pdf.clipPath(p,stroke=0)
    pdf.drawImage(path,x+(W-xx*scale)/2,h-y-H+(H-yy*scale)/2,xx*scale,yy*scale)
    pdf.restoreState()

def para(y,s,x=43,width=505,size=10.7,lead=16,col=grey):
    lines=simpleSplit(s,'R',size,width)
    for i,st in enumerate(lines):
        text(x,y+i*lead,st,size,'R',col)
    return y+len(lines)*lead

def start(tag,title):
    global page
    if page:pdf.showPage()
    page+=1
    rect(43,34,9,9,orange)
    text(60,43,'PELLET GRIPPER     /     ENGINEERING STUDY',9,'B')
    text(552,43,tag.upper(),9,'B',orange,'right')
    rule(60)
    text(43,103,title,27,'B')
    rule(790)
    text(43,810,'LIXUN LIN     /     POLYU     /     ISE2117',8,'B',grey)
    text(552,810,'PROTOTYPE   0.1        /        0'+str(page)+'   OF   06',8,'B',grey,'right')

def sub(y,s):
    text(43,y,s,14,'B')

def note(y,title,s):
    rect(43,y,509,78)
    rect(43,y,3,78,orange)
    text(57,y+19,title,10,'B',orange)
    end=para(y+36,s,57,476,9.7,13.5)
    assert end<y+84,(title,end)

def table(y,rows,col,step=25):
    for j,row in enumerate(rows):
        if j==0:rect(43,y,509,step,ink)
        elif j%2==0:rect(43,y,509,step)
        for i,v in enumerate(row):
            assert fm.stringWidth(v,'B',9.1)<(col[i+1] if i+1<len(col) else 554)-col[i],v
            text(col[i],y+step*.65,v,9.1,'B' if not j or not i else 'R','#ffffff' if not j else ink)
        y+=step
    return y

start('01   /   Evidence','A scoop for loose pellets')
para(132,'A course-built end effector gathers a batch of free-rolling BB pellets, lifts them over a divider and opens above the receiving area. The engineering question is how to retain the batch without pinching pellets at closure.')
pic('gripper-open.jpg',43,184,249,248)
pic('gripper-closed.jpg',303,184,249,248)
text(43,450,'01   /   Open above the source bed',9,'B',grey)
text(303,450,'02   /   Closed during transfer',9,'B',grey)
text(43,515,'57',52,'B')
text(132,490,'pellets in a single physical pickup',17,'B')
para(510,'One observation reported by the builder. The count has no associated repeated-trial distribution or verified delivery count.',132,412,10.3,15)
sub(577,'What was built')
para(600,'Lixun Lin designed the end effector in SolidWorks, printed the parts, assembled them and tested the mechanism on the ISE2117 rig at The Hong Kong Polytechnic University. The rail and lift belong to the course setup. The video shows a V-shaped opening, closure in the bed, lift, travel and release.')
note(684,'Evidence boundary','The seven photos and video establish topology and motion. Original CAD, shaft centers, tolerances, material grades and motor loads were unavailable. The digital study used AI assistance for geometry, code, computation, software tests and writing.')

start('02   /   Geometry','Two different escape paths')
pic('Prototype/IMG_1014.jpg',43,128,249,180)
pic('Prototype/IMG_2696.jpg',303,128,249,180)
text(43,324,'03   /   Printed floors and raised ends',9,'B',grey)
text(303,324,'04   /   Two gears below the carrier',9,'B',grey)
sub(361,'The seam controls downward escape')
para(383,'The builder left a slot just narrower than a pellet so that the edges would have room to close without fully pinching the sphere. For a rigid sphere at rest, the minimum diameter must exceed the maximum loaded slot width to block straight-through passage.')
rect(43,437,509,46)
text(56,465,'Margin = (6.0 − 0.1) − (5.4 + 0.2) = 0.3 mm',14,'B')
para(507,'These tolerances are examples. An additional 0.4 mm spread under load would reverse the margin to −0.1 mm. Even with positive margin, a sphere can seat deeply between the two edges. Contact friction and compliance govern whether it jams.')
sub(577,'The guards control lateral escape')
para(600,'Raised ends intercept rolling pellets during a change in velocity. High guards may impede entry or release. The reconstructed parts leave a 3 mm setback at each end of the inner lip. The primary simulation uses full-width guards and tests the setback separately.')
note(684,'Assumed V1 dimensions  /  mm','Each scoop is 16 wide and 56 long, with a 1.2 floor, 1.6 walls, 16 outer wall height and 10 guard height. The pad is 5 × 14 × 3. Holes and fasteners are provisional. See CAD/scoops.pdf for the dimensioned drawing. Hardware fit has not been established.')

start('03   /   Mechanics','From shaft angle to load')
para(134,'Assume equal external gears and rigid arms. Use millimetres in the horizontal XZ plane, with pivots at x = ±10, z = 0. Both arms open outward by θ. A right lip point initially at (g₀/2, z) rotates about the right pivot. Mirror symmetry doubles its final x-coordinate.')
rect(43,196,509,78)
text(57,221,'g(θ) = 20 + (g₀ − 20) cos θ + 2z sin θ',14,'B')
text(57,245,'J = dg/dθ = (20 − g₀) sin θ + 2z cos θ',13,'B')
text(57,262,'g₀ = 5.4 mm.  Use radians in the derivative.  J has units of mm/rad.',9,'R',grey)
para(300,'The rear, middle and front sections start at z = 12, 40 and 68 mm. Values below use total transverse separation at mirrored points. Midpoint gap speed is Jω. Each lip moves half that distance laterally.')
rows=[['Angle','Rear (mm)','Middle (mm)','Front (mm)','Speed (mm/s)','Force (N)']]
for a in [0,10,20,32,35]:
    t=radians(a)
    J=14.6*sin(t)+80*cos(t)
    rows.append([str(a)+'°']+['%.2f'%(20-14.6*cos(t)+2*z*sin(t)) for z in [12,40,68]]+['%.1f'%(J*radians(60)),'%.3f'%(78/J)])
table(352,rows,[52,114,199,292,376,480])
sub(541,'Virtual work at the midpoint')
para(564,'The equal lateral forces each act over half the gap change. Adding their work gives F dg / 1000 = ητ dθ, so F = 1000 ητ / J. With efficiency η = 0.65 and input τ = 0.12 N·m, the estimated closing force at zero angle is 0.975 N per side. At that point a 1 N target would require 0.123 N·m. Speed uses an independent 60°/s input.')
note(684,'Limit of the calculation','These equivalent forces apply along the lateral axis at the model midpoint. Distributed contacts, gear losses, dynamic torque limits and lift-drive capacity require measurements. No load rating follows from the static calculation.')

start('04   /   Protocol','A repeatable virtual transfer')
para(134,'MuJoCo 3.3.7 simulates free rigid spheres. The solver advances at 4,000 steps/s with gravitational acceleration 9.81 m/s², sliding coefficient 0.30 and density 1,400 kg/m³. Jaw motion is prescribed. Contacts alone determine pellet paths.')
sub(208,'A controlled initial condition')
para(231,'Each layout places 132 spheres of assumed diameter 6 mm in one layer, excluding both open-jaw descent paths. This avoids severe numerical overlap from pinning a pellet below a driven floor. It also removes a difficult part of the physical test. Two 120 × 100 mm bins stand 140 mm apart.')
table(297,[['Stage','Time (s)','Motion or measurement'],['Settle and open','0.00–0.48','Open each side to 32°'],['Lower and close','0.48–1.12','Stop 0.15 mm above the floor, then close'],['Lift','1.12–1.44','Rise to 45 mm and identify the pickup cohort P'],['Transfer','1.44–1.96','Move 140 mm and count arrivals A from P'],['Release and wait','1.96–2.64','Count delivered IDs D from A below the target rim']],[52,196,288],26)
sub(493,'Follow the same IDs')
para(516,'At lift and arrival, a center must lie inside the closed plan envelope and above the underside, within one radius of the rim height or lower. A transient airborne particle can satisfy this test. Transit loss is P − A. Pooled retention is ΣA / ΣP. Delivery fraction is ΣD / ΣP. Neither is a probability of cycle success.')
para(600,'For V1 seed 42, 35 pellets were picked up, all 35 reached the drop area and 32 reached the receiver. The last three were outside the delivery criterion. The replay samples positions at 25 frames/s.')
note(684,'Numerical sensitivity','Halving the step for seed 42 changed pickup and delivery from 35 and 32 to 36 and 33. Peak geometric overlap reached 0.3004 mm across the study. Small differences are tentative. The prescribed closing stroke cannot reveal motor stall or jam frequency.')

start('05   /   Results','What changed in simulation')
para(133,'Five matched layouts per design, seeds 42–46. Each count is a mean. Pickup spread is sample standard deviation. Fractions pool all pellets across the five trials.')
pic('Experiments/comparison.png',43,170,509,258)
table(447,[['Geometry','Pickup ± SD','Lost','Delivered','D / P'],['V1   Reference','36.2 ± 2.59','0.0','32.4','89.5%'],['V2   Taller guards','36.2 ± 2.59','0.0','33.2','91.7%'],['V3   Wider floors','36.6 ± 3.36','0.0','30.4','83.1%'],['V4   Longer floors','50.4 ± 2.79','0.0','45.6','90.5%']],[52,224,331,396,489],23)
para(591,'The 3 mm setback yielded 29.6 delivered and 2.2 lost in transit. Removing the end guards yielded 20.8 delivered and 6.8 lost. Widening the slot to 6.6 mm lost the entire lifted cohort before arrival. These comparisons isolate different escape routes in the model.')
note(684,'Interpretation','The 63 runs comprise 20 design trials, 10 controls, one step refinement and 32 sensitivity trials. The heatmap uses three seeds per cell. These runs do not reproduce the dense course bed. The 57-pellet physical observation was never a calibration target.')

start('06   /   Decision','What to test next')
sub(143,'Keep the original until the travel envelope is measured')
para(167,'V4 swept through more of the seeded layer, yet the extra reach creates a collision risk. At 35° the outer tip reaches about 60.7 mm from center, past the 60 mm half-width of the virtual bin. At 32° it fits. A modest shift in assembly position could remove this clearance.')
table(245,[['Design','Pair volume','Test before adoption'],['V1','6.12 cm³','Check loaded gap and release consistency'],['V2','6.49 cm³','Check for obstruction by raised ends'],['V3','6.92 cm³','Check new pad offset and arm clearance'],['V4','6.84 cm³','Verify swept envelope and motor current']],[52,141,258],24)
para(390,'Solid volumes precede printer infill. At assumed packing fraction 0.55, the two V1 interior boxes give 0.55 × 2 × 14.4 × 52.8 × 10 / (π × 6³ / 6) ≈ 74 sphere volumes, or 11.7 g. This bulk estimate ignores entry and edge effects. It is neither a maximum count nor a payload rating.')
sub(472,'Physical validation protocol')
for i,line1 in enumerate([
 'Measure sphere diameter and mass, then gauge the front, middle and rear slot under load. Record guard setback, arm angle and the actual transfer timing.',
 'Randomize matched trials across inserts. Reset fill and stroke, film each cycle and count pickup, transit loss, delivery and stalls independently.',
 'Run a pilot to estimate variability. Choose the repeat count from a meaningful difference, hold back new layouts and compare delivery and jam frequency before changing the design.']):
    text(43,499+54*i,'0'+str(i+1),11,'B',orange)
    para(499+54*i,line1,73,471,10.3,15)
note(684,'Traceability','Reference commit e46e04c. Source locations include Prototype/cycle.mp4, CAD/verification.json, Engineering/model.mjs and Experiments/{trials,checks,sensitivity}.csv. Experimental methods and regeneration commands are in Experiments/README.md.')
pdf.save()
