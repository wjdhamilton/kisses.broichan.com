import json, math, hashlib
from pathlib import Path
from collections import Counter
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
TMP=ROOT/'output/architecture'
data=json.loads((TMP/'current-layout.json').read_text()); layers=data['layers']
entries={e['id']:e for e in layers['fixedFixtures']+layers['furniture']}
measurements=json.loads((TMP/'measurements.json').read_text())
rooms=[
 ('Library / reading / music','library',['library-bookcase','library-north-shelving','library-south-shelving','reading-keyboard','reading-stool','reading-chair'],[40,1490,390,425]),
 ('Master bedroom / changing area','master',['master-west-storage','master-cupboard-divider','master-cupboard-band','master-bed','master-bedside-west','master-bedside-east','master-changing-chest'],[40,40,460,610]),
 ('Back corridor','corridor',['back-corridor-chest-a','back-corridor-chest-b'],[65,620,125,640]),
 ("Elizabeth's bedroom",'elizabeth',['elizabeth-cupboards','elizabeth-bunk','elizabeth-storage','elizabeth-shelf'],[170,624,310,275]),
 ("Julia's bedroom",'julia',['lucy-cupboards','julia-bunk','julia-shelf'],[170,890,310,410]),
 ("Lucy's bedroom",'lucy',['julia-cupboards','lucy-daybed','lucy-desk','lucy-shelf','lucy-pull-out-desk'],[170,1110,310,410]),
 ('Living room','living',['living-rug','living-grey-sofa','living-red-recliner','living-green-loveseat','living-black-recliner','living-ottoman','living-media-sideboard','living-stove','living-corner-storage','living-floral-chair-a','living-floral-chair-b','living-nesting-table-large','living-nesting-table-small','broichan-bed'],[412,1490,440,425]),
 ('Dining room','dining',['dining-display-cabinet','dining-cupboard-door','dining-table']+[i for i in entries if i.startswith('dining-chair')]+['dining-extra-display-cabinet'],[828,1490,310,425]),
 ('Kitchen','kitchen',['kitchen-island','kitchen-sink-run']+[i for i in entries if i.startswith('kitchen-stool')],[1112,1490,350,425]),
 ('Boot lobby','boot',['boot-lobby-shoe-shelf','boot-lobby-coat-hooks','boot-lobby-bench','boot-lobby-milk-churn'],[1428,1490,395,180]),
 ('Utility','utility',['utility-sink-run','utility-rack-west','utility-rack-east','utility-cupboard'],[1607,1650,216,215]),
 ('Main bathroom','bathroom',['bathroom-cupboard','bathroom-towel-rail','bathroom-south-shelves'],[1428,1650,195,215]),
]
flat=[i for room in rooms for i in room[2]]
excluded={i for i,e in entries.items() if not e.get('planId')}
assert len(flat)==len(set(flat))==71
assert set(flat)==set(entries)-excluded
ids={i:entries[i]['planId'] for i in flat}
byroom={r[1]:r for r in rooms}
name={i:entries[i]['label'] for i in flat}
name.update({
 'library-bookcase':'Passage bookcase', 'library-north-shelving':'North reading-room bookcase',
 'library-south-shelving':'South reading-room bookcase', 'reading-keyboard':'Keyboard and stand',
 'reading-stool':'Piano stool', 'reading-chair':'Red reading chair',
 'master-west-storage':'West-wall storage', 'master-cupboard-divider':'Cupboard divider',
 'master-cupboard-band':'Master store bay (contents unspecified)', 'master-bed':'Bed',
 'master-bedside-west':'West bedside table', 'master-bedside-east':'East bedside table',
 'master-changing-chest':'Changing-area chest', 'elizabeth-cupboards':'Elizabeth: cupboards',
 'elizabeth-bunk':'Elizabeth: bunk bed', 'elizabeth-storage':'Elizabeth: storage chest',
 'elizabeth-shelf':'Elizabeth: shelving', 'julia-cupboards':'Lucy: cupboards (west bay)' ,
 'julia-bunk':'Julia: bunk bed', 'julia-shelf':'Julia: shelving',
 'lucy-cupboards':'Julia: cupboards (east bay)' , 'lucy-daybed':'Lucy: raised daybed',
 'lucy-desk':'Lucy: dresser', 'lucy-shelf':'Lucy: shelving',
 'living-rug':'Rug', 'living-grey-sofa':'Grey sofa', 'living-red-recliner':'Red recliner',
 'living-green-loveseat':'Green loveseat', 'living-black-recliner':'Black recliner',
 'living-ottoman':'Black ottoman', 'living-media-sideboard':'Media sideboard',
 'living-stove':'Stove', 'living-corner-storage':'Corner storage',
 'living-floral-chair-a':'Floral armchair A (east of pair)',
 'living-floral-chair-b':'Floral armchair B (west of pair)',
 'living-nesting-table-large':'Larger nesting table',
 'living-nesting-table-small':'Triangular nesting table', 'broichan-bed':"Broichan's bed",
 'dining-display-cabinet':'Sideboard', 'dining-cupboard-door':'Built-in cupboard (door marker)',
 'dining-table':'Dining table', 'kitchen-island':'Island', 'kitchen-sink-run':'Sink and cabinet run',
 'boot-lobby-shoe-shelf':'Boot lobby: shoe shelf', 'boot-lobby-coat-hooks':'Boot lobby: coat hooks',
 'boot-lobby-bench':'Boot lobby: bench', 'utility-sink-run':'Utility: sink and cabinet run',
 'utility-rack-west':'Utility: west drying rack', 'utility-rack-east':'Utility: east drying rack',
 'utility-cupboard':'Utility: cupboard', 'bathroom-cupboard':'Bathroom: cupboard',
 'bathroom-towel-rail':'Bathroom: towel rail', 'bathroom-south-shelves':'Bathroom: south shelves',
 'back-corridor-chest-a':'Chest between windows 2-3', 'back-corridor-chest-b':'Chest between windows 4-5',
 'lucy-pull-out-desk':'Lucy: pull-out desk (extended)',
 'dining-extra-display-cabinet':'Display cabinet', 'boot-lobby-milk-churn':'Milk churn',
})
for i in flat:
 if i.startswith('dining-chair'):
  name[i]='Chair - '+i.removeprefix('dining-chair-').replace('-',' / ')
 if i.startswith('kitchen-stool'):
  name[i]='Stool - '+i.removeprefix('kitchen-stool-').replace('-',' / ')

