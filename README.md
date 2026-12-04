# 마중길 (majunggil)

외곽 여행지에서 **주차장부터 목적 건물 입구까지** 3D 지도로 길을 안내하는 웹앱 MVP다. 시연 지역은 경상국립대학교 가좌캠퍼스다.

여행객은 장소를 검색하고, 외부 내비 앱으로 주차장까지 간 뒤, 돌아와서 주차장에서 입구까지 단계별 3D 안내를 받는다. 관리자는 도보 경로의 단계 문장과 카메라 시점을 웹에서 고친다.

| 기능 | 내용 |
|---|---|
| F-01 검색 | 홈 추천 장소, 캠퍼스 건물 검색 |
| F-02, F-05 3D 안내 | 저장된 시점으로 이동, 단계 카드, 지나온 구간 표시, 도착 |
| F-03 상세 | 장소 정보, 입구와 주차장(색과 모양으로 구분), 목적 건물 강조 |
| F-04 내비 연결, 도착 판정 | 카카오맵, 네이버지도, 티맵 링크. 돌아오면 위치로 도착 판정, 위치 없이도 진행 가능 |
| F-06 관리자 | 단계 문장과 카메라 편집, 전체 저장(PUT)과 한 단계 저장(PATCH), 동시 수정 409 |

## 폴더

```
majunggil/
├─ backend/            FastAPI (api → services → repositories, domain 은 순수 규칙)
│  ├─ migrations/      001~004 SQL (scripts/migrate.py 가 순서대로 적용)
│  ├─ scripts/         마이그레이션, 시드 적재, 도보 경로와 단계 문장 생성, 시드 검사
│  │  └─ seeds/gnu-gajwa/   가좌캠퍼스 시연 데이터 (README.md 에 출처와 검사 결과)
│  └─ tests/           unit (DB 없음), integration (PostGIS 필요)
├─ frontend/           HTML + CSS + JavaScript (빌드 없음, MapLibre 는 vendor/). 백엔드가 같은 주소로 내보낸다
├─ .github/workflows/  CI: ruff, pytest, node --test, PostGIS 통합 테스트
├─ infra/db-init/      DB 첫 기동 SQL (앱 계정, UTC)
├─ docs/               구조도(diagrams), 화면 캡처(screens)
└─ docker-compose.yml  majunggil-db (PostGIS), majunggil-api
```

## 실행

### Docker 로 한 번에

```bash
docker compose up -d --build
docker compose exec majunggil-api python -m scripts.migrate up
docker compose exec majunggil-api python -m scripts.load_seed scripts/seeds/gnu-gajwa
```

http://localhost:8000 을 연다. 관리자 키 기본값은 `docker-compose.yml` 의 `ADMIN_KEY` 다. 바꾸려면 맨 위 폴더 `.env` 에 `ADMIN_KEY=...` 를 넣는다.

### 로컬 Python 으로 (개발할 때)

DB 는 Docker 로 띄우고 API 만 로컬에서 돌린다. Python 은 3.12 를 쓴다 (`backend/.python-version`, Dockerfile 과 같음). 3.14 는 pydantic-core 설치 파일이 없어 설치가 실패할 수 있다.

```bash
docker compose up -d majunggil-db
cd backend
py -3.12 -m venv .venv          # uv 가 있으면: uv venv -p 3.12 .venv
.venv\Scripts\activate           # macOS, Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env           # 값 채우기 (아래 "환경 변수")
python -m scripts.migrate up
python -m scripts.load_seed scripts/seeds/gnu-gajwa
uvicorn app.main:app --reload --port 8000
```

| 주소 | 내용 |
|---|---|
| http://localhost:8000 | 화면 (홈 `/`, 상세 `/place?id=`, 3D 안내 `/guide?id=`, 관리자 `/admin`, 소개 `/about`) |
| http://localhost:8000/docs | API 문서 (Swagger). 관리자 API 는 Authorize 에 키를 넣는다 |
| http://localhost:8000/health | 상태. DB 가 꺼져 있으면 503 |

화면 파일을 고치면 새로고침만 하면 된다. 옛 화면이 남아 보이면 `frontend/README.md` "앱으로 설치" 를 본다.

### 환경 변수 (`backend/.env`)

