-- 004_place_featured.sql : 홈 추천 장소 표시
-- 검색어 없이 GET /places 를 부르면(홈 "추천 장소") is_featured = true 인 장소만 준다.
-- 검색어가 있으면 모든 장소에서 찾는다. 검색 전용 장소(이름 있는 캠퍼스 건물, 위치만 제공)는 false 로 적재한다.
-- 이 마이그레이션 전에 있던 장소는 모두 시연 장소이므로 true 로 둔다.
ALTER TABLE place ADD COLUMN is_featured boolean NOT NULL DEFAULT false;
UPDATE place SET is_featured = true;
