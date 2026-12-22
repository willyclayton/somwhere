"""Build local scorecard inputs. Run after export.py in the repository root."""

import csv
import io
import json
import re
import sys
import gzip
from PIL import Image
import tarfile
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import openpyxl
import shapefile
import shapely as geo
from scipy.spatial import cKDTree
from export import cache, get, dump, acs, manifest

csv.field_size_limit(sys.maxsize)
SOURCES = json.loads(Path("data/sources.json").read_text())
SOURCES["b08301.dat"] = acs + "acsdt5y2023-b08301.dat"
for file, url in SOURCES.items():
    get(file, url)


def zipped(name, member=None, encoding="utf-8-sig"):
    with ZipFile(cache / name) as z:
        with z.open(member or z.namelist()[0]) as f:
            yield from csv.DictReader(
                io.TextIOWrapper(f, encoding=encoding, newline="")
            )


def local_acs():
    out = defaultdict(dict)
    for table, fields in [
        ("b01003", {"pop": 1}),
        ("b25077", {"home": 1}),
        ("b25064", {"rent": 1}),
        ("b19013", {"income": 1}),
        ("b08013", {"minutes": 1}),
        ("b08303", {"workers": 1}),
        ("b25035", {"vintage": 1}),
        ("b08301", {"total": 1, "riders": 10, "walkers": 19}),
    ]:
        with open(cache / (table + ".dat")) as f:
            columns = next(f).strip().split("|")
            indexes = {
                k: columns.index(table.upper() + f"_E{i:03}") for k, i in fields.items()
            }
            for line in f:
                prefix = {"1600000US": "t", "860Z200US": "z", "0500000US": ""}.get(
                    line[:9]
                )
                if prefix is None:
                    continue
                values = line.rstrip().split("|")
                key = prefix + values[0][9:]
                for k, i in indexes.items():
                    if values[i].isdigit():
                        out[key][k] = int(values[i])
    return out


def gazetteer():
    # Preserve export.py order, including its filters for states and territories.
    ids = {}
    for file in ["places.zip", "zip.zip"]:
        with ZipFile(cache / file) as z:
            for raw in z.read(z.namelist()[0]).decode("latin1").splitlines()[1:]:
                cols = raw.strip().split("\t")
                x, y = round(float(cols[-1]), 4), round(float(cols[-2]), 4)
                if file == "places.zip":
                    title = re.sub(
                        r" (city|CDP|town|borough|village|municipality)$", "", cols[3]
                    )
                    ids[title, x, y] = ("t" + cols[1], int(cols[6]))
                else:
                    ids[cols[0], x, y] = ("z" + cols[0], int(cols[1]))
    return ids


def points(xy):
    x, y = np.radians(np.asarray(xy, dtype=float)).T
    return np.column_stack((np.cos(x) * np.cos(y), np.sin(x) * np.cos(y), np.sin(y)))


def distances(queries, sites, k=1):
    chord, idx = cKDTree(points(sites)).query(queries, k=k)
    return 7917.6 * np.arcsin(chord / 2), idx


def stations():
    # NOAA monthly climate normals. Keep only complete annual series.
    temps = []
    snow = []
    with tarfile.open(cache / "norm.tar.gz", "r|gz") as tf:
        for part in tf:
            if not part.name.startswith("US"):
                continue
            records = list(
                csv.DictReader(
                    io.TextIOWrapper(io.BytesIO(tf.extractfile(part).read()))
                )
            )
            if len(records) != 12:
                continue
            row = records[0]
            base = [float(row["LONGITUDE"]), float(row["LATITUDE"]), row["STATION"]]

            def total(name):
                try:
                    values = [float(r["MLY-" + name]) for r in records]
                except (ValueError, KeyError):
                    return None
                return round(sum(values), 1) if min(values) >= 0 else None

            freeze = total("TMIN-AVGNDS-LSTH032")
            mild = total("TMAX-AVGNDS-GRTH060")
            hot = total("TMAX-AVGNDS-GRTH090")
            snowfall = total("SNOW-NORMAL")
            if snowfall is not None:
                snow.append([*base, snowfall])
            if (
                None not in [freeze, mild, hot]
                and 0 <= mild - hot <= 366
                and freeze <= 366
            ):
                temps.append([*base, round(freeze), round(mild - hot)])
    return temps, snow