W,H=landscape(A4); M=25
INK=HexColor('#243D47'); BLUE=HexColor('#175C75'); GREY=HexColor('#647078')
LINE=HexColor('#C2CDD1'); PALE=HexColor('#EEF3F4')
c=canvas.Canvas(str(ROOT/'output/pdf/FURNITURE_AUDIT.pdf'),pagesize=(W,H))
c.setTitle('Furniture inventory - item IDs, dimensions and identical pieces')
c.setAuthor('James Hamilton')
page=0; labelled=[]; listed=[]
def p(text,x,y,w,size=9.3,leading=12.3,color=INK,bold=False):
 style=ParagraphStyle('p',fontName='Helvetica-Bold' if bold else 'Helvetica',fontSize=size,leading=leading,textColor=color)
 obj=Paragraph(text,style); _,h=obj.wrap(w,1000);obj.drawOn(c,x,y-h);return y-h
def start(title):
 global page
 page+=1
 c.setFillColor(INK);c.setFont('Helvetica-Bold',22);c.drawString(M,H-39,title)
 p('<b>On your returned worksheet, blank means acceptable as is.</b> Fill only what you want to change, confirm or clarify.',M,H-51,W-2*M,10,13)
 p('W / D / H in cm: width across front / depth front to back / overall height. Use the same ID on images/scans; enter an ID for identical pieces.',M,H-68,W-2*M,9,12,color=GREY)
 c.setStrokeColor(LINE);c.line(M,H-89,W-M,H-89)
 c.setFont('Helvetica',8);c.setFillColor(GREY)
 c.drawString(M,17,'Kisses | Furniture confirmation | 11 September 2026 | Updated from architectural plan')
 c.drawRightString(W-M,17,f'{page} / 7')
 c.bookmarkPage('p'+str(page));c.addOutlineEntry(title,'p'+str(page),0)

def centre(i):
 e=entries[i]
 r=e.get('rect',e.get('ellipse',e.get('circle')))
 return r['x']+r.get('width',0)/2,r['y']+r.get('height',0)/2

