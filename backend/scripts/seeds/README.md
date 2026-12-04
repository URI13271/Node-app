# 시드 데이터

지역마다 폴더 하나를 둔다. MVP 시연 데이터는 `gnu-gajwa/` (경상국립대학교 가좌캠퍼스) 하나다. 출처와 검사 결과는 그 폴더의 `README.md` 를 본다.

| 파일 | 내용 |
|---|---|
| `places.json` | 시연 장소 (홈 추천 장소) |
| `search_places.json` | 검색 전용 장소 (위치와 목적 건물만). `scripts/build_search_places.py` 가 만든다 |
| `buildings.geojson` | 건물 바닥, 층수, 높이 |
| `entrances.geojson` | 입구 |
| `parking_lots.geojson` | 주차장 |
| `landmarks.geojson` | 랜드마크 |
| `walk_routes.geojson` | 도보 경로 선 |
| `walk_route_steps.json` | 단계 문장, 지점, 카메라 |
| `osm/walk_network.json`, `osm/buildings_osm.json`, `osm/manual_crossings.json` | 경로 생성용 원본 |
| `osm/extra_osm.json`, `osm/building_register.json`, `public_crosswalks.json` | 시드 검사, 층수 채우기에 쓴 원본 (OSM 태그, 건축물대장, 공공데이터 횡단보도) |
| `verify_report.md`, `floors_report.md` | `scripts/verify_seed.py`, `scripts/fill_floors.py` 가 쓴 검사 결과 |
