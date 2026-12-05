# Generates app/src/content/units.json and placeholder CSVs. Run: python3 -I scripts/gen_content.py
import json, random, os, csv
random.seed(7)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZWJ = '‍'
VOW = [('а','ᠠ'),('э','ᠡ'),('и','ᠢ'),('о','ᠣ'),('у','ᠤ'),('ө','ᠥ'),('ү','ᠦ')]
CONS = [('н','ᠨ'),('б','ᠪ'),('х','ᠬ'),('г','ᠭ'),('м','ᠮ'),('л','ᠯ'),('с','ᠰ'),('ш','ᠱ'),('т','ᠲ'),('д','ᠳ'),('ч','ᠴ'),('ж','ᠵ'),('й','ᠶ'),('р','ᠷ'),('в','ᠸ')]
WORDS = [('ээж','ᠡᠵᠢ'),('аав','ᠠᠪᠤ'),('нар','ᠨᠠᠷᠠ'),('сар','ᠰᠠᠷᠠ'),('ус','ᠤᠰᠤ'),('гэр','ᠭᠡᠷ'),('морь','ᠮᠣᠷᠢ'),
  ('ном','ᠨᠣᠮ'),('хүн','ᠬᠦᠮᠦᠨ'),('бичиг','ᠪᠢᠴᠢᠭ'),('монгол','ᠮᠣᠩᠭᠣᠯ'),('эх','ᠡᠬᠡ'),('би','ᠪᠢ'),('мод','ᠮᠣᠳᠤ'),
  ('нутаг','ᠨᠤᠲᠤᠭ'),('хот','ᠬᠣᠲᠠ'),('ах','ᠠᠬᠠ'),('хэл','ᠬᠡᠯᠡ'),('үг','ᠦᠭᠡ'),('сурна','ᠰᠤᠷᠤᠨᠠ'),('сайхан','ᠰᠠᠶᠢᠬᠠᠨ'),('сайн','ᠰᠠᠶᠢᠨ'),('миний','ᠮᠢᠨᠤ')]
DEMO = ('Би монгол бичиг сурна. Монгол хэл сайхан.', 'ᠪᠢ ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ ᠰᠤᠷᠤᠨᠠ᠃ ᠮᠣᠩᠭᠣᠯ ᠬᠡᠯᠡ ᠰᠠᠶᠢᠬᠠᠨ᠃')

def opts(ans, pool, n=4):
    o = [ans] + random.sample([p for p in pool if p != ans], n-1); random.shuffle(o); return o
def pick_c(tr, cy, pool_c, q=None): return {'type':'pick_cyrillic','prompt':tr,'answer':cy,'options':opts(cy,pool_c),**({'q':q} if q else {})}
def pick_s(cy, tr, pool_t): return {'type':'pick_script','prompt':cy,'answer':tr,'options':opts(tr,pool_t)}
def match(pairs, flip=True): return {'type':'match_pairs','pairs':[[p[1],p[0]] if flip else list(p) for p in pairs]}
def build(cy, tr, letters):
    t = list(tr); extra = random.sample([l for l in letters if l not in t], 2)
    tiles = t + extra; random.shuffle(tiles); return {'type':'build_word','cyrillic':cy,'trad':tr,'tiles':tiles}
def write(cy, tr): return {'type':'write_canvas','cyrillic':cy,'trad':tr}

vc = [c for c,_ in VOW]; vt = [t for _,t in VOW]
u1 = []
u1.append({'id':'u1l1','title':'А, Э, И','exercises':[pick_c(t,c,vc,'Энэ ямар эгшиг вэ?') for c,t in VOW[:3]] + [pick_s(c,t,vt) for c,t in VOW[:3]] + [write('а','ᠠ')]})
u1.append({'id':'u1l2','title':'О, У, Ө, Ү','exercises':[pick_c(t,c,vc,'Энэ ямар эгшиг вэ?') for c,t in VOW[3:]] + [match(VOW[3:])] + [pick_s(c,t,vt) for c,t in VOW[3:5]] + [write('о','ᠣ')]})
u1.append({'id':'u1l3','title':'Долоон эгшиг','exercises':[match(VOW[:4]), match(VOW[3:]), pick_c('ᠦ','ү',vc), pick_c('ᠥ','ө',vc), write('э','ᠡ')]})
POS = [('эхэнд', lambda g: g+ZWJ), ('дунд', lambda g: ZWJ+g+ZWJ), ('төгсгөлд', lambda g: ZWJ+g)]
u2 = []
for i,(c,t) in enumerate([('а','ᠠ'),('н','ᠨ'),('м','ᠮ')]):
    ex = []
    for name,f in POS:
        labels = [f'{c.upper()} — {n}' for n,_ in POS]
        ex.append({'type':'pick_cyrillic','prompt':f(t),'answer':f'{c.upper()} — {name}','options':labels,'q':'Үсэг үгийн аль хэсэгт байна вэ?'})
    ex.append(match([(f(t), n) for n,f in POS], flip=False))
    u2.append({'id':f'u2l{i+1}','title':f'{c.upper()} үсгийн гурван хэлбэр','exercises':ex})