def recreation():
    groups = {
        "Hiking": [14, 100036],
        "Biking": [5, 100002],
        "Paddling": [105, 100007, 100008, 100014],
        "Climbing": [7, 100040, 100041],
        "Camping": [9, 100010],
        "Fishing": [11],
        "Boating": [6, 100000, 100037],
        "Swimming": [34, 106, 100049],
        "Skiing": [100020, 100054, 100055],
        "Wildlife viewing": [26, 100017],
        "Horseback riding": [15],
        "Rafting": [100032, 100034],
        "Snowsports": [22, 43, 100046, 100053],
        "Surfing": [100016],
        "Diving": [107, 108, 100038],
    }
    ids = {str(v): 1 << i for i, vs in enumerate(groups.values()) for v in vs}
    flags = defaultdict(int)
    for row in zipped("ridb.zip", "EntityActivities_API_v1.csv"):
        kind = row["EntityType"]
        if kind not in ["Facility", "Campground", "Rec Area"]:
            continue
        flags[kind == "Rec Area", row["EntityID"]] |= ids.get(row["ActivityID"], 0)
    sites = []
    for kind in ["Facility", "RecArea"]:
        for row in zipped(
            "ridb.zip",
            ("Facilities" if kind == "Facility" else "RecAreas") + "_API_v1.csv",
        ):
            mask = flags[kind == "RecArea", row[kind + "ID"]]
            if not mask or row["Enabled"] == "false":
                continue
            try:
                x, y = float(row[kind + "Longitude"]), float(row[kind + "Latitude"])
            except (ValueError, TypeError):
                continue
            if not (-180 <= x <= 180 and 17 < y < 73):
                continue
            sites.append((x, y, mask))
    print("RIDB sites", len(sites))
    return list(groups), sites


def terrain():
    # ETOPO 2022 cell-centred grid. Compare the local high to the
    # lowest land within roughly 10 km to exclude low-relief names.
    Image.MAX_IMAGE_PIXELS = 234000000
    with Image.open(cache / "earth.tif") as im:
        assert im.size == (21600, 10800)
        grid = np.asarray(im.crop((0, 780, 8200, 4450)))
    peaks = []
    beaches = []
    with ZipFile(cache / "gnis.zip") as z:
        for line in z.open(z.namelist()[0]):
            if b"|Summit|" not in line and b"|Beach|" not in line:
                continue
            cols = line.decode().split("|")
            if not cols[16] or not cols[15]:
                continue
            xy = [float(cols[16]), float(cols[15])]
            if cols[2] == "Beach":
                beaches.append(xy)
            elif re.search(r"\b(Mount|Mountain|Peak|Mountains|Peaks)\b", cols[1]):
                if "(historical)" in cols[1]:
                    continue
                lon, lat = xy
                j, i = int((90 - lat) * 60) - 780, int((lon + 180) * 60)
                if i < 8 or j < 8 or i >= grid.shape[1] - 8 or j >= grid.shape[0] - 8:
                    continue
                top = grid[j - 1 : j + 2, i - 1 : i + 2].max()
                base = max(0, grid[j - 5 : j + 6, i - 6 : i + 7].min())
                if top - base >= 300:
                    peaks.append([*xy, cols[1]])
    return peaks, beaches


