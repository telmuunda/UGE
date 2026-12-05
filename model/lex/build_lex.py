"""Build shared/lexicon.csv, shared/passages.csv, model/SPELLING_CHECK.md.
trad from @gege-mn/gege-converter (MIT) + hand overrides; MVS-as-suffix-connector -> NNBSP."""
import re, json, subprocess, csv, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
LEX_DIR=os.path.dirname(__file__)
NN=' '; MVS='᠎'
CYR=r"[А-Яа-яЁёӨөҮү]+"
# romanised -> Unicode for overrides; '-' = NNBSP, '|' = MVS
M={'ng':'ᠩ','a':'ᠠ','e':'ᠡ','i':'ᠢ','o':'ᠣ','u':'ᠤ','ö':'ᠥ','ü':'ᠦ','n':'ᠨ','b':'ᠪ','p':'ᠫ','q':'ᠬ','k':'ᠬ','γ':'ᠭ','g':'ᠭ','m':'ᠮ','l':'ᠯ','s':'ᠰ','t':'ᠲ','d':'ᠳ','č':'ᠴ','ǰ':'ᠵ','y':'ᠶ','r':'ᠷ','w':'ᠸ','-':NN,'|':MVS,'~':'\u180b'}
def rom2u(r):
    o='';i=0
    while i<len(r):
        if r[i:i+2]=='ng' and (i+2==len(r) or r[i+2] not in 'aeiouöü'): o+=M['ng'];i+=2;continue
        o+=M[r[i]];i+=1
    return o
OVR={ # cyrillic: classical romanisation (hand-checked)
 'сурдаг':'surudaγ','манай':'man-u~','амьдардаг':'amiduradaγ','сурах':'suruqu','сурвал':'surubal','сургаал':'surγaγal','сурагчид':'suruγčid','малчид':'malčid','ургадаг':'urγudaγ',
 'босож':'bosuǰu','найм':'naima','саарал':'saγaral','одоо':'odu','даалгавар':'daγalγabur','хүү':'köbegün',
 'гүйх':'güikü','үнэт':'ünetü','нар':'nara','сурч':'surču',
}
def load():
    passages=[]
    for l in open(os.path.join(LEX_DIR, 'passages_src.txt'),encoding='utf8'):
        pid,topic,t=l.rstrip('\n').split('|',2); passages.append((pid,topic,t))
    extra=[]
    for l in open(os.path.join(LEX_DIR, 'extra_src.txt'),encoding='utf8'):
        u,t=l.strip().split(':',1); extra.append((u,t.split()))
    return passages,extra
def fix(s):
    # MVS before word-final a/e stays; any other MVS was used as suffix connector -> NNBSP
    return re.sub(MVS+'(?![ᠠᠡ](?:$|[\u180e\u202f ]))', NN, s)
BACK=set('ᠠᠣᠤ')
def bolor(tr):
    """Mongolia-standard (bolor-toli) encoding: g/k in front/neutral words -> U+1889/U+1888, FVS1 after suffix-initial u/ü/d/y, -iy᠋er"""
    out=[]
    for w in tr.split(' '):
        if not (set(w)&BACK): w=w.replace('ᠭ','\u1889').replace('ᠬ','\u1888')
        else: w=w.replace('ᠬᠢ','\u1888ᠢ')  # bolor: ǰaᢈidal
        parts=w.split(NN)
        for i in range(1,len(parts)):
            p=parts[i]
            if p and p[0] in 'ᠤᠦᠳᠶ' and not p[1:2]=='\u180b': p=p[0]+'\u180b'+p[1:]
            p=p.replace('ᠢᠶᠡᠷ','ᠢᠶ\u180bᠡᠷ').replace('ᠢᠶᠠᠷ','ᠢᠶ\u180bᠠᠷ')
            parts[i]=p
        out.append(NN.join(parts))
    return ' '.join(out)
