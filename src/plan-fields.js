// Project plan (프로젝트 계획서) items, shared by the student form, the AI prompt and the teacher view.
export const PLAN_FIELDS = [
  { key: 'title', num: '', label: '프로젝트 이름', required: true },
  { key: 'about', num: '①', label: '어떤 프로그램인가요?', required: true },
  { key: 'input', num: '②', label: '입력', required: true },
  { key: 'output', num: '③', label: '출력', required: true },
  { key: 'variables', num: '④', label: '필요한 변수와 자료형', required: true },
  { key: 'selection', num: '⑤', label: '선택 구조', required: true },
  { key: 'loop', num: '⑥', label: '반복 구조', required: true },
  { key: 'nested', num: '⑦', label: '중첩 제어 구조', required: false },
  { key: 'worries', num: '⑧', label: '걱정되는 부분', required: false },
]

export const EMPTY_PLAN = Object.fromEntries(PLAN_FIELDS.map((f) => [f.key, '']))
