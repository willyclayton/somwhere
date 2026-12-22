"""Run from repo root with python data/export.py. Delete .cache/inputs to refresh."""
import csv
import hashlib
import io
import json
import math
import re
import subprocess
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import shapefile
import shapely as geo

cache = Path('.cache/inputs')
cache.mkdir(parents=True, exist_ok=True)
manifest = {}
census = 'https://www2.census.gov/'
gaz = census + 'geo/docs/maps-data/data/gazetteer/2023_Gazetteer/2023_Gaz_'
acs = census + 'programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/'
climate = 'https://www.ncei.noaa.gov/pub/data/cirs/climdiv/'
earth = 'https://naturalearth.s3.amazonaws.com/50m_'


def get(name, url):
    path = cache / name
    if not path.exists():
        print('Downloading', name, flush=True)
        with urlopen(url, timeout=150) as source:
            content = source.read()
            if not content or b'<html' in content[:200].lower():
                raise ValueError(url)
            path.write_bytes(content)
    manifest[name] = [url, hashlib.sha256(path.read_bytes()).hexdigest()]
    return str(path)


def dump(name, data):
    Path(name).write_text(json.dumps(data, separators=(',', ':'), allow_nan=False))


def metric(code):
    path = get(code+'.dat', acs+'acsdt5y2023-'+code+'.dat')
    rows = {}
    with open(path) as source:
        assert next(source).split('|')[1] == code.upper()+'_E001'
        for line in source:
            if line.startswith('0500000US'):
                key, value, *_ = line.split('|')
                rows[key[-5:]] = int(value) if value.isdigit() else None
    return rows


def normals(code):
    listing = Path(get('clim', climate)).read_text()
    url = climate + re.search('climdiv-norm-'+code+r'cy-v1\.0\.0-\d{8}', listing)[0]
    # NOAA's state codes are sequential in state-name order, except AK and DC.
    states = ('AL AZ AR CA CO CT DE FL GA ID IL IN IA KS KY LA ME MD MA MI MN '
              'MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT '
              'VT VA WA WV WI WY -- AK').split()
    result = {}
    for row in open(get(code, url)):
        if row[7:11] != '0010':  # 1991–2020
            continue
        values = [float(row[i:i+7]) for i in range(11, 95, 7)]
        if min(values) < (-60 if code != 'pcpn' else 0):
            continue
        key = states[int(row[:2])-1] + row[2:5]
        result[key] = values
    return result


def distance(x, y, airport):
    a, b = math.radians(float(airport['longitude_deg'])-x), math.radians(float(airport['latitude_deg']))
    c = math.radians(y)
    h = math.sin((b-c)/2)**2 + math.cos(c)*math.cos(b)*math.sin(a/2)**2
    return 7917.6 * math.asin(math.sqrt(h))


def feature(shape, props):
    return dict(type='Feature', geometry=geo.geometry.mapping(shape), properties=props)


def collection(features):
    return dict(type='FeatureCollection', features=features)


def main():
    air = get('air.csv', 'https://davidmegginson.github.io/ourairports-data/airports.csv')
    airports = [a for a in csv.DictReader(open(air)) if a['iso_country']=='US'
                and a['scheduled_service']=='yes' and a['type']=='large_airport']
    assert len(airports) > 50
    stats = {key:metric(table) for key,table in dict(pop='b01003',home='b25077',
             rent='b25064',income='b19013',minutes='b08013',workers='b08303').items()}
    high, low, wet = map(normals, ['tmax','tmin','pcpn'])
    counties = shapefile.Reader(get('cb.zip', census+'geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip'))
    shapes, rows, features = [], [], []
    for item in counties.iterShapeRecords():
        rec = item.record
        if int(rec.STATEFP)>56:
            continue
        key = rec.GEOID
        polygon = geo.geometry.shape(item.shape)
        center = polygon.centroid
        point = center if polygon.contains(center) else polygon.representative_point()
        x, y = round(point.x,5), round(point.y,5)
        miles, airport = min(((distance(x,y,a), a) for a in airports),key=lambda v:v[0])
        row = dict(id=key, name=rec.NAMELSAD, state=rec.STUSPS, region=rec.STATE_NAME,
                   x=x,y=y, airport=round(miles,1), hub=airport['name'], code=airport['iata_code'])
        row.update({k:v.get(key) for k,v in stats.items()})
        minutes, workers = row.pop('minutes'), row.pop('workers')
        row['commute'] = round(minutes/workers,1) if minutes and workers else None
        row['density'] = round(row['pop']*2589988.11/rec.ALAND,2)
        ck = rec.STUSPS+rec.COUNTYFP
        if ck in high and ck in low:
            row['high'], row['low'] = high[ck],low[ck]
            row['summer'] = round(sum(high[ck][5:8])/3,1)
            row['winter'] = round(sum(low[ck][-1:]+low[ck][:2])/3,1)
        if ck in wet:
            row['precip'] = round(sum(wet[ck]),1)
        shapes.append(polygon)
        rows.append(row)
        features.append(feature(polygon, dict(id=key)))
    assert len(set(r['id'] for r in rows))==len(rows)==3144
    for k in 'pop home rent income density commute summer winter precip airport'.split():
        n = sum(r.get(k) is not None for r in rows)
        print(k,n)
        assert n>3000
    print('Missing climate:',[r['id'] for r in rows if 'summer' not in r][:40])
    tree = geo.STRtree(shapes)
    search = []
    for name, kind in [('places','place'),('zip','zcta')]:
        with ZipFile(get(name+'.zip', gaz+kind+'_national.zip')) as z:
            lines = z.read(z.namelist()[0]).decode('latin1').splitlines()
            for line in lines[1:]:
                cols = line.strip().split('\t')
                x,y = float(cols[-1]),float(cols[-2])
                p = geo.Point(x,y)
                idx = tree.nearest(p)
                if p.distance(shapes[idx]) > .2 or (kind=='place' and cols[0]!=rows[idx]['state']):
                    continue
                title = cols[0] if kind=='zcta' else re.sub(r' (city|CDP|town|borough|village|municipality)$','',cols[3])
                search.append([title,rows[idx]['id'], round(x,4),round(y,4)])
    assert len(search)>60000
    backdrop = []
    clip = geo.box(-180,7,-46,78)
    for name,rel in [('world','cultural/ne_50m_admin_0_countries'), ('provinces','cultural/ne_50m_admin_1_states_provinces'),('lakes','physical/ne_50m_lakes')]:
        for item in shapefile.Reader(get(name+'.zip',earth+rel+'.zip')).iterShapeRecords():
            poly = geo.geometry.shape(item.shape)
            if not poly.intersects(clip) or (name=='world' and item.record.ADM0_A3 in ('USA','CAN')):
                continue
            if name=='provinces' and item.record.iso_a2 != 'CA' and item.record.name!='Alaska':
                continue
            shape = geo.make_valid(poly).intersection(clip).simplify(.015)
            if shape.area>.025:
                backdrop.append(feature(geo.orient_polygons(shape,exterior_cw=True),dict(water=name=='lakes')))
    dump('public/counties.json', rows)
    dump('public/search.json', search)
    dump('.cache/features.json',dict(counties=collection(features), base=collection(backdrop)))
    subprocess.run(['node','data/topology.mjs'], check=True)
    dump('data/manifest.json', manifest)


if __name__=='__main__':
    main()
