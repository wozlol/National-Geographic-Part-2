"""Rebuild every data file Country Explorer ships, in one command.

    python3 tools/build.py

Steps (each prints a line as it runs):
  1. Ask Wikidata for every sovereign state: name, code, capital, continent, population, languages, Wikipedia title.
  2. Download Natural Earth country borders (public domain) and turn each country into a small SVG outline.
  3. Write data/<code>.json, one small file per country, fetched only when someone looks that country up.
  4. Write the country list into index.html, so the page needs no data at all before a lookup.
  5. Stamp a new data version into script.js, so browsers fetch the new files.

Needs only Python 3. No keys, no accounts, no packages.
"""
import html, json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENT = "CountryExplorer-build/1.0 (static site data build)"
NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson"

# Sovereign states (Q3624078) that still exist, plus Denmark proper (Q35), which Wikidata files under the Kingdom of Denmark
QUERY = """
SELECT ?c ?cLabel ?iso ?article ?capLabel ?contLabel ?pop ?langLabel WHERE {
  { ?c wdt:P31 wd:Q3624078 . FILTER NOT EXISTS { ?c wdt:P576 ?end } } UNION { VALUES ?c { wd:Q35 } }
  ?c wdt:P297 ?iso .
  OPTIONAL { ?c wdt:P36 ?cap . }
  OPTIONAL { ?c wdt:P30 ?cont . }
  OPTIONAL { ?c wdt:P1082 ?pop . }
  OPTIONAL { ?c wdt:P37 ?lang . }
  OPTIONAL { ?article schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
"""

# The short name people expect to see, where Wikidata's label is the formal one
DISPLAY_NAMES = {
    "People's Republic of China": "China",
    "Kingdom of the Netherlands": "Netherlands",
    "Republic of Ireland": "Ireland",
    "Federated States of Micronesia": "Micronesia",
}


def step(text):
    print("step:", text, flush=True)


def fetch(url, data=None):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": AGENT, "Accept": "application/sparql-results+json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read()


# --- 1. Facts from Wikidata ------------------------------------------
def countries_from_wikidata():
    step("asking Wikidata for every sovereign state")
    body = urllib.parse.urlencode({"query": QUERY}).encode()
    rows = json.loads(fetch("https://query.wikidata.org/sparql", body))["results"]["bindings"]
    found = {}
    for b in rows:
        iso = b["iso"]["value"].lower()
        c = found.setdefault(iso, {"name": b["cLabel"]["value"], "iso2": iso, "capital": set(), "continent": set(), "population": 0, "languages": set(), "wiki": ""})
        if "capLabel" in b: c["capital"].add(b["capLabel"]["value"])
        if "contLabel" in b: c["continent"].add(b["contLabel"]["value"])
        if "langLabel" in b: c["languages"].add(b["langLabel"]["value"])
        if "pop" in b: c["population"] = max(c["population"], int(float(b["pop"]["value"])))
        if "article" in b: c["wiki"] = urllib.parse.unquote(b["article"]["value"].rsplit("/", 1)[1]).replace("_", " ")
    for c in found.values():
        for k in ("capital", "continent", "languages"):
            c[k] = sorted(c[k])
        # "Insular Oceania" beside "Oceania" says the same thing twice: keep the plain one
        c["continent"] = [x for x in c["continent"] if not any(x != y and x.endswith(" " + y) for y in c["continent"])]
    step(f"got {len(found)} countries")
    return found


# --- 2. Outlines from Natural Earth ----------------------------------
def ring_area(r):
    return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2


def simplify(pts, eps):
    """Douglas-Peucker: drop points that sit within eps of the line between their neighbours."""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    length = math.hypot(dx, dy) or 1e-9
    far, dmax = 0, 0
    for k in range(1, len(pts) - 1):
        d = abs(dy * pts[k][0] - dx * pts[k][1] + b[0] * a[1] - b[1] * a[0]) / length
        if d > dmax:
            far, dmax = k, d
    if dmax <= eps:
        return [a, b]
    return simplify(pts[:far + 1], eps)[:-1] + simplify(pts[far:], eps)


