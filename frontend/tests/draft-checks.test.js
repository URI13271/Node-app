// js/draft-checks.js 단위 테스트 (프론트 작성 가이드 7.5 규칙)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MIN_STEP_GAP_M, MAX_INSTRUCTION_CHARS, checkDraft, cleanInstruction, emptyCameraFields, instructionIssues, serializeCamera, stepErrors } from '../js/draft-checks.js'

test('최소 단계 간격은 3m, 문장은 200자까지', () => {
  assert.equal(MIN_STEP_GAP_M, 3)
  assert.equal(MAX_INSTRUCTION_CHARS, 200)
})

test('cleanInstruction: 제어 문자를 지우고 앞뒤 공백을 뺀다 (줄바꿈은 남김)', () => {
  assert.equal(cleanInstruction('  a\u0007b\n c  '), 'ab\n c')
  assert.equal(cleanInstruction(null), '')
})

test('instructionIssues: 빈 문장, 공백만, 200자 초과는 error. 200자 정확히는 통과', () => {
  const issues = instructionIssues([
    { instruction: '정상 문장' },
    { instruction: '   ' },
    { instruction: 'a'.repeat(200) },
    { instruction: 'a'.repeat(201) },
  ])
  assert.deepEqual(issues.map((x) => [x.step, x.level]), [[2, 'error'], [4, 'error']])
  assert.match(issues[1].message, /201자/)
})

test('emptyCameraFields: 부분 입력만 오류로 보고 전체 빈 값은 자동 카메라로 허용', () => {
  assert.deepEqual(emptyCameraFields(null), [])
  assert.deepEqual(emptyCameraFields({ bearing: '', pitch: '', zoom: '' }), [])
  assert.deepEqual(emptyCameraFields({ bearing: 20, pitch: '', zoom: 18 }), ['pitch'])
})

test('checkDraft: 카메라 칸이 일부 비면 error', () => {
  const issues = checkDraft([
    { instruction: '첫 단계', location: { coordinates: [0.001, 0] }, camera: { bearing: 0, pitch: '', zoom: 18 } },
    { instruction: '둘째 단계', location: { coordinates: [0.003, 0] }, camera: null },
  ], [[0, 0], [0.004, 0]])
  assert.deepEqual(issues.map((issue) => [issue.step, issue.level]), [[1, 'error']])
  assert.match(issues[0].message, /기울기 칸이 비어/) // 화면 입력 칸 이름과 같게 (pitch 가 아니라 기울기)
})

test('checkDraft: 카메라 값은 API 범위 안이어야 한다', () => {
  const issues = checkDraft([
    { instruction: '첫 단계', location: { coordinates: [0, 0] }, camera: { bearing: 360, pitch: 0, zoom: 18 } },
    { instruction: '둘째 단계', location: { coordinates: [0.001, 0] }, camera: { bearing: 180, pitch: 86, zoom: 18 } },
  ], [[0, 0], [0.002, 0]])
  assert.equal(issues.filter((issue) => issue.field === 'camera').length, 2)
  // 칸 이름은 화면과 같은 한글, 허용 범위도 함께 알려 준다
  assert.deepEqual(issues.filter((issue) => issue.field === 'camera').map((issue) => issue.message), [
    '1단계 카메라의 방향 값이 허용 범위(0 이상 360 미만)를 벗어났습니다.',
    '2단계 카메라의 기울기 값이 허용 범위(0~85)를 벗어났습니다.',
  ])
})

test('checkDraft: 단계 위치가 뒤로 가면 warning', () => {
  const issues = checkDraft([
    { instruction: '첫 단계', location: { coordinates: [0.003, 0] }, camera: null },
    { instruction: '둘째 단계', location: { coordinates: [0.001, 0] }, camera: null },
  ], [[0, 0], [0.004, 0]])
  assert.equal(issues[0].level, 'warning')
  assert.equal(issues[0].step, 2)
})

test('checkDraft: 이웃한 두 단계가 3m 미만이면 warning', () => {
  const issues = checkDraft([
    { instruction: '첫 단계', location: { coordinates: [0.001, 0] }, camera: null },
    { instruction: '둘째 단계', location: { coordinates: [0.00101, 0] }, camera: null },
  ], [[0, 0], [0.004, 0]])
  assert.equal(issues[0].level, 'warning')
  assert.match(issues[0].message, /거의 같습니다/)
})

test('serializeCamera: 세 칸이 모두 빈 카메라는 null(자동 카메라), 0 으로 바꾸지 않는다 (BUG-UI-03)', () => {
  assert.equal(serializeCamera(null), null)
  assert.equal(serializeCamera({ bearing: '', pitch: '', zoom: '' }), null, '자동 카메라를 끄고 칸을 비운 채 저장')
  assert.equal(serializeCamera({ bearing: null, pitch: undefined, zoom: '' }), null)
  assert.deepEqual(serializeCamera({ bearing: 168.2, pitch: 60, zoom: 17.5 }), { bearing: 168.2, pitch: 60, zoom: 17.5 })
  assert.deepEqual(serializeCamera({ bearing: 0, pitch: 0, zoom: 16 }), { bearing: 0, pitch: 0, zoom: 16 }, '0 은 빈 칸이 아니다')
  // 검사와 같은 기준: 검사가 통과시키는(빈 칸 목록이 비는) 카메라만 저장된다
  for (const camera of [{ bearing: '', pitch: '', zoom: '' }, { bearing: 10, pitch: 20, zoom: 17 }]) {
    assert.deepEqual(emptyCameraFields(camera), [])
    const saved = serializeCamera(camera)
    assert.ok(saved === null || Object.values(saved).every(Number.isFinite))
  }
})

test('stepErrors: 한 단계 저장 검사도 실제 단계 번호로 알린다 (BUG-UI-05)', () => {
  const at = (lng) => ({ type: 'Point', coordinates: [lng, 35.153] })
  const steps = [
    { instruction: '1단계 문장', location: at(128.0990), camera: null },
    { instruction: '2단계 문장', location: at(128.0995), camera: { bearing: 90, pitch: '', zoom: 17 } },
    { instruction: '', location: at(128.1000), camera: null },
  ]
  const second = stepErrors(steps, 1, null)
  assert.ok(second.length > 0)
  assert.ok(second.every((item) => item.step === 2 && item.message.startsWith('2단계')), JSON.stringify(second))
  assert.ok(stepErrors(steps, 2, null).every((item) => item.message.startsWith('3단계')))
  assert.deepEqual(stepErrors(steps, 0, null), [], '1단계는 문제 없음 (다른 단계 오류, 단계 수 오류는 섞이지 않는다)')
})