def main():
    passages,extra=load()
    order=[];unit={};demo=set()
    for pid,topic,t in passages:
        for w in re.findall(CYR,t):
            w=w.lower()
            if w not in unit: order.append(w); unit[w]=pid
            if pid=='DEMO': demo.add(w)
    for u,ws in extra:
        for w in ws:
            if w not in unit: order.append(w); unit[w]=u
    r=subprocess.run(['node',f'{ROOT}/converter/node/dump.mjs'],input=' '.join(order),capture_output=True,text=True,check=True)
    an=json.loads(r.stdout)
    lex={}
    for w in order:
        parts=an[w]
        if w in OVR: lat=OVR[w].replace('|','-').replace('~',''); trad=rom2u(OVR[w]); prov='hand'
        else:
            trad=' '.join(fix(p['script']) for p in parts); lat=' '.join(p['classical'] for p in parts); prov=','.join(p['prov'] for p in parts)
        trad=bolor(trad)
        if w in {'бичиг', 'бичгийг', 'бичгээр', 'бичсэн'}: trad=trad.replace('\u1889','ᠭ')
        lex[w]=dict(trad=trad,latin=lat,prov=prov)
    os.makedirs(f'{ROOT}/shared',exist_ok=True)
    with open(f'{ROOT}/shared/lexicon.csv','w',newline='',encoding='utf8') as f:
        wr=csv.writer(f); wr.writerow(['id','cyrillic','trad','latin','unit','demo'])
        for i,w in enumerate(order): wr.writerow([f'w{i+1:04d}',w,lex[w]['trad'],lex[w]['latin'],unit[w],1 if w in demo else 0])
    def conv(t):
        out=[]
        for tok in re.findall(CYR+r"|[.,]",t):
            if tok=='.': out.append('᠃')
            elif tok==',': out.append('᠂')
            else: out.append(lex[tok.lower()]['trad'])
        s=' '.join(out); return s.replace(' ᠃','᠃').replace(' ᠂','᠂')
    with open(f'{ROOT}/shared/passages.csv','w',newline='',encoding='utf8') as f:
        wr=csv.writer(f); wr.writerow(['id','cyrillic','trad','source','words'])
        for pid,topic,t in passages:
            wr.writerow([pid,t,conv(t),f'ҮГЭ team original ({topic})',len(re.findall(CYR,t))])
    with open(f'{ROOT}/model/SPELLING_CHECK.md','w',encoding='utf8') as f:
        f.write('# DEMO passage spelling check\n\nPlease check every word. `latin` = classical transliteration; `src` = where the spelling came from '
                '(lexicon = curated by gege-converter, harvested/toli = bulk unreviewed, hand = fixed by the model agent). Mark wrong ones and tell the model agent.\n\n'
                'Writing tip: a space inside a trad word below is NNBSP — the suffix after it (ᠦ ᠳᠤ ᠢ ᠡᠴᠡ ᠢᠶᠡᠷ ᠤᠨ) is written detached with a small gap, as usual. Leave clearly bigger gaps between words.\n\n')
        p=[x for x in passages if x[0]=='DEMO'][0]
        f.write(f'Full text (Cyrillic): {p[2]}\n\nFull text (trad): {conv(p[2])}\n\n| # | Cyrillic | trad | latin | src | OK? |\n|---|---|---|---|---|---|\n')
        seen=[]
        for w in re.findall(CYR,p[2]):
            w=w.lower()
            if w in seen: continue
            seen.append(w); f.write(f"| {len(seen)} | {w} | {lex[w]['trad']} | {lex[w]['latin']} | {lex[w]['prov']} | |\n")
        f.write('\n## Other passage/lexicon words that are least certain (spot-check if time)\n\n')
        for w in order:
            if any(k in lex[w]['prov'] for k in ('guess','toli','hand')) and w not in demo:
                f.write(f"- {w} — {lex[w]['trad']} ({lex[w]['latin']}, {lex[w]['prov']})\n")
    print(len(order),'words;', sum(1 for w in order if 'guess' in lex[w]['prov']),'guesses')
    print([ (w,lex[w]['latin']) for w in order if 'guess' in lex[w]['prov']])
main()
