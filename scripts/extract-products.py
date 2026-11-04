"""Crop supplied contact sheets into individually labelled product photographs.
Requires Pillow. Coordinates are fractions of each original; no recolouring.
"""
import json
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
assets=root/'public/images/products'
records=[]
def crop(n,key,box):
 im=Image.open(root/f'public/images/originals/collection-{n:02}.webp');w,h=im.size
 im=im.crop(tuple(round(v*(w if i%2==0 else h)) for i,v in enumerate(box)))
 # Consistent square canvas preserves the entire crop without stretching.
 canvas=Image.new('RGB',(max(im.size),)*2,'white');canvas.paste(im,((canvas.width-im.width)//2,(canvas.height-im.height)//2))
 canvas.save(assets/f'{key}.webp',quality=94)
 return f'/images/products/{key}.webp'
def add(n,slug,name,category,colours,boxes,views=None):
 opts=[]
 for colour,box in zip(colours,boxes):
  key=f'{slug}-{colour.lower().replace(" & ","-").replace(" ","-")}'
  opts.append(dict(id=key,name=colour,image=crop(n,key,box)))
 if views:
  for index,boxes in views.items():
   opts[index]['gallery']=[opts[index]['image']]+[crop(n,f'{opts[index]["id"]}-view-{i+1}',b) for i,b in enumerate(boxes)]
 records.append(dict(slug=slug,name=name,category=category,options=opts))
def grid(cols,rows):
 return [(x/cols,y/rows,(x+1)/cols,(y+1)/rows) for y in range(rows) for x in range(cols)]
add(1,'ivory-top-handle','The Signature Top Handle','handbags',['Silver grey','Black','Sand','Chocolate','Burgundy','Tan','Ivory','Blush'],[(0,0,.28,.34)]+[(i/4,.34,(i+1)/4,.65) for i in range(4)]+[(i/3,.65,(i+1)/3,1) for i in range(3)],{0:[(.28,0,.55,.34),(.55,0,.67,.34),(.67,0,1,.34)]})
add(2,'bar-clasp-satchel','The Bar Clasp Satchel','handbags',['Tan','Black','Ivory','Burgundy','Taupe','Blush'],grid(3,2))
add(3,'monogram-satchel','The Monogram Satchel','handbags',['Sand','Tan','Black','Burgundy','Ivory'],grid(3,2)[:3]+[(.09,.5,.5,1),(.5,.5,.94,1)])
add(4,'black-top-handle','The Chain Top Handle','handbags',['Silver','Black','Sand','Chocolate','Burgundy','Ivory','Tan','Blush'],grid(3,3)[:6]+[(.12,.667,.5,1),(.5,.667,.88,1)])
add(5,'turnlock-satchel','The Turnlock Satchel','handbags',['Ivory','Black','Tan','Chocolate','Sand','Burgundy'],[(x/3,y,(x+1)/3,y+.337) for y in [0,.35] for x in range(3)],{0:[(0,.68,.34,1),(.34,.68,.58,1),(.58,.68,1,1)]})
add(6,'heart-charm-satchel','The Heart Charm Satchel','handbags',['Black','Ivory','Chocolate','Burgundy','Blush','Sand'],grid(3,2))
add(7,'chain-flap-bag','The Chain Flap Bag','handbags',['Sand','Black','Tan','Blush','Chocolate','Ivory'],grid(3,2))
add(8,'burgundy-shoulder','The Crescent Shoulder Bag','handbags',['Black textured','Ivory','Black smooth','Burgundy','Teal'],[(0,0,.33,.34),(.33,0,.67,.34),(.67,0,1,.34),(.12,.34,.51,.67),(.51,.34,.94,.67)],{1:[(0,.67,.32,1),(.32,.67,.45,1),(.45,.67,.72,1),(.72,.67,1,1)]})
add(9,'tan-tote','The Everyday Tote','handbags',['Tan','Navy','Ivory','Burgundy','Chocolate','Black','Olive'],[(i/3,0,(i+1)/3,.49) for i in range(3)]+[(i/4,.49,(i+1)/4,1) for i in range(4)])
add(16,'teal-handbag','The Hardware Top Handle','handbags',['Teal','Berry','Taupe','Chocolate'],[(0,0,.5,.483),(.5,0,1,.483),(0,.483,.5,1),(.5,.483,1,1)])
add(14,'lavender-backpack','The Adventure School Bag','school',['Pink','Lavender','Burgundy','Orange & navy','Blue & navy','Green & navy'],[(i/3,y,(i+1)/3,y+.355) for y in [0,.355] for i in range(3)],{4:[(0,.714,.275,1),(.275,.714,.49,1),(.49,.714,.765,1),(.765,.714,1,1)]})
add(15,'dino-backpack','The Little Explorer Bag','school',['Pink & sky','Lavender & mint','Coral & aqua','Sky & lavender','Turquoise & tan','Navy & red','Olive & peach'],[(0,0,.5,.35)]+[(i/3,y,(i+1)/3,y+.325) for y in [.35,.675] for i in range(3)],{0:[(.5,0,1,.35)]})
add(12,'cocoa-extra','unused','tracksuits',['Cocoa','Burgundy'],grid(2,1))
# The cocoa and burgundy photographs are options of the existing co-ord.
records[-1]['slug']='red-tracksuit';records[-1]['name']='The Everyday Co-ord'
co=records[-1]
for n,colour in [(11,'Scarlet'),(13,'Grey')]:
 key=f'coord-{colour.lower()}'
 front=crop(n,key,(0,0,.58,1))
 co['options'].append(dict(id=key,name=colour,image=front,gallery=[front,crop(n,key+'-detail',(.59,0,1,.49)),crop(n,key+'-back',(.59,.5,1,1))]))
(root/'src/data/extracted-products.json').write_text(json.dumps(records,indent=2)+'\n')
print(f'{len(records)} product families extracted')