cc = [c for c,_ in CONS]; ct = [t for _,t in CONS]
u3 = []
for i in range(3):
    grp = CONS[i*5:(i+1)*5]
    ex = [pick_c(t,c,cc,'Энэ ямар гийгүүлэгч вэ?') for c,t in grp[:3]] + [match(grp[:4])] + [pick_s(c,t,ct) for c,t in grp[3:]]
    ex.append(write(grp[0][0], grp[0][1]))
    u3.append({'id':f'u3l{i+1}','title':', '.join(c.upper() for c,_ in grp),'exercises':ex})
letters = vt + ct
wc = [c for c,_ in WORDS]; wt = [t for _,t in WORDS]
u4 = []
chunks = [WORDS[0:5], WORDS[5:10], WORDS[10:15]]
for i,grp in enumerate(chunks):
    ex = [pick_c(grp[0][1],grp[0][0],wc), pick_s(grp[1][0],grp[1][1],wt), build(grp[2][0],grp[2][1],letters), match(grp[:4]), build(grp[3][0],grp[3][1],letters), write(grp[4][0],grp[4][1])]
    u4.append({'id':f'u4l{i+1}','title':', '.join(c.capitalize() for c,_ in grp[:3]),'exercises':ex})
u5 = [{'id':'u5l1','title':'Шалгалтын хуудас','exercises':[{'type':'write_page','passageId':'demo'}]}]
units = [
  {'id':'u1','title':'Эгшиг','subtitle':'Долоон эгшиг үсэг','lessons':u1},
  {'id':'u2','title':'Байрлалын хэлбэр','subtitle':'Эхэнд, дунд, төгсгөлд','lessons':u2},
  {'id':'u3','title':'Гийгүүлэгч','subtitle':'Үгийг бүтээгч үсгүүд','lessons':u3},
  {'id':'u4','title':'Анхны үгс','subtitle':'Гэр бүл, байгаль, сургууль','lessons':u4},
  {'id':'u5','title':'Шалгалт','subtitle':'Гараараа бичсэн хуудсаа уншуул','lessons':u5},
]
json.dump(units, open(os.path.join(ROOT,'src/content/units.json'),'w'), ensure_ascii=False, indent=1)
os.makedirs(os.path.join(ROOT,'scripts/placeholder'), exist_ok=True)
with open(os.path.join(ROOT,'scripts/placeholder/lexicon.csv'),'w',newline='') as f:
    w = csv.writer(f); w.writerow(['id','cyrillic','trad','latin','unit','demo'])
    for i,(c,t) in enumerate(VOW+CONS): w.writerow([f'l{i}',c,t,'',1 if i<7 else 3,0])
    demo_words = set('би монгол бичиг сурна хэл сайхан'.split())
    for i,(c,t) in enumerate(WORDS): w.writerow([f'w{i}',c,t,'',4,1 if c in demo_words else 0])
with open(os.path.join(ROOT,'scripts/placeholder/passages.csv'),'w',newline='') as f:
    w = csv.writer(f); w.writerow(['id','cyrillic','trad','source','words'])
    w.writerow(['demo',DEMO[0],DEMO[1],'ҮГЭ жишээ',7])
    w.writerow(['p2','Миний ээж аав сайн хүн.','ᠮᠢᠨᠤ ᠡᠵᠢ ᠠᠪᠤ ᠰᠠᠶᠢᠨ ᠬᠦᠮᠦᠨ᠃','ҮГЭ жишээ',5])
    w.writerow(['p3','Нар сар ус мод.','ᠨᠠᠷᠠ ᠰᠠᠷᠠ ᠤᠰᠤ ᠮᠣᠳᠤ᠃','ҮГЭ жишээ',4])
print('ok', sum(len(u['lessons']) for u in units), 'lessons')
