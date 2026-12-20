# Build shapes.json: one simplified SVG outline per country (ISO alpha-2), fitted to a 100-unit box.
import json, math, sys
geo, countries_path, out_path = sys.argv[1:4]
want = {c['iso2'].upper() for c in json.load(open(countries_path))}
feats = json.load(open(geo))['features']

def rings(geom):
    if geom['type'] == 'Polygon': return [geom['coordinates'][0]]
    return [p[0] for p in geom['coordinates']]

def area(r):
    return abs(sum(r[i][0]*r[i-1][1]-r[i-1][0]*r[i][1] for i in range(len(r))))/2

def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy) or 1e-9
    i, dmax = 0, 0
    for k in range(1, len(pts)-1):
        d = abs(dy*pts[k][0]-dx*pts[k][1]+b[0]*a[1]-b[1]*a[0])/L
        if d > dmax: i, dmax = k, d
    if dmax <= eps: return [a, b]
    return dp(pts[:i+1], eps)[:-1] + dp(pts[i:], eps)

out = {}
best = {}
for f in feats:
    p = f['properties']
    iso = p['ISO_A2_EH'] if p['ISO_A2'] in ('-99', None) else p['ISO_A2']
    if p.get('ADM0_A3') == 'TWN' or p.get('ISO_A3_EH') == 'TWN': iso = 'TW'
    if iso not in want: continue
    rs = [[list(pt) for pt in r] for r in rings(f['geometry'])]
    # Some codes are shared with small territories (AU with Ashmore and Cartier Islands): keep the biggest
    size = sum(area(r) for r in rs)
    if iso in best and best[iso] >= size: continue
    best[iso] = size
    # Countries that cross the date line (Russia, Fiji, Kiribati): move western points east
    lons = [pt[0] for r in rs for pt in r]
    if max(lons) - min(lons) > 180:
        for r in rs:
            for pt in r:
                if pt[0] < 0: pt[0] += 360
    # Keep pieces at least 1% of the largest, so tiny islets do not shrink the main shape (island nations keep their islands)
    big = max(area(r) for r in rs)
    keep = [r for r in rs if area(r) >= big*0.01] if len(rs) > 12 else rs
    # When one piece is most of the country, drop far-off pieces (overseas territories, remote islands), as atlases do
    main = max(rs, key=area)
    if big >= 0.5*sum(area(r) for r in rs):
        mx0, mx1 = min(x for x, y in main), max(x for x, y in main)
        my0, my1 = min(y for x, y in main), max(y for x, y in main)
        reach = 0.3*max(mx1-mx0, my1-my0)
        def near(r):
            gx = max(mx0-max(x for x, y in r), min(x for x, y in r)-mx1, 0)
            gy = max(my0-max(y for x, y in r), min(y for x, y in r)-my1, 0)
            return max(gx, gy) <= reach
        keep = [r for r in keep if near(r)]
    lat0 = sum(pt[1] for r in keep for pt in r)/sum(len(r) for r in keep)
    k = math.cos(math.radians(lat0))
    proj = [[(pt[0]*k, -pt[1]) for pt in r] for r in keep]
    xs = [x for r in proj for x, y in r]; ys = [y for r in proj for x, y in r]
    w, h = max(xs)-min(xs), max(ys)-min(ys); s = 100/max(w, h)
    ox, oy = (100-w*s)/2, (100-h*s)/2
    paths = []
    for r in proj:
        pts = [((x-min(xs))*s+ox, (y-min(ys))*s+oy) for x, y in r]
        half = len(pts)//2
        pts = dp(pts[:half+1], 0.45)[:-1] + dp(pts[half:], 0.45)
        if len(pts) < 3: continue
        paths.append('M' + 'L'.join(f'{x:.1f} {y:.1f}'.replace('.0 ', ' ') for x, y in pts) + 'Z')
    # Island nations spread over the ocean are specks at this size, so each island also gets a dot
    filled = sum(area([((x-min(xs))*s, (y-min(ys))*s) for x, y in r]) for r in proj)
    if filled < 150:
        R = 1.6
        for r in proj:
            cx = sum((x-min(xs))*s+ox for x, y in r)/len(r); cy = sum((y-min(ys))*s+oy for x, y in r)/len(r)
            paths.append(f'M{cx-R:.1f} {cy:.1f}a{R} {R} 0 1 0 {2*R:.1f} 0a{R} {R} 0 1 0 {-2*R:.1f} 0Z')
    out[iso.lower()] = ''.join(paths)
json.dump(out, open(out_path, 'w'), separators=(',', ':'))
print(len(out), 'of', len(want), 'missing:', sorted(want - {k.upper() for k in out}))
