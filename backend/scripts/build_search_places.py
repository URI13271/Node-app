"""검색 전용 장소(search_places.json) 만들기. 이름 있는 캠퍼스 건물을 검색에 나오게 한다 (DB 필요 없음).

사용법 (backend 디렉터리에서):
    python -m scripts.build_search_places scripts/seeds/gnu-gajwa

입력
- osm/extra_osm.json : Overpass 로 받은 캠퍼스 OSM (건물 way 에 name 과 geometry 가 있음)
- buildings.geojson   : 시연 장소 주변 건물. extra_osm 에 없는 이름 있는 건물을 보탠다
- places.json         : 시연 장소. 같은 이름의 건물은 검색 전용으로 다시 만들지 않는다

출력: search_places.json
- 장소 하나 = 이름 하나. 같은 이름의 건물 조각이 여럿이면 모두 그 장소의 목적 건물(is_target)로 넣는다
- 위치(location)는 가장 큰 조각 안쪽의 한 점 (representative_point, 건물 밖으로 나가지 않음)
- key 는 가장 큰 조각의 OSM way id 로 만든다 (다시 만들어도 바뀌지 않음 → 장소 id 유지)
- 입구, 주차장, 도보 경로는 없다. 화면은 "위치만 제공, 경로 준비 중"으로 보여 준다
- load_seed 가 is_featured = false 로 적재한다 (홈 추천 장소에는 나오지 않고 검색에만 나옴)
"""
import hashlib
import json
import sys
from pathlib import Path

from shapely.geometry import Polygon, mapping, shape

ADDRESS = "경상남도 진주시 진주대로 501 경상국립대학교 가좌캠퍼스"
DESCRIPTION = "건물 위치만 제공합니다. 입구, 주차장, 도보 경로 안내는 준비 중입니다."
# 학교 전체를 가리키는 이름이라 건물 하나로 검색되면 헷갈린다
SKIP_NAMES = {"Gyongsang National University", "Gyeongsang National University"}
COORD_DECIMALS = 7


def _round(geom: dict) -> dict:
    def r(c):
        return [r(x) for x in c] if isinstance(c[0], list | tuple) else [round(c[0], COORD_DECIMALS), round(c[1], COORD_DECIMALS)]
    return {"type": geom["type"], "coordinates": r(geom["coordinates"])}


def osm_buildings(seed_dir: Path) -> list[dict]:
    """extra_osm.json 의 이름 있는 건물 way → [{name, osm_id, polygon}]"""
    elements = json.loads((seed_dir / "osm" / "extra_osm.json").read_text(encoding="utf-8"))["elements"]
    out = []
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] != "way" or not tags.get("building") or not tags.get("name") or len(e.get("geometry", [])) < 4:
            continue
        poly = Polygon([(p["lon"], p["lat"]) for p in e["geometry"]])
        if poly.is_valid and poly.area > 0:
            out.append({"name": tags.get("name:ko") or tags["name"], "osm_id": e["id"], "polygon": poly, "source": "osm"})
    return out


def seed_buildings(seed_dir: Path) -> list[dict]:
    """buildings.geojson 의 이름 있는 건물 (OSM way id 가 없을 수 있다)"""
    features = json.loads((seed_dir / "buildings.geojson").read_text(encoding="utf-8"))["features"]
    out = []
    for f in features:
        name = (f["properties"].get("name") or "").strip()
        if name and f["geometry"]["type"] == "Polygon":
            pr = f["properties"]
            out.append({"name": name, "osm_id": pr.get("osm_id"), "polygon": shape(f["geometry"]), "source": pr.get("source", "osm"),
                        "height_m": pr.get("height_m"), "floor_count": pr.get("floor_count")})
    return out


def build(seed_dir: Path) -> list[dict]:
    featured = {p["name"] for p in json.loads((seed_dir / "places.json").read_text(encoding="utf-8"))}
    osm = osm_buildings(seed_dir)
    osm_names = {b["name"] for b in osm}
    extra = [b for b in seed_buildings(seed_dir) if b["name"] not in osm_names]  # extra_osm 에 없는 이름만 보탠다
    groups: dict[str, list[dict]] = {}
    for b in osm + extra:
        if b["name"] in SKIP_NAMES or b["name"] in featured:
            continue
        groups.setdefault(b["name"], []).append(b)

    places = []
    for name, parts in sorted(groups.items()):
        parts.sort(key=lambda b: b["polygon"].area, reverse=True)
        main = parts[0]
        pt = main["polygon"].representative_point()
        # OSM way id 가 없으면(buildings.geojson 출처) 이름으로 key 를 만든다. 파일 순서가 바뀌어도 같은 key
        key_id = main["osm_id"] or "n" + hashlib.sha1(name.encode("utf-8")).hexdigest()[:10]
        places.append({
            "key": f"gnu-bldg-{key_id}",
            "name": name,
            "category": "campus",
            "address": ADDRESS,
            "location": {"type": "Point", "coordinates": [round(pt.x, COORD_DECIMALS), round(pt.y, COORD_DECIMALS)]},
            "description": DESCRIPTION,
            "buildings": [{"geometry": _round(mapping(b["polygon"])), "source": b["source"], "osm_id": b["osm_id"],
                           "height_m": b.get("height_m"), "floor_count": b.get("floor_count")} for b in parts],
        })
    return places


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("사용법: python -m scripts.build_search_places <seed_dir>")
        return 2
    seed_dir = Path(argv[1])
    places = build(seed_dir)
    out = seed_dir / "search_places.json"
    out.write_text(json.dumps(places, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"[완료] {out}  {len(places)}곳")
    for p in places:
        print(f"  {p['key']:<22} {p['name']}  (건물 {len(p['buildings'])}동)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