def diagram(bounds, items, top, maxh, title=None):
 bx,by,bw,bh=bounds
 if title:
  p(title,25,top,238,9.5,11,bold=True);top-=15;maxh-=15
 scale=min(184/bw,maxh/bh)
 ww,hh=bw*scale,bh*scale
 left=54+(184-ww)/2
 x=lambda a:left+(a-bx)*scale
 y=lambda a:top-(a-by)*scale
 c.saveState();path=c.beginPath();path.rect(left,top-hh,ww,hh);c.clipPath(path,stroke=0,fill=0)
 c.drawImage(str(TMP/'furniture-no-labels.png'),x(0),y(2010),width=1920*scale,height=2010*scale,mask='auto')
 c.restoreState()
 c.setStrokeColor(LINE);c.setLineWidth(.35);c.rect(left,top-hh,ww,hh,fill=0,stroke=1)
 groups=[[],[]]
 for i in items:
  a,b=centre(i);side=0 if a<bx+bw/2 else 1
  groups[side].append((y(b),x(a),i))
 for side, group in enumerate(groups):
  group.sort(reverse=True)
  positions=[];last=top+16
  for ay,ax,i in group:
   yy=min(ay,last-17,top-7);positions.append(yy);last=yy
  for j in range(len(positions)-1,-1,-1):
   positions[j]=max(positions[j],top-hh+7 if j==len(positions)-1 else positions[j+1]+17)
  assert not positions or positions[0]<=top-6, (title,positions,top,hh)
  tx=37 if side==0 else 255
  for (ay,ax,i),ty in zip(group,positions):
   c.setStrokeColor(BLUE);c.setLineWidth(.5)
   c.line(tx+(13 if side==0 else -13),ty,ax,ay)
   c.setFillColor(white);c.circle(ax,ay,2,fill=1,stroke=1)
   c.setFillColor(BLUE);c.roundRect(tx-13,ty-6.5,26,13,3,fill=1,stroke=0)
   c.setFillColor(white);c.setFont('Helvetica-Bold',7.7);c.drawCentredString(tx,ty-2.6,ids[i])
   labelled.append(i)
 return top-hh

def table(items,rowh=32,extras=0):
 x0=284;top=H-105; widths=[35,181,55,55,55,107];xs=[x0]
 for w in widths:xs.append(xs[-1]+w)
 # Fixed table width leaves a proper right page margin.
 assert xs[-1]<=W-M+1,(xs[-1],W-M)
 headerh=30;bottom=top-headerh-(len(items)+extras)*rowh
 assert bottom>=35,(page,bottom)
 c.setFillColor(PALE);c.rect(x0,top-headerh,sum(widths),headerh,fill=1,stroke=0)
 headers=['ID','Piece','Width','Depth','Height','Identical to ID']
 for j,h in enumerate(headers):p(h,xs[j]+5,top-8,widths[j]-10,8.5,11,bold=True)
 allrows=[(ids[i],name[i],i) for i in items]+[(f'F{72+k}', 'Additional piece / room:',None) for k in range(extras)]
 for idx,(fid,nm,i) in enumerate(allrows):
  yy=top-headerh-idx*rowh
  if idx%2:
   c.setFillColor(HexColor('#FAFBFB'));c.rect(x0,yy-rowh,sum(widths),rowh,fill=1,stroke=0)
  p(fid,xs[0]+5,yy-(rowh-11)/2,widths[0]-8,9,11,bold=True)
  p(escape(nm),xs[1]+5,yy-(rowh-11)/2,widths[1]-10,8.7,11)
  if i:
   listed.append(i)
   measured=measurements.get(fid,{})
   values=[f"diam. {measured['diameter']}" if 'diameter' in measured else str(measured.get('width','')),str(measured.get('depth','')),str(measured.get('height',''))]
   for j,value in enumerate(values):p(value,xs[j+2]+5,yy-(rowh-11)/2,widths[j+2]-10,9,11,bold=bool(value))
   if measured.get('identicalTo'):p(measured['identicalTo'],xs[5]+5,yy-(rowh-11)/2,widths[5]-10,9,11,bold=True)
 c.setStrokeColor(LINE);c.setLineWidth(.4)
 for xx in xs:c.line(xx,top,xx,bottom)
 c.line(x0,top,xs[-1],top)
 for k in range(len(allrows)+1):c.line(x0,top-headerh-k*rowh,xs[-1],top-headerh-k*rowh)
 return bottom

def notes(x,y,w,count=2):
 p('Notes / corrected identity / separate components:',x,y,w,8.5,11,color=GREY)
 c.setStrokeColor(LINE);c.setLineWidth(.4)
 for j in range(count):c.line(x,y-29-j*21,x+w,y-29-j*21)

# 1: Library. The source chair is used in the identification plan, not the runtime override.
start('Library / reading / music')
r=byroom['library'];end=diagram(r[3],r[2],H-110,286)
p('Current furniture drawing, north up.<br/>Corrected house; supplied sizes applied.',25,end-13,244,8.5,11,color=GREY)
bottom=table(r[2],rowh=41)
p('<b>Images and scans:</b> use the item ID, e.g. F06.jpg / F06.glb. If F04 has separate keyboard and stand pieces, use F04a / F04b. '
  'For an unshown piece, add F67 onward and mark it on the plan.',284,bottom-15,527,9.1,12)