def urban_transit(xy):
    def sheet(file):
        return openpyxl.load_workbook(
            cache / file, read_only=True, data_only=True
        ).active.values

    agencies = {
        r[1]: (str(int(r[29])).zfill(5), r[32])
        for r in sheet("agencies.xlsx")
        if isinstance(r[29], (int, float)) and r[32]
    }
    services = defaultdict(dict)
    for row in sheet("ntd.xlsx"):
        if row[1] not in agencies or row[6] not in (
            "MB",
            "RB",
            "TB",
            "LR",
            "HR",
            "SR",
            "CR",
            "YR",
            "MG",
            "FB",
        ):
            continue
        if not row[8].startswith("Average Typical") or not row[20]:
            continue
        services[row[1], row[6], row[7]][row[8].split()[-1]] = (row[10], row[20])
    area = Counter()
    for (agency, mode, tos), service in services.items():
        if not all(k in service for k in ["Weekday", "Saturday", "Sunday"]):
            continue
        end = service["Weekday"][0]
        if not hasattr(end, "hour") or (4 < end.hour < 22):
            continue
        code, pop = agencies[agency]
        area[code] += min(service["Saturday"][1], service["Sunday"][1]) * 10000 / pop
    polys = []
    stats = []
    for f in shapefile.Reader(str(cache / "uac2.zip")).iterShapeRecords():
        code = f.record.UACE20
        if area[code] > 0:
            polys.append(geo.geometry.shape(f.shape))
            stats.append(round(area[code], 2))
    print("Late & weekend areas", len(stats))
    assert len(stats) > 40
    a, b = geo.STRtree(polys).query(geo.points(xy), predicate="within")
    return dict(zip(a, np.array(stats)[b]))


def airports():
    counts = Counter()
    for r in zipped("ontime.zip", encoding="latin1"):
        if float(r["Cancelled"] or 0) == 0 and float(r["Diverted"] or 0) == 0:
            counts[r["Origin"], r["Dest"]] += 1
    dest = defaultdict(set)
    for (src, end), n in counts.items():
        if n >= 4:
            dest[src].add(end)
    sites = []
    for row in csv.DictReader(open(cache / "air.csv")):
        if row["iso_country"] != "US" or row["scheduled_service"] != "yes":
            continue
        code = row["iata_code"]
        if code == "DJT" and row["ident"] == "KPBI":
            code = "PBI"
        if not dest[code] and row["type"] != "large_airport":
            continue
        sites.append(
            [
                float(row["longitude_deg"]),
                float(row["latitude_deg"]),
                code,
                row["name"],
                row["type"] == "large_airport",
            ]
        )
    print("Airports", len(sites))
    assert len(dest["ATL"]) > 100
    return sorted(sites, key=lambda p: not p[4]), dest


def business():
    stats = defaultdict(Counter)
    for r in zipped("cbp.zip"):
        group = {
            "7225//": "food",
            "7224//": "food",
            "813410": "clubs",
            "713940": "clubs",
        }.get(r["naics"])
        if group:
            stats[r["fipstate"] + r["fipscty"]][group] += int(r["est"])
    return stats


