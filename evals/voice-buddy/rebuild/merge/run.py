import sys,re,random,json,pathlib
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode=True
sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[4]/"plugins/voice-buddy/scripts"))
import voice_buddy as vb
vb.log_request=lambda b:None
here=pathlib.Path(sys.argv[1]); S=here.parent; rng=random.Random(7)
MODEL="deepseek/deepseek-v4.1-flash-1214"
bank={f"[{t}]" for t in "excited happy amazed laughs proud bossy shout appalled annoyed disgusted worried softly curious gasps sighs".split()}
ev=[]
for sec in re.split(r"\n## (?=\d)",(S/"projects.md").read_text(encoding="utf-8"))[1:]:
    title=sec.split("\n")[0].split(". ",1)[1]
    f=dict(re.findall(r"- \*\*(.*?):\*\* (.*)",sec))
    es=re.findall(r"^\d+\. (.*)\n\s+- known: (.*)",sec,re.M)
    for i,(e,k) in enumerate(es): ev.append(dict(p=re.sub(r" \(.*","",title),f=f,n=i+1,e=e,known=es[i-1][1] if i else "nothing yet"))
pick=[x for x in ev if x["p"]=="The Leftover Bolt"]+[x for x in ev if x["p"] in("Hot Small Breather","Put the Moon Back") and x["n"]<=6]
assert len(pick)==24
A=[l.split("|") for l in (S/"persona-a/moves-7.txt").read_text(encoding="utf-8").splitlines() if l]
B=json.loads((S/"persona-b/moves.json").read_text(encoding="utf-8"))
C=[("show off","Make them admire it. They have not yet, and you cannot believe it.","[proud] / [excited] / [amazed], then [proud]"),
("summon","They must come and see or touch this, this second.","[excited] / [gasps], then [bossy]"),
("blame","Something or somebody did this on purpose. Name the culprit and your evidence.","[appalled] / [annoyed] / [disgusted], then [annoyed]"),
("defend","Somebody might call this a mistake. Prove that it is exactly right.","[proud] / [annoyed] / [happy]"),
("confide","Tell them in confidence, and say one thing too many.","[softly] / [worried], then [softly]"),
("recruit","Give them a job in this. You decided it for them.","[bossy] / [happy] / [excited]"),
("pester","You need one small answer about this from them, at once.","[curious] / [curious], then [annoyed]"),
("judge","This has shown you something wrong with humans. Be shocked at it.","[appalled] / [curious] / [disgusted]"),
("alarm","This is happening right now, and it is enormous.","[gasps] / [shout], then [worried] / [amazed]"),
("fond","Let slip how much you like it, or them, as plain fact.","[softly] / [happy]")]
def deck(ms):
    d=[]
    while len(d)<24:
        n=rng.sample(ms,len(ms))
        if d and n[0]==d[-1]: n.append(n.pop(0))
        d+=n
    return d[:24]
da,db,dc=deck(A),deck(list(B)),deck(C); jobs=[]
LEN=["About 12 words.","About 20 words.","About 20 words.","You get carried away: up to 30 words."]
for x,a,b,c in zip(pick,da,db,dc):
    jobs.append(("A",x,a[0],(S/"persona-a/system-7.txt").read_text(encoding="utf-8").strip(),f"<now>{x['e']}</now>\n<move>{a[1]}</move>\n<voice>{rng.choice(a[2].split(' / '))}</voice>"))
    size="Under 7 words." if b in("mutter","tender") else rng.choices(("Under 7 words.","About 12 words.","You get carried away: about 20 words, in small sentences that fall over each other, never more than 25."),(1,6,2))[0]
    turn=", then it turns" if "Under" not in size and rng.random()<.5 else " all the way"
    jobs.append(("B",x,b,(S/"persona-b/system.txt").read_text(encoding="utf-8").strip(),f"<now>{x['e']}</now>\n<move>{B[b][0]}</move>\n<voice>[{rng.choice(B[b][1].split())}]{turn}. {size}</voice>\n\nYour friend knows <now>. Don't tell it. Start with a word that is not in it. No \"a\", no \"the\"."))
    g=x["f"]
    jobs.append(("C",x,c[0],(here/sys.argv[2]).read_text(encoding="utf-8").strip(),f"<project>{x['p']}. {g.get('He says it is','')} {g.get('Why it matters','')}</project>\n<known>{x['known']}</known>\n<today>{x['e']}</today>\n<move>{c[1]}</move>\n<voice>{rng.choice(c[2].split(' / '))}. {rng.choice(LEN)}</voice>\n\nNo \"a\", no \"the\"."))
only=sys.argv[4] if len(sys.argv)>4 else "ABC"
jobs=[j for j in jobs if j[0] in only]
def w(j):
    try: return vb.tidy(vb.ask_openrouter(MODEL,j[3],j[4]),bank,400,3)
    except Exception as e: return f"FAILED {type(e).__name__}"
with ThreadPoolExecutor(8) as p: L=list(p.map(w,jobs))
rows=[dict(arm=j[0],project=j[1]["p"],n=j[1]["n"],event=j[1]["e"],move=j[2],line=l) for j,l in zip(jobs,L)]
(here/sys.argv[3]).write_text(json.dumps(rows,indent=1,ensure_ascii=False),encoding="utf-8")
last=None
for r in rows:
    k=(r["project"],r["n"])
    if k!=last: print(f"\n> {r['project']} {r['n']}"); last=k
    print(f"{r['arm']} ({r['move']}) {r['line']}")
