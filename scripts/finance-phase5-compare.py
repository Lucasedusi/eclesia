"""Compare only local synthetic artifacts. No source rows printed."""
from collections import Counter
import json
from pathlib import Path
import re
from decimal import Decimal

from PIL import Image, ImageChops, ImageDraw
import pdfplumber
import pypdfium2 as pdfium

ROOT = Path("tmp")
before, after = ROOT / "before5", ROOT / "after5"
ref = json.loads((ROOT / "phase5-reference.json").read_text(), parse_float=Decimal)
money = re.compile(r"[-−]?\d[\d.]*,\d{2}")
def values(line):
    return [Decimal(s.replace("−", "-").replace(".", "").replace(",", ".")) for s in money.findall(line)]

def check(name, text):
    amounts = values(text)
    p = ref["periods"]
    if name in ("synthetic", "analytic"):
        return amounts[:4] == p["monthly"]
    if name in ("summary", "detail"):
        return amounts[:4] == p["day"]
    if name == "balances":
        return p["day"][-1] in amounts and len(amounts) >= 2
    if name == "informative":
        rows = [values(line) for line in text.splitlines() if len(values(line)) == 6]
        return [v[:3] + v[-1:] for v in rows] == [p["oct"], p["nov"]]
    if name == "category":
        return amounts[-1] == ref["category"]
    if name == "member-pdf":
        return amounts[:4] == ref["member"] and len(amounts[4:]) == len(ref["sheet"])
    if name.startswith("thermal"):
        return amounts[-1] == ref["receipt"] and re.search(r"às \d\d:\d\d",text) is not None
    if name == "ranking":
        rows = [values(line) for line in text.splitlines() if len(values(line)) == 5]
        return (Counter(tuple(a[:3]) for a in rows[:-1]) == Counter(map(tuple,ref["ranking"])) and
                rows[-1][:3] == list(map(sum,zip(*ref["ranking"]))))
    if name == "deliveries":
        m = re.search(r"Total: (\d+) congregações · Entregues: (\d+) · Não entregues: (\d+)",text)
        return bool(m and int(m[2]) == ref["deliveries"] and int(m[1]) == int(m[2])+int(m[3]) and
                    int(m[3]) == text.count("Não entregue —"))
    raise ValueError(name)

def render(path, i):
    doc = pdfium.PdfDocument(str(path))
    page = doc[i]
    img = page.render(scale=1.5).to_pil().convert("RGB")
    page.close()
    doc.close()
    return img

def pixels(image):
    r,g,b=image.split()
    return sum(ImageChops.lighter(ImageChops.lighter(r,g),b).histogram()[1:])

def words(page):
    ws = page.extract_words()
    # Mask only the prefix containing the changing issue ID and timestamp.
    start = next((w for w in ws if w["text"] in ("Emissão","Emitido") and w["top"] > page.height*.80),None)
    remove = []
    if start:
        for w in ws:
            if abs(w["top"]-start["top"]) < 2 and start["x0"] <= w["x0"] < page.width/2 and w["text"]!="Eklesias":
                remove.append(w)
                if re.fullmatch(r"\d\d:\d\d(:\d\d)?", w["text"]):
                    break
    return [(w["text"],round(w["x0"],2),round(w["top"],2),round(w["x1"],2),round(w["bottom"],2))
            for w in ws if w not in remove], remove

metrics = {}
contact = Image.new("RGB", (4*270,3*355), "white")
for j,f in enumerate(sorted(before.glob("*.pdf"))):
    g = after / f.name
    with pdfplumber.open(f) as a, pdfplumber.open(g) as b:
        assert len(a.pages) == len(b.pages)
        stat = dict(pages=len(a.pages),raw=0,masked=0,wordChanges=0,verified=True)
        metrics[f.stem] = stat
        for doc in [a,b]:
            stat["verified"] &= check(f.stem,"\n".join(p.extract_text() for p in doc.pages))
        for i,(left,right) in enumerate(zip(a.pages,b.pages)):
            assert (left.width,left.height) == (right.width,right.height)
            wa,ma=words(left)
            wb,mb=words(right)
            stat["wordChanges"] += len(set(wa)^set(wb))
            first,last=render(f,i),render(g,i)
            if not i:
                tile = last.copy()
                tile.thumbnail((260,330))
                x,y=j%4*270,j//4*355
                contact.paste(tile,(x,y))
                ImageDraw.Draw(contact).text((x,y+331),f.stem,fill="black")
            diff = ImageChops.difference(first,last)
            stat["raw"] += pixels(diff)
            for w in ma+mb:
                ImageDraw.Draw(diff).rectangle((1.5*w["x0"]-2,1.5*w["top"]-3,1.5*w["x1"]+2,1.5*w["bottom"]+3),fill="black")
            stat["masked"] += pixels(diff)
        print(f.stem,*stat.values())
contact.save(ROOT/"phase5-review.png")
(ROOT/"phase5-visual.json").write_text(json.dumps(metrics))
assert len(metrics)==12 and all(s["verified"] and not s["masked"] and not s["wordChanges"] for s in metrics.values())