p('<b>Applied:</b> your measurements are in centimetres. The north corridor is 114 cm clear; the lower shelf-to-shelf corridor is 142 cm clear. '
  'The chair, keyboard and stool now fit the corrected library. Photos and scans can follow with these same IDs.',284,bottom-72,527,9.1,12)
notes(25,103,239,2)
c.showPage()

start('Master bedroom / changing area / corridor')
r=byroom['master'];end=diagram(r[3],r[2],H-110,345)
rc=byroom['corridor'];diagram(rc[3],rc[2],end-20,175,'Back corridor - west wall')
bottom=table(r[2]+rc[2],rowh=34)
p('F67/F68 are the two additional F13 chests: between corridor windows 2-3 and 4-5, counting north to south. '
  'F09 provisionally follows the whole store bay. The master bed (F10) has no new size in the returned worksheet; its centred footprint is unchanged.',284,bottom-17,527,9.1,12)
notes(284,bottom-65,527,2)
c.showPage()

start("Elizabeth, Julia and Lucy's bedrooms")
for key,top,maxh in [('elizabeth',H-108,122),('julia',H-247,124),('lucy',H-388,124)]:
 r=byroom[key];diagram(r[3],r[2],top,maxh,r[0])
items=sorted(sum([byroom[k][2] for k in ['elizabeth','julia','lucy']],[]),key=lambda i:ids[i])
bottom=table(items,rowh=30)
p('The three bedroom doors use the previous greybox positions, as you confirmed. F69 is extended. F14/F18/F21 remain provisional bay fits; F18 opens into Lucy&#39;s room and F21 into Julia&#39;s.',284,bottom-14,527,8.8,11.5)
c.showPage()

start('Living room')
r=byroom['living'];end=diagram(r[3],r[2],H-110,305)
table(r[2],rowh=29)
p('F25 is 290 x 198 cm, with the depth confirmed in chat. F27 shares F06&#39;s size and design. F37 is triangular; its detailed outline can follow with its photo.',25,end-17,244,9,12)
notes(25,end-76,244,2)
c.showPage()

start('Dining room')
r=byroom['dining'];end=diagram(r[3],r[2],H-110,328)
bottom=table(r[2],rowh=30)
p('All eight chairs share F42&#39;s 48 x 46 cm size and design. F39 is the sideboard. F70 is the additional 80 x 38 cm display cabinet drawn below it. F40 retains its existing door marker.',284,bottom-13,527,8.7,11.5)
p('North up. Chair descriptions follow the plan:<br/>west = left; east = right; north = top.',25,end-17,244,9,12)
c.showPage()

start('Kitchen')
r=byroom['kitchen'];end=diagram(r[3],r[2],H-110,340)
bottom=table(r[2],rowh=41)
p('Each of the five stools keeps its own ID. You decide whether they are identical. '
  'Use suffix IDs if the cabinet run needs to be recorded as separate pieces.',284,bottom-17,527,9.1,12)
notes(284,bottom-62,527,2)
p('North up | Current furniture drawing.',25,end-14,244,8.5,11,color=GREY)
c.showPage()

start('Boot lobby, utility and bathroom')
items=sum([byroom[k][2] for k in ['boot','utility','bathroom']],[])
end=diagram([1428,1490,395,375],items,H-110,316)
bottom=table(items,rowh=30,extras=2)
p('F71 is the milk churn: 34 cm body diameter and 22 cm neck diameter. F72/F73 are spare IDs for further pieces.',284,bottom-13,527,8.5,11)
p('Sanitary fittings and stairs are shown only as context. The inventory includes the cupboard, shelves, '
  'rack, hooks and other furnishings that you can identify and measure.',25,end-16,244,9,12)
c.showPage();c.save()

assert Counter(labelled)==Counter(flat),'Plan ID coverage mismatch'
assert Counter(listed)==Counter(flat),'Table ID coverage mismatch'
pdf=PdfReader(ROOT/'output/pdf/FURNITURE_AUDIT.pdf')
assert len(pdf.pages)==7
text='\n'.join(p.extract_text() for p in pdf.pages)
assert all(text.count(ids[i])>=2 for i in flat)
assert "in cm:" in text and "in mm:" not in text
assert all(v in text for v in ["232","133","23","diam. 28","75"])
assert 'No measurements needed now' not in text
print(json.dumps({'pages':len(pdf.pages),'entries':len(flat),'plan_labels':len(labelled),'worksheet_rows':len(listed),'source_sha256':hashlib.sha256((ROOT/'level_layout_draft.svg').read_bytes()).hexdigest()},indent=2))
