테스트 고정 데이터.

| 이름 | 내용 |
|---|---|
| `seed_campus/` | 통합 테스트용 시드 (가상 좌표) |
| `frontend_response_shape.json` | 화면(frontend/js)이 읽는 응답 필드 모양. `tests/integration/test_public_api.py` 가 실제 응답과 비교한다. 화면이 새 필드를 읽기 시작하면 여기에도 키를 추가한다 |