def main():
    counties = json.loads(Path("public/counties.json").read_text())
    county = {p["id"]: p for p in counties}
    search = json.loads(Path("public/search.json").read_text())
    geoids = gazetteer()
    acsdata = local_acs()
    rows = []
    for p in counties:
        rows.append([p["id"], p["id"], p["x"], p["y"], None])
    for name, parent, x, y in search:
        key, area = geoids[name, x, y]
        rows.append([key, parent, x, y, area])
    assert len(set(r[0] for r in rows)) == len(rows)
    xy = [r[2:4] for r in rows]
    q = points(xy)
    print("local", len(rows))
    # Orient suburbs and ZIP areas without treating them as city boundaries.
    cities = [
        r
        for r in rows
        if r[0].startswith("t") and acsdata[r[0]].get("pop", 0) >= 100000
    ]
    # Use the largest city within 25 miles for local context. Otherwise
    # fall back to the nearest city within 60 miles.
    city_xy = [r[2:4] for r in cities]
    city_dist, city_idx = distances(q, city_xy)
    city_points = points(city_xy)
    for i, choices in enumerate(
        cKDTree(city_points).query_ball_point(q, 2 * np.sin(25 / 7917.6))
    ):
        if choices:
            j = max(choices, key=lambda j: acsdata[cities[j][0]]["pop"])
            city_idx[i] = j
            city_dist[i] = 7917.6 * np.arcsin(np.linalg.norm(q[i] - city_points[j]) / 2)
    temps, snow = stations()
    print("weather", len(temps), len(snow))
    td, ti = distances(q, [v[:2] for v in temps])
    sd, si = distances(q, [v[:2] for v in snow])
    service = urban_transit(xy)
    business_counts = business()
    votes = {
        r[0]: round(100 * r[24] / (r[24] + r[12]), 1)
        for r in openpyxl.load_workbook(
            cache / "fec.xlsx", data_only=True
        ).active.values
        if isinstance(r[24], int) and isinstance(r[12], int) and len(str(r[0])) == 2
    }
    print("votes", len(votes))
    sports = list(csv.reader(open("data/sports.csv")))[1:]
    activities, sites = recreation()
    peaks, beaches = terrain()
    print("terrain", len(peaks), len(beaches))
    md, mi = distances(q, [v[:2] for v in peaks])
    water = [v[:2] for v in sites if v[2] & 196] + beaches
    wd, _ = distances(q, water)
    air, dest = airports()
    ad, ai = distances(q, [v[:2] for v in air if v[4]])

    def within(v, radius):
        return cKDTree(points(v)).query_ball_point(q, 2 * np.sin(radius / 7917.6))

    games = within([[p[2], p[1]] for p in sports], 50)
    fields = within([v[:2] for v in sites], 40)
    terminals = within([v[:2] for v in air], 45)
    local = []
    for i, (key, parent, x, y, area) in enumerate(rows):
        a = acsdata[key]
        pop = a.get("pop")

        def share(name):
            if a.get("total") and name in a:
                return round(100 * a[name] / a["total"], 1)

        outdoor = 0
        for j in fields[i]:
            outdoor |= sites[j][2]
        hubs = [air[j][2] for j in terminals[i] if dest[air[j][2]]]
        flights = len(set().union(*(dest[k] for k in hubs)))
        weather = temps[ti[i]] if td[i] <= 50 else None
        snowpoint = snow[si[i]] if sd[i] <= 50 else None
        c = county[parent]

        def rate(name):
            if c["pop"] and parent in business_counts:
                return round(business_counts[parent][name] * 10000 / c["pop"], 1)

        local.append(
            [
                key,
                pop,
                a.get("home"),
                a.get("rent"),
                a.get("income"),
                round(pop * 2589988.11 / area, 2) if area and pop is not None else None,
                (
                    round(a["minutes"] / a["workers"], 1)
                    if a.get("workers") and a.get("minutes")
                    else None
                ),
                share("riders"),
                share("walkers"),
                service.get(i),
                a.get("vintage"),
                votes.get(c["state"]),
                rate("food"),
                rate("clubs"),
                round(ad[i], 1),
                int(ai[i]),
                flights,
                hubs,
                weather[3] if weather else None,
                weather[4] if weather else None,
                snowpoint[3] if snowpoint else None,
                round(td[i], 1),
                round(sd[i], 1),
                outdoor,
                round(md[i], 1),
                peaks[mi[i]][2],
                round(wd[i], 1),
                games[i],
                (
                    [cities[city_idx[i]][0], round(city_dist[i], 1)]
                    if 0 < city_dist[i] <= 60
                    else None
                ),
            ]
        )
    assert len(votes) == 51
    assert len(counties) == 3144 and len(cities) > 250
    assert sum(r[1] is not None for r in local) > 0.95 * len(local)
    assert all(
        (r[7] is None or 0 <= r[7] <= 100) and (r[19] is None or 0 <= r[19] <= 366)
        for r in local
    )
    assert len(local) == len(search) + len(counties) and all(
        len(r) == 29 for r in local
    )
    assert len(peaks) > 5000 and len(sites) > 8000
    payload = dict(
        air=[[v[2], v[3]] for v in air],
        sports=sports,
        activities=activities,
        rows=local,
    )
    Path("public/places.bin").write_bytes(
        gzip.compress(
            json.dumps(payload, allow_nan=False, separators=(",", ":")).encode(),
            compresslevel=6,
            mtime=0,
        )
    )
    dump("data/lifestyle-manifest.json", manifest)


if __name__ == "__main__":
    main()