| 이름 | 내용 |
|---|---|
| `DATABASE_URL` | 앱 계정(`majunggil_app`, DDL 권한 없음) 접속 주소 |
| `MIGRATION_DATABASE_URL` | 소유자 계정(`majunggil_owner`) 접속 주소. 마이그레이션, 시드 적재에만 쓴다 |
| `ADMIN_KEY` | 관리자 키. 비어 있으면 관리자 API 가 항상 401. 운영(`ENV=prod`)에서는 32자 이상이어야 시작한다 |
| `ENV` | `local` 또는 `prod`. CSP 기본 동작이 달라진다 |
| `CSP_MODE` | 비우면 ENV 로 정함 (local → report-only, prod → enforce) |
| `ALLOWED_ORIGINS` | 다른 도메인에서 API 를 부를 때만. 같은 주소로 배포하면 비운다 |

`.env` 와 실제 키 값은 저장소에 올리지 않는다. `.env.example` 에는 이름만 둔다.

## API

| 메서드, 경로 | 내용 |
|---|---|
| `GET /api/v1/places` | 장소 목록, 검색 (`q`). 검색어가 없으면 홈 추천 장소 |
| `GET /api/v1/places/{id}` | 장소 상세 (입구, 주차장, 랜드마크, 카메라) |
| `GET /api/v1/places/{id}/buildings` | 주변 건물 (GeoJSON, 2.5D 높이) |
| `GET /api/v1/places/{id}/walk-routes` | 주차장에서 입구까지 도보 경로와 단계 (ETag, 304) |
| `GET /api/v1/admin/me` | 관리자 키 확인 |
| `PUT /api/v1/admin/walk-routes/{id}/steps` | 단계 전체 저장 (`expected_updated_at` 이 다르면 409) |
| `PATCH /api/v1/admin/walk-route-steps/{id}` | 한 단계 저장 |
| `GET, HEAD /health` | 서버와 DB 상태 |

모든 오류는 `{"error": {code, message, request_id, timestamp, details}}` 한 가지 모양이다. 자세한 형식은 API 명세서 v1.3 을 본다.

## 테스트

```bash
cd backend
ruff check app scripts tests
pytest                       # DB 없이: 147개 통과, 통합 테스트 113개는 건너뜀
cd ../frontend
node --test                  # 41개
```

통합 테스트는 테스트 전용 DB 를 가리키는 두 환경 변수가 있을 때만 돈다. 테스트가 시작할 때 마이그레이션을 전부 되돌리고 다시 적용하므로 개발용 DB 를 넣지 않는다.

```bash
# PowerShell, 테스트 DB(majunggil_test) 를 만든 뒤
$env:TEST_DATABASE_URL = "postgresql+psycopg://majunggil_app:app_local_only@localhost:5432/majunggil_test"
$env:TEST_MIGRATION_DATABASE_URL = "postgresql+psycopg://majunggil_owner:owner_local_only@localhost:5432/majunggil_test"
pytest                       # 260개 모두 통과해야 한다 (건너뜀 0)
```

CI(`.github/workflows/ci.yml`)는 push, PR 마다 `check`(ruff, pytest, node --test)와 `integration`(PostGIS 서비스로 통합 테스트) 두 작업을 돌린다.

## 시연 데이터 바꾸기

시드는 `backend/scripts/seeds/gnu-gajwa/` 의 JSON, GeoJSON 이다. 바꾼 뒤에는 검사하고 다시 적재한다. 각 스크립트 맨 위 설명에 옵션이 있다.

```bash
cd backend
python -m scripts.build_walk_routes scripts/seeds/gnu-gajwa --check   # 도보 경로 검사 (건물 통과, 무단 횡단)
python -m scripts.build_walk_steps scripts/seeds/gnu-gajwa --check    # 단계 문장 확인
python -m scripts.verify_seed scripts/seeds/gnu-gajwa                 # 현장 조사 체크리스트 검사
python -m scripts.load_seed scripts/seeds/gnu-gajwa                   # DB 에 다시 적재 (두 번 돌려도 중복 없음)
```

## 정해 둔 것