def outline(rings):
    """One country's border rings (lon, lat) to an SVG path fitted to a 100 by 100 box."""
    rings = [[list(p) for p in r] for r in rings]
    lons = [p[0] for r in rings for p in r]
    if max(lons) - min(lons) > 180:  # crosses the date line (Russia, Fiji, Kiribati): move western points east
        for r in rings:
            for p in r:
                if p[0] < 0:
                    p[0] += 360
    areas = [ring_area(r) for r in rings]
    big, total = max(areas), sum(areas)
    keep = [r for r, a in zip(rings, areas) if a >= big * 0.01] if len(rings) > 12 else rings
    main = rings[areas.index(big)]
    if big >= 0.5 * total:  # one piece is most of the country: drop far-off pieces (overseas territories), as atlases do
        x0, x1 = min(p[0] for p in main), max(p[0] for p in main)
        y0, y1 = min(p[1] for p in main), max(p[1] for p in main)
        reach = 0.3 * max(x1 - x0, y1 - y0)

        def near(r):
            gx = max(x0 - max(p[0] for p in r), min(p[0] for p in r) - x1, 0)
            gy = max(y0 - max(p[1] for p in r), min(p[1] for p in r) - y1, 0)
            return max(gx, gy) <= reach
        keep = [r for r in keep if near(r)]
    lat0 = sum(p[1] for r in keep for p in r) / sum(len(r) for r in keep)
    k = math.cos(math.radians(lat0))
    proj = [[(p[0] * k, -p[1]) for p in r] for r in keep]
    xs = [x for r in proj for x, y in r]
    ys = [y for r in proj for x, y in r]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    s = 100 / max(w, h)
    ox, oy = (100 - w * s) / 2, (100 - h * s) / 2
    fit = [[((x - min(xs)) * s + ox, (y - min(ys)) * s + oy) for x, y in r] for r in proj]
    paths = []
    for pts in fit:
        half = len(pts) // 2
        pts = simplify(pts[:half + 1], 0.45)[:-1] + simplify(pts[half:], 0.45)
        if len(pts) >= 3:
            paths.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + "Z")
    if sum(ring_area(r) for r in fit) < 150:  # island nations spread over the ocean: a dot on each island so they show
        rad = 1.6
        for pts in fit:
            cx, cy = sum(x for x, y in pts) / len(pts), sum(y for x, y in pts) / len(pts)
            paths.append(f"M{cx - rad:.1f} {cy:.1f}a{rad} {rad} 0 1 0 {2 * rad:.1f} 0a{rad} {rad} 0 1 0 {-2 * rad:.1f} 0Z")
    return "".join(paths).replace(".0 ", " ").replace(".0L", "L").replace(".0Z", "Z")


def outlines_from_natural_earth(wanted):
    step("downloading Natural Earth country borders")
    feats = json.loads(fetch(NE_URL))["features"]
    best = {}
    for f in feats:
        p = f["properties"]
        iso = (p["ISO_A2_EH"] if p["ISO_A2"] in ("-99", None) else p["ISO_A2"]).lower()
        if "TWN" in (p.get("ADM0_A3"), p.get("ISO_A3_EH")):
            iso = "tw"
        if iso not in wanted:
            continue
        g = f["geometry"]
        rings = [g["coordinates"][0]] if g["type"] == "Polygon" else [poly[0] for poly in g["coordinates"]]
        size = sum(ring_area(r) for r in rings)
        if iso not in best or size > best[iso][0]:  # codes shared with small territories (AU and Ashmore Islands): keep the biggest
            best[iso] = (size, rings)
    step(f"drawing {len(best)} outlines")
    return {iso: outline(rings) for iso, (size, rings) in best.items()}


# --- 3 and 4. Write the files ----------------------------------------
def main():
    countries = countries_from_wikidata()
    shapes = outlines_from_natural_earth(set(countries))

    step("writing one data file per country")
    out_dir = os.path.join(ROOT, "data")
    os.makedirs(out_dir, exist_ok=True)
    for old in os.listdir(out_dir):
        if old.endswith(".json"):
            os.remove(os.path.join(out_dir, old))
    for iso, c in countries.items():
        record = {k: c[k] for k in ("capital", "continent", "population", "languages")}
        record["shape"] = shapes.get(iso, "")
        with open(os.path.join(out_dir, iso + ".json"), "w", encoding="utf-8") as fh:
            json.dump(record, fh, ensure_ascii=False, separators=(",", ":"))

    step("writing the country list into index.html")
    options = []
    for c in sorted(countries.values(), key=lambda c: DISPLAY_NAMES.get(c["name"], c["name"])):
        shown = DISPLAY_NAMES.get(c["name"], c["name"])
        extra = f' data-full="{html.escape(c["name"])}"' if shown != c["name"] else ""
        extra += f' data-wiki="{html.escape(c["wiki"])}"' if c["wiki"] != shown else ""
        options.append(f'<option value="{html.escape(shown)}" data-c="{c["iso2"]}"{extra}></option>')
    page = os.path.join(ROOT, "index.html")
    text = open(page, encoding="utf-8").read()
    text, n = re.subn(r'<datalist id="countryList">.*?</datalist>', lambda m: '<datalist id="countryList">' + "".join(options) + "</datalist>", text, flags=re.S)
    if n != 1:
        sys.exit("index.html has no countryList datalist")
    open(page, "w", encoding="utf-8").write(text)

    step("stamping a new data version into script.js, so browsers fetch the new files")
    version = time.strftime("%Y%m%d%H%M")
    script = os.path.join(ROOT, "script.js")
    code = open(script, encoding="utf-8").read()
    code, n = re.subn(r'const DATA_VERSION = "[^"]*";', f'const DATA_VERSION = "{version}";', code)
    if n != 1:
        sys.exit("script.js has no DATA_VERSION line")
    open(script, "w", encoding="utf-8").write(code)

    missing = sorted(i for i in countries if not shapes.get(i))
    step(f"done: {len(countries)} countries, outlines missing for {missing or 'none'}")


if __name__ == "__main__":
    main()