| 항목 | 결정 |
|---|---|
| 배포 형태 | FastAPI 하나가 API 와 화면 파일을 모두 내보낸다. Docker 이미지에 `frontend/` 를 넣는다 (맨 위 폴더에서 빌드). HTTPS 프록시를 두면 모든 경로를 그대로 넘기고 정적 파일을 직접 주지 않는다 (CSP, no-cache 헤더가 빠지므로) |
| /api 아래 없는 경로 | JSON 404 `NOT_FOUND` (화면 404 가 아님). `app/frontend.py` |
| 화면 주소 | 확장자 없는 주소(`/place`). 옛 `.html` 주소는 쿼리를 유지한 채 302 로 넘긴다. 주소 문자열은 `frontend/js/routes.js` 의 `PAGE` 만 쓴다 |
| HTTP 오류 | 401, 413, 429 같은 HTTP 예외는 상태 코드를 그대로 두고 오류 형식만 맞춘다 (`CODE_BY_STATUS`). DB 연결 실패, 시간 초과는 503 + Retry-After, 그 밖의 예외는 500 |
| 관리자 키 | 키 검사(`AdminRoute`)가 본문 해석보다 먼저 한 번만 돈다 (키 없이 깨진 JSON → 401). 같은 IP 연속 5회 실패 시 10분 동안 429 |
| 요청 제한 | 조회 분당 300, 관리자 분당 60. `/csp-report` 도 조회와 같은 제한 |
| Content-Length | 정수가 아니거나 음수면 400 `INVALID_INPUT`. 본문 64KB 초과는 413 |
| 경로 버전(updated_at) | 마이크로초까지 있는 문자열. 화면은 `Date` 로 바꾸지 않고 받은 그대로 보낸다 (바꾸면 항상 409) |
| 도보 경로 ETag | 랜드마크를 바꾸면 그 장소 경로의 updated_at 도 올린다 (`scripts/load_seed.py`) |
| 보안 정책(CSP) | 개발은 Report-Only 로 위반만 기록(`POST /csp-report` → 서버 로그), 운영은 차단. 운영 절차는 `frontend/README.md` "CSP 운영" |
| 프록시 IP | Dockerfile 기본 `FORWARDED_ALLOW_IPS=127.0.0.1`. 운영에서 프록시 뒤에 둘 때만 그 프록시 IP 를 넣는다 (`*` 는 IP 기준 제한을 우회당한다) |
| 진행 중 여행 | localStorage + 6시간 만료 (`js/navi.js`). 위치는 저장하지 않는다 |
| MapLibre | CDN 대신 `frontend/vendor/` 에 4.7.1 원본을 둔다. 배경 지도가 8초 안에 오지 않으면 저장해 둔 캠퍼스 지도로 바꾼다 |
| Python 버전 | 3.12 (`pyproject.toml` 은 3.12 이상 3.14 미만) |

## 휴대폰에서 시험하기

위치 확인(도착 판정)은 브라우저가 HTTPS 또는 localhost 에서만 허용한다. 같은 와이파이의 `http://192.168.x.x:8000` 으로 열면 위치 권한을 묻지도 않는다. 가장 간단한 방법은 cloudflared 임시 터널이다.

```bash
# 설치 (한 번): Windows  winget install --id Cloudflare.cloudflared
#               macOS    brew install cloudflared
cloudflared tunnel --url http://localhost:8000
# 출력되는 https://<임의 이름>.trycloudflare.com 주소를 휴대폰에서 연다
```

- 이 주소는 터널을 켜 둔 동안 인터넷 누구나 열 수 있다. 시험이 끝나면 Ctrl+C 로 끄고, 주소를 공개된 곳에 올리지 않는다.
- 터널을 쓸 때는 `ADMIN_KEY` 를 기본값이 아닌 긴 값으로 바꾼다.
- 무료 임시 터널의 이용 조건은 바뀔 수 있다 [검증 필요: 쓰기 전 Cloudflare 문서 확인].

## 개발 기록

개발 중에 쓴 작성 가이드는 그대로 남겨 두었다. 뼈대(빈 함수와 `TODO`)에서 출발할 때 기준이라, 지금 코드와 다른 설명(패치 적용, mock 화면 개발 등)이 있다.

- `backend/백엔드_작성_가이드.md`
- `frontend/프론트_작성_가이드.md`, `frontend/프로토타입_해설_가이드.md`, `frontend/프로토타입_따라하기_가이드.md`

개발 중에 쓰던 패치 파일(`patches/`)과 가짜 응답(`frontend/mock/`, `js/mock.js`)은 2026-12-04 코드 프리즈 때 지웠다. 필요하면 git 기록에서 찾는다.
