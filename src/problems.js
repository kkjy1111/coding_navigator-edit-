// 01. Practice problems: example problems for each concept (Python).
// - task / hint are written in markdown (`code`, **bold**).
// - Hints point to what to look at; they never contain the answer code.
// - Each concept only needs what was learned up to that concept.
// - answers: accepted answer codes, compared as text by src/grader.js (the code is not run).
//   Spaces, quotes, comments, variable names and the message inside input("...") do not matter.
//   alt(a, b) means "a or b"; add another answer when a student solves a problem in a new way.
import { alt } from './grader.js'
import { SOLUTIONS } from './solutions.js'

const lines = (...rows) => rows.join('\n')

// ---------- small pieces that many accepted answers share ----------

/** Read a number: `n = int(input())`, or `n = input()` and then `n = int(n)`. */
const read = (name, types = ['int']) =>
  alt(...types.flatMap((type) => [`${name} = ${type}(input())`, lines(`${name} = input()`, `${name} = ${type}(${name})`)]))

/** Print a label and a value: print("넓이:", area) / print("넓이: " + str(area)) / print(f"넓이: {area}") */
const show = (label, name, isText = false) =>
  `print(${alt(`"${label}", ${name}`, `"${label} " + ${isText ? name : `str(${name})`}`, `f"${label} {${name}}"`)})`

/** `name` is at least n / is less than n, in the ways students usually write it. */
const atLeast = (name, n) => alt(`${name} >= ${n}`, `${name} > ${n - 1}`, `${n} <= ${name}`, `${n - 1} < ${name}`)
const below = (name, n) => alt(`${name} < ${n}`, `${name} <= ${n - 1}`, `${n} > ${name}`, `${n - 1} >= ${name}`)

/** a + b, in either order */
const SUM = alt('a + b', 'b + a')

/** low <= score < high, written in the ways students usually write a range */
const between = (low, high) =>
  alt(`${low} <= score < ${high}`, `score >= ${low} and score < ${high}`, `${low} <= score and score < ${high}`)

const ifElse = (condition, yes, no) => lines(`if ${condition}:`, `    print("${yes}")`, 'else:', `    print("${no}")`)

// ---------- common mistakes ----------
// problem.mistakes: [{ test(code) -> boolean, message }]. When a wrong answer matches one,
// its message is shown instead of the general advice, because the grader does not run the code.

/** A variable that holds a number joined to text with + (hour + '시간'): Python stops with a TypeError. */
const NUMBER_PLUS_TEXT = {
  test: (code) => /(^|[^\w.(])(?!str\b)[A-Za-z_]\w*\s*\+\s*[fFrR]?['"]/m.test(code.replace(/#.*$/gm, '')),
  message:
    "숫자가 든 변수와 글자를 `+`로 바로 이어 붙이면 실행할 때 오류(`TypeError`)가 나요. `str(변수)`로 글자로 바꾼 뒤 이어 붙이거나, `print(변수, '시간')`처럼 쉼표로 나열해 보세요.",
}

/** Difficulty levels, easiest first. */
export const LEVELS = [
  { id: 'easy', label: '하' },
  { id: 'medium', label: '중' },
  { id: 'hard', label: '상' },
]

// ---------- accepted answers of the longer problems ----------

const hms = (h, m, s) =>
  `print(${alt(
    `str(${h}) + "시간", str(${m}) + "분", str(${s}) + "초"`,
    `str(${h}) + "시간 " + str(${m}) + "분 " + str(${s}) + "초"`,
    `f"{${h}}시간 {${m}}분 {${s}}초"`,
    `f"{${h}}시간", f"{${m}}분", f"{${s}}초"`,
    `${h}, "시간 ", ${m}, "분 ", ${s}, "초", sep=""`,
  )})`

const SECONDS_ANSWERS = [
  // each part straight from seconds
  lines(
    'seconds = 3725',
    'hours = seconds // 3600',
    `minutes = ${alt('seconds % 3600 // 60', '(seconds % 3600) // 60', 'seconds // 60 % 60', '(seconds // 60) % 60', '(seconds - hours * 3600) // 60')}`,
    `secs = ${alt('seconds % 60', 'seconds % 3600 % 60', '(seconds % 3600) % 60', 'seconds - hours * 3600 - minutes * 60')}`,
    hms('hours', 'minutes', 'secs'),
  ),
  // keep the seconds left over in another variable
  lines(
    'seconds = 3725',
    'hours = seconds // 3600',
    `rest = ${alt('seconds % 3600', 'seconds - hours * 3600')}`,
    'minutes = rest // 60',
    `secs = ${alt('rest % 60', 'rest - minutes * 60')}`,
    hms('hours', 'minutes', 'secs'),
  ),
  // keep the seconds left over in seconds itself
  lines(
    'seconds = 3725',
    'hours = seconds // 3600',
    `seconds = ${alt('seconds % 3600', 'seconds - hours * 3600')}`,
    'minutes = seconds // 60',
    `seconds = ${alt('seconds % 60', 'seconds - minutes * 60')}`,
    hms('hours', 'minutes', 'seconds'),
  ),
]

const FAHRENHEIT = alt(
  'c * 9 / 5 + 32',
  '(c * 9 / 5) + 32',
  '(c * 9) / 5 + 32',
  'c * (9 / 5) + 32',
  'c * 1.8 + 32',
  '9 / 5 * c + 32',
  '(9 / 5) * c + 32',
  '1.8 * c + 32',
  '32 + c * 9 / 5',
  '32 + c * 1.8',
)

const calc = (op) => `print(${alt(`a, "${op}", b, "=", a ${op} b`, `f"{a} ${op} {b} = {a ${op} b}"`)})`

const TALL = atLeast('height', 120)
const OLD = atLeast('age', 8)
const SHORT = below('height', 120)
const YOUNG = below('age', 8)
const RIDE_HEAD = lines(read('height', ['int', 'float']), read('age'))

// 4-5: 수행평가 재제출 — score first, then 결석 여부 ('예' / '아니요')
const RETRY_HEAD = lines(read('score', ['int', 'float']), 'absent = input()')
const LOW_SCORE = below('score', 60)
const ABSENT = alt('absent == "예"', '"예" == absent')
const RETRY_ANSWERS = [
  // one condition with or
  lines(RETRY_HEAD, ifElse(alt(`${LOW_SCORE} or ${ABSENT}`, `${ABSENT} or ${LOW_SCORE}`), '재제출 가능', '재제출 대상 아님')),
  // the opposite: both conditions are not met
  lines(
    RETRY_HEAD,
    ifElse(
      alt(`${atLeast('score', 60)} and ${alt('absent == "아니요"', 'absent != "예"')}`, `${alt('absent == "아니요"', 'absent != "예"')} and ${atLeast('score', 60)}`),
      '재제출 대상 아님',
      '재제출 가능',
    ),
  ),
  // one condition at a time
  lines(
    RETRY_HEAD,
    alt(lines(`if ${LOW_SCORE}:`, '    print("재제출 가능")', `elif ${ABSENT}:`), lines(`if ${ABSENT}:`, '    print("재제출 가능")', `elif ${LOW_SCORE}:`)),
    '    print("재제출 가능")',
    'else:',
    '    print("재제출 대상 아님")',
  ),
]

const LOWER = alt('guess < answer', 'answer > guess')
const HIGHER = alt('guess > answer', 'answer < guess')
const SAME = alt('guess == answer', 'answer == guess')
const DIFFERENT = alt('guess != answer', 'answer != guess')
const WIN = `print(${alt('"정답! " + str(count) + "번 만에 맞혔어요"', 'f"정답! {count}번 만에 맞혔어요"', '"정답!", str(count) + "번 만에 맞혔어요"')})`
const start = (count) => alt(lines('answer = 7', `count = ${count}`), lines(`count = ${count}`, 'answer = 7'))
const TRY = alt(lines('    guess = int(input())', '    count = count + 1'), lines('    count = count + 1', '    guess = int(input())'))

const GUESS_ANSWERS = [
  // repeat forever and stop with break: smaller / bigger / right
  lines(
    start(0),
    'while True:',
    TRY,
    `    if ${LOWER}:`,
    '        print("더 큰 수예요")',
    `    elif ${HIGHER}:`,
    '        print("더 작은 수예요")',
    '    else:',
    `        ${WIN}`,
    '        break',
  ),
  // repeat forever and stop with break: right / smaller / bigger
  lines(
    start(0),
    'while True:',
    TRY,
    `    if ${SAME}:`,
    `        ${WIN}`,
    '        break',
    alt(
      lines(`    elif ${LOWER}:`, '        print("더 큰 수예요")', alt('    else:', `    elif ${HIGHER}:`), '        print("더 작은 수예요")'),
      lines(`    elif ${HIGHER}:`, '        print("더 작은 수예요")', alt('    else:', `    elif ${LOWER}:`), '        print("더 큰 수예요")'),
    ),
  ),
  // read once before the loop, repeat while the guess is wrong
  lines(
    start(1),
    'guess = int(input())',
    `while ${DIFFERENT}:`,
    alt(
      lines(`    if ${LOWER}:`, '        print("더 큰 수예요")', alt('    else:', `    elif ${HIGHER}:`), '        print("더 작은 수예요")'),
      lines(`    if ${HIGHER}:`, '        print("더 작은 수예요")', alt('    else:', `    elif ${LOWER}:`), '        print("더 큰 수예요")'),
    ),
    alt(lines('    guess = int(input())', '    count = count + 1'), lines('    count = count + 1', '    guess = int(input())')),
    WIN,
  ),
]

const GREETING = (name) => alt(`${name} + "님, 안녕하세요!"`, `f"{${name}}님, 안녕하세요!"`, `${name}, "님, 안녕하세요!", sep=""`)

const AVERAGE = alt('total / len(scores)', 'total / 4')
const SCORE_LOOP = alt(
  lines('for score in scores:', `    total = ${alt('total + score', 'score + total')}`),
  lines(`for i in range(${alt('len(scores)', '4')}):`, `    total = ${alt('total + scores[i]', 'scores[i] + total')}`),
)
const SCORE_REPORT = alt(
  // keep the average in a variable (before or after printing the total)
  lines(`average = ${AVERAGE}`, show('합계:', 'total'), show('평균:', 'average')),
  lines(show('합계:', 'total'), `average = ${AVERAGE}`, show('평균:', 'average')),
  // or print it straight away
  lines(show('합계:', 'total'), `print(${alt(`"평균:", ${AVERAGE}`, `f"평균: {${AVERAGE}}"`)})`),
)

// ---------- problems ----------

export const CONCEPTS = [
  {
    id: 'output',
    title: '출력',
    summary: '`print()`로 글자와 숫자를 화면에 보여 줘요.',
    problems: [
      {
        level: 'easy',
        title: '인사말 출력하기',
        task: '`print()`를 사용해 화면에 `Hello, Python!`을 출력해 보세요.',
        output: 'Hello, Python!',
        hint: '글자는 큰따옴표나 작은따옴표로 감싸야 문자열이 돼요. 따옴표와 괄호의 짝이 맞는지도 확인해 보세요.',
        answers: ['print("Hello, Python!")'],
      },
      {
        level: 'easy',
        title: '두 줄로 자기소개하기',
        task: '`print()`를 두 번 사용해 아래처럼 두 줄을 출력해 보세요.',
        output: lines('안녕하세요.', '저는 중학생입니다.'),
        hint: '`print()`는 한 번 실행할 때마다 출력한 뒤 자동으로 줄을 바꿔요.',
        answers: [lines('print("안녕하세요.")', 'print("저는 중학생입니다.")')],
      },
      {
        level: 'medium',
        title: '계산 결과 함께 출력하기',
        task: '`print()`를 두 번 사용해 아래처럼 출력해 보세요. 계산 결과인 `7`과 `12`는 직접 쓰지 말고, **파이썬이 계산하도록** 계산식을 넣어야 해요.',
        output: lines('3 + 4 = 7', '3 * 4 = 12'),
        hint: '따옴표 안에 쓴 것은 글자 그대로 출력되고, 따옴표 밖에 쓴 계산식은 계산한 결과가 출력돼요. `print()` 안에서 글자와 계산식을 쉼표로 나열해 보세요.',
        answers: [
          lines(
            `print(${alt('"3 + 4 =", 3 + 4', 'f"3 + 4 = {3 + 4}"', '"3 + 4 = " + str(3 + 4)', '"3 + 4 =", 4 + 3', 'f"3 + 4 = {4 + 3}"')})`,
            `print(${alt('"3 * 4 =", 3 * 4', 'f"3 * 4 = {3 * 4}"', '"3 * 4 = " + str(3 * 4)', '"3 * 4 =", 4 * 3', 'f"3 * 4 = {4 * 3}"')})`,
          ),
        ],
      },
      {
        level: 'medium',
        title: '따옴표가 들어간 문장 출력하기',
        task: '큰따옴표가 들어 있는 아래 문장을 그대로 출력해 보세요.',
        output: '선생님이 "참 잘했어요!"라고 말했다.',
        hint: "문자열 안에 큰따옴표를 넣는 방법은 두 가지예요. ① 문자열 전체를 작은따옴표(`'`)로 감싸기 ② 큰따옴표 앞에 백슬래시(`\\`)를 붙여 `\\\"`처럼 쓰기. 둘 중 하나를 골라 코드를 작성해 보세요.",
        // 'a "b" c' and "a \"b\" c" are the same answer for the grader.
        answers: [`print('선생님이 "참 잘했어요!"라고 말했다.')`],
      },
      {
        level: 'hard',
        title: 'print() 한 번으로 시간표 출력하기',
        task: '`print()`를 **한 번만** 사용해 아래처럼 시간표를 **세 줄**로 출력해 보세요.',
        output: lines('1교시 국어', '2교시 수학', '3교시 영어'),
        hint: "문자열 안에서 줄을 바꾸는 방법은 두 가지예요. ① 백슬래시(`\\`)로 시작하는 줄바꿈 기호를 문자열 안에 쓰기 ② 따옴표 세 개(`'''`)로 문자열을 감싸고 그 안에서 실제로 줄을 바꾸기. 둘 중 하나를 골라 코드를 작성해 보세요.",
        answers: [
          'print("1교시 국어\\n2교시 수학\\n3교시 영어")',
          'print("1교시 국어", "2교시 수학", "3교시 영어", sep="\\n")',
        ],
      },
    ],
  },
  {
    id: 'variables',
    title: '변수와 자료형',
    summary: '값에 이름을 붙여 저장하고, 정수·실수·문자열 같은 자료형을 구분해요.',
    problems: [
      {
        level: 'easy',
        title: '변수에 저장하고 출력하기',
        task: '변수 `name`에 `"김코딩"`, 변수 `age`에 `14`를 저장한 뒤, 두 변수를 사용해 아래처럼 출력해 보세요.',
        output: lines('이름: 김코딩', '나이: 14'),
        hint: '`변수 이름 = 값` 모양으로 저장해요. `print()` 안에 문자열과 변수를 쉼표로 함께 나열할 수 있어요.',
        answers: [
          lines(alt(lines('name = "김코딩"', 'age = 14'), lines('age = 14', 'name = "김코딩"')), show('이름:', 'name', true), show('나이:', 'age')),
          lines('name = "김코딩"', show('이름:', 'name', true), 'age = 14', show('나이:', 'age')),
        ],
      },
      {
        level: 'easy',
        title: '자료형 확인하기',
        task: '변수 `number`에 `10`, `pi`에 `3.14`, `subject`에 `"파이썬"`, `is_student`에 `True`를 저장하고, 네 변수의 자료형을 차례로 출력해 보세요.',
        output: lines("<class 'int'>", "<class 'float'>", "<class 'str'>", "<class 'bool'>"),
        hint: '`type()` 안에 변수를 넣으면 자료형을 알려 줘요. 그 결과를 화면에 보이게 하려면 무엇이 더 필요할까요?',
        answers: [
          lines('a = 10', 'b = 3.14', 'c = "파이썬"', 'd = True', 'print(type(a))', 'print(type(b))', 'print(type(c))', 'print(type(d))'),
          lines('a = 10', 'print(type(a))', 'b = 3.14', 'print(type(b))', 'c = "파이썬"', 'print(type(c))', 'd = True', 'print(type(d))'),
        ],
      },
      {
        level: 'medium',
        title: '두 변수의 값 맞바꾸기',
        task: '`a = 3`, `b = 7`로 시작해요. 두 변수의 값을 서로 **맞바꾼** 뒤 `a`와 `b`를 출력해 보세요. 숫자 `7`과 `3`을 직접 다시 써넣으면 안 돼요.',
        output: '7 3',
        hint: '`a = b`를 먼저 실행하면 원래 `a`에 있던 값은 어떻게 될까요? 값을 잠시 맡아 둘 세 번째 변수를 떠올려 보세요.',
        answers: [
          lines(
            'a = 3',
            'b = 7',
            alt(lines('temp = a', 'a = b', 'b = temp'), lines('temp = b', 'b = a', 'a = temp'), 'a, b = b, a', 'b, a = a, b'),
            `print(${alt('a, b', 'f"{a} {b}"')})`,
          ),
        ],
      },
      {
        level: 'medium',
        title: '직사각형의 넓이와 둘레',
        task: '`width = 8`, `height = 5`일 때 넓이는 변수 `area`에, 둘레는 변수 `perimeter`에 계산해 저장하고 아래처럼 출력해 보세요.',
        output: lines('넓이: 40', '둘레: 26'),
        hint: '넓이는 가로와 세로를 곱한 값이고, 둘레는 가로와 세로를 더한 값의 2배예요. 숫자 대신 `width`, `height` 변수로 계산해 보세요.',
        answers: [
          lines(
            'width = 8',
            'height = 5',
            `area = ${alt('width * height', 'height * width')}`,
            `perimeter = ${alt(
              '(width + height) * 2',
              '2 * (width + height)',
              '(height + width) * 2',
              '2 * (height + width)',
              'width * 2 + height * 2',
              '2 * width + 2 * height',
              'width + height + width + height',
              'width + width + height + height',
            )}`,
            show('넓이:', 'area'),
            show('둘레:', 'perimeter'),
          ),
          // print the area before working out the perimeter
          lines(
            'width = 8',
            'height = 5',
            `area = ${alt('width * height', 'height * width')}`,
            show('넓이:', 'area'),
            `perimeter = ${alt('(width + height) * 2', '2 * (width + height)', 'width * 2 + height * 2', '2 * width + 2 * height')}`,
            show('둘레:', 'perimeter'),
          ),
        ],
      },
      {
        level: 'hard',
        title: '초를 시간·분·초로 바꾸기',
        task: '`seconds = 3725`일 때 몇 시간 몇 분 몇 초인지 계산해 출력해 보세요. `seconds` 값을 바꿔도 올바르게 계산되어야 해요.',
        output: '1시간 2분 5초',
        hint: '몫을 구하는 `//`와 나머지를 구하는 `%` 연산자를 써요. 1시간은 3600초예요. 시간을 구하고 남은 초로 다시 분을 구해 보세요.',
        answers: SECONDS_ANSWERS,
        mistakes: [NUMBER_PLUS_TEXT],
      },
    ],
  },
  {
    id: 'input',
    title: '입력',
    summary: '`input()`으로 사용자에게 값을 받아 프로그램에 사용해요.',
    problems: [
      {
        level: 'easy',
        title: '이름 입력받아 인사하기',
        task: '이름을 입력받아 아래처럼 인사말을 출력해 보세요.',
        input: '코딩',
        output: '안녕하세요, 코딩님!',
        hint: '`input()`으로 받은 값은 변수에 저장해야 다시 쓸 수 있어요. 쉼표로 나열하면 사이에 빈칸이 생기니, 문자열을 `+`로 이어 붙이는 방법을 생각해 보세요.',
        answers: [
          lines(
            'name = input()',
            `print(${alt('"안녕하세요, " + name + "님!"', 'f"안녕하세요, {name}님!"', '"안녕하세요,", name + "님!"', '"안녕하세요, ", name, "님!", sep=""')})`,
          ),
        ],
      },
      {
        level: 'easy',
        title: '입력값의 자료형 확인하기',
        task: '`input()`으로 값을 입력받아 변수에 저장하고, 그 변수의 자료형을 출력해 보세요. 숫자 `10`을 입력하면 어떤 결과가 나올까요?',
        input: '10',
        output: "<class 'str'>",
        hint: '`input()`은 숫자를 입력해도 항상 같은 자료형으로 받아요. 결과를 보고 왜 그런지 생각해 보세요.',
        answers: [lines('x = input()', 'print(type(x))')],
      },
      {
        level: 'medium',
        title: '두 정수의 합 구하기',
        task: '정수 두 개를 한 줄에 하나씩 입력받아 두 수의 합을 출력해 보세요.',
        input: lines('3', '5'),
        output: '8',
        hint: '결과가 `35`로 나온다면 문자열끼리 이어 붙은 거예요. 입력값을 정수로 바꿔 주는 함수를 찾아보세요.',
        answers: [
          lines(read('a'), read('b'), alt(`print(${SUM})`, `print(f"{${SUM}}")`, lines(`total = ${SUM}`, 'print(total)'))),
          lines(
            'a = input()',
            'b = input()',
            alt('print(int(a) + int(b))', lines('total = int(a) + int(b)', 'print(total)'), lines('a = int(a)', 'b = int(b)', alt(`print(${SUM})`, lines(`total = ${SUM}`, 'print(total)')))),
          ),
        ],
      },
      {
        level: 'medium',
        title: '섭씨온도를 화씨온도로 바꾸기',
        task: '섭씨온도를 입력받아 화씨온도로 바꿔 출력해 보세요.\n화씨온도 = 섭씨온도 × 9 ÷ 5 + 32',
        input: '25',
        output: '77.0',
        hint: '`36.5`처럼 소수점이 있는 온도도 입력할 수 있으려면 `int()` 대신 어떤 함수로 바꿔야 할까요?',
        answers: [lines(read('c', ['float', 'int']), alt(`print(${FAHRENHEIT})`, lines(`f = ${FAHRENHEIT}`, 'print(f)')))],
      },
      {
        level: 'hard',
        title: '한 줄로 입력받아 사칙연산하기',
        task: '정수 두 개를 **한 줄에 빈칸으로 구분해** 입력받아, 덧셈·뺄셈·곱셈·나눗셈 결과를 아래 형식으로 출력해 보세요.',
        input: '7 2',
        output: lines('7 + 2 = 9', '7 - 2 = 5', '7 * 2 = 14', '7 / 2 = 3.5'),
        hint: '`input().split()`은 입력한 한 줄을 빈칸 기준으로 나눠 줘요. 나눈 값은 아직 문자열이라는 점을 기억하세요.',
        answers: [
          lines(
            alt(
              'a, b = map(int, input().split())',
              lines('a, b = input().split()', 'a = int(a)', 'b = int(b)'),
              lines('nums = input().split()', 'a = int(nums[0])', 'b = int(nums[1])'),
            ),
            calc('+'),
            calc('-'),
            calc('*'),
            calc('/'),
          ),
        ],
      },
    ],
  },
  {
    id: 'selection',
    title: '선택 구조',
    summary: '조건에 따라 서로 다른 명령을 실행해요. (`if` · `elif` · `else`)',
    problems: [
      {
        level: 'easy',
        title: '합격 판정하기',
        task: '점수를 입력받아 60점 이상이면 `합격`, 아니면 `불합격`을 출력해 보세요.',
        input: '75',
        output: '합격',
        hint: '`if 조건:` 다음 줄은 반드시 들여쓰기를 해야 해요. "이상"은 어떤 비교 연산자로 나타낼까요?',
        answers: [
          lines(read('score', ['int', 'float']), ifElse(atLeast('score', 60), '합격', '불합격')),
          lines(read('score', ['int', 'float']), ifElse(below('score', 60), '불합격', '합격')),
          lines(read('score', ['int', 'float']), `if ${atLeast('score', 60)}:`, '    print("합격")', `elif ${below('score', 60)}:`, '    print("불합격")'),
        ],
      },
      {
        level: 'easy',
        title: '짝수와 홀수 구분하기',
        task: '정수를 입력받아 짝수이면 `짝수`, 홀수이면 `홀수`를 출력해 보세요.',
        input: '7',
        output: '홀수',
        hint: '2로 나눈 나머지가 0이면 짝수예요. 나머지를 구하는 연산자는 `%`예요.',
        answers: [
          lines(read('n'), ifElse(alt('n % 2 == 0', 'n % 2 != 1'), '짝수', '홀수')),
          lines(read('n'), ifElse(alt('n % 2 == 1', 'n % 2 != 0'), '홀수', '짝수')),
        ],
      },
      {
        level: 'medium',
        title: '점수로 등급 매기기',
        task: '점수를 입력받아 90점 이상은 `A`, 80점 이상은 `B`, 70점 이상은 `C`, 그 밖에는 `F`를 출력해 보세요.',
        input: '85',
        output: 'B',
        hint: '조건이 여러 개일 때는 `if` – `elif` – `else`를 써요. 위에서부터 차례로 검사하므로 조건의 순서가 중요해요.',
        answers: [
          lines(
            read('score', ['int', 'float']),
            `if ${atLeast('score', 90)}:`,
            '    print("A")',
            `elif ${atLeast('score', 80)}:`,
            '    print("B")',
            `elif ${atLeast('score', 70)}:`,
            '    print("C")',
            'else:',
            '    print("F")',
          ),
          lines(
            read('score', ['int', 'float']),
            `if ${below('score', 70)}:`,
            '    print("F")',
            `elif ${below('score', 80)}:`,
            '    print("C")',
            `elif ${below('score', 90)}:`,
            '    print("B")',
            'else:',
            '    print("A")',
          ),
          // each grade written as a range: 80 <= score < 90, or score >= 80 and score < 90
          lines(
            read('score', ['int', 'float']),
            `if ${atLeast('score', 90)}:`,
            '    print("A")',
            `elif ${between(80, 90)}:`,
            '    print("B")',
            `elif ${between(70, 80)}:`,
            '    print("C")',
            'else:',
            '    print("F")',
          ),
        ],
      },
      {
        level: 'medium',
        title: '놀이기구 탑승 확인하기',
        task: '키(cm)와 나이를 차례로 입력받아, 키가 120 이상**이고** 나이가 8 이상이면 `탑승 가능`, 아니면 `탑승 불가`를 출력해 보세요.',
        input: lines('130', '10'),
        output: '탑승 가능',
        hint: '두 조건을 모두 만족해야 할 때는 `and`, 하나만 만족해도 될 때는 `or`로 조건을 이어요.',
        answers: [
          lines(RIDE_HEAD, ifElse(alt(`${TALL} and ${OLD}`, `${OLD} and ${TALL}`), '탑승 가능', '탑승 불가')),
          lines(RIDE_HEAD, ifElse(alt(`${SHORT} or ${YOUNG}`, `${YOUNG} or ${SHORT}`), '탑승 불가', '탑승 가능')),
          lines(
            RIDE_HEAD,
            alt(lines(`if ${TALL}:`, `    if ${OLD}:`), lines(`if ${OLD}:`, `    if ${TALL}:`)),
            '        print("탑승 가능")',
            '    else:',
            '        print("탑승 불가")',
            'else:',
            '    print("탑승 불가")',
          ),
        ],
      },
      {
        level: 'hard',
        title: '수행평가 재제출 대상 확인하기',
        task: '수행평가 점수와 결석 여부(`예` 또는 `아니요`)를 차례로 입력받아요. 점수가 60점 미만**이거나** 결석했으면 `재제출 가능`, 둘 다 아니면 `재제출 대상 아님`을 출력해 보세요.\n`75`와 `아니요`를 입력하면 `재제출 대상 아님`이 나오는지도 확인해 보세요.',
        input: lines('85', '예'),
        output: '재제출 가능',
        hint: '두 조건 중 **하나만** 맞아도 될 때는 `or`로 조건을 이어요. 점수는 숫자로 바꿔야 비교할 수 있지만, `예`/`아니요`는 글자 그대로 `==`로 비교해요.',
        answers: RETRY_ANSWERS,
      },
    ],
  },
  {
    id: 'loop',
    title: '반복 구조',
    summary: '같은 일을 여러 번 되풀이해요. (`for` · `while`)',
    problems: [
      {
        level: 'easy',
        title: '1부터 5까지 출력하기',
        task: '`for` 문을 사용해 1부터 5까지의 수를 한 줄에 하나씩 출력해 보세요. `print()`를 다섯 번 쓰면 안 돼요.',
        output: lines('1', '2', '3', '4', '5'),
        hint: '`range(5)`는 0부터 4까지의 수를 만들어요. 1부터 시작하려면 `range()`에 값을 어떻게 넣어야 할까요?',
        answers: [
          lines(`for i in ${alt('range(1, 6)', '[1, 2, 3, 4, 5]')}:`, '    print(i)'),
          lines(`for i in range(${alt('5', '0, 5')}):`, '    print(i + 1)'),
        ],
      },
      {
        level: 'easy',
        title: '응원 문구 반복하기',
        task: '횟수를 입력받아 그 횟수만큼 `파이팅!`을 출력해 보세요.',
        input: '3',
        output: lines('파이팅!', '파이팅!', '파이팅!'),
        hint: '`range()` 안에는 정수가 들어가야 해요. 입력받은 값의 자료형을 확인해 보세요.',
        answers: [
          lines(read('n'), `for i in range(${alt('n', '0, n', '1, n + 1')}):`, '    print("파이팅!")'),
          lines('for i in range(int(input())):', '    print("파이팅!")'),
          lines(read('n'), 'i = 0', `while ${alt('i < n', 'n > i')}:`, '    print("파이팅!")', '    i = i + 1'),
          lines(read('n'), 'i = 1', `while ${alt('i <= n', 'n >= i')}:`, '    print("파이팅!")', '    i = i + 1'),
        ],
      },
      {
        level: 'medium',
        title: '1부터 n까지의 합 구하기',
        task: '정수 n을 입력받아 1부터 n까지의 합을 출력해 보세요.',
        input: '10',
        output: '55',
        hint: '합을 담을 변수를 반복문 **밖에서** 0으로 만들어 두고, 반복할 때마다 더해 가요. `range(1, n)`은 n을 포함할까요?',
        answers: [
          lines(
            alt(lines(read('n'), 'total = 0'), lines('total = 0', read('n'))),
            `for i in range(${alt('1, n + 1', 'n + 1', '0, n + 1')}):`,
            `    total = ${alt('total + i', 'i + total')}`,
            'print(total)',
          ),
          lines(
            alt(lines(read('n'), 'total = 0', 'i = 1'), lines('total = 0', 'i = 1', read('n')), lines(read('n'), 'i = 1', 'total = 0')),
            `while ${alt('i <= n', 'n >= i')}:`,
            `    total = ${alt('total + i', 'i + total')}`,
            '    i = i + 1',
            'print(total)',
          ),
        ],
      },
      {
        level: 'medium',
        title: '구구단 출력하기',
        task: '단을 입력받아 그 단의 구구단을 1부터 9까지 출력해 보세요.',
        input: '3',
        output: lines(
          '3 x 1 = 3',
          '3 x 2 = 6',
          '3 x 3 = 9',
          '3 x 4 = 12',
          '3 x 5 = 15',
          '3 x 6 = 18',
          '3 x 7 = 21',
          '3 x 8 = 24',
          '3 x 9 = 27',
        ),
        hint: '한 줄에서 바뀌는 값은 곱하는 수와 결과뿐이에요. 바뀌는 값을 반복 변수로 두고 한 줄의 출력 형식을 먼저 만들어 보세요.',
        answers: [
          lines(
            read('n'),
            'for i in range(1, 10):',
            `    print(${alt('n, "x", i, "=", n * i', 'n, "x", i, "=", i * n', 'f"{n} x {i} = {n * i}"', 'f"{n} x {i} = {i * n}"', 'str(n) + " x " + str(i) + " = " + str(n * i)')})`,
          ),
        ],
      },
      {
        level: 'hard',
        title: '숫자 맞히기 게임',
        task: '정답을 `answer = 7`로 정해 두고, 맞힐 때까지 숫자를 계속 입력받는 프로그램을 만들어 보세요. 입력한 수가 정답보다 작으면 `더 큰 수예요`, 크면 `더 작은 수예요`를 출력하고, 맞히면 몇 번 만에 맞혔는지 알려 주고 끝나요.',
        input: lines('3', '9', '7'),
        output: lines('더 큰 수예요', '더 작은 수예요', '정답! 3번 만에 맞혔어요'),
        hint: '몇 번 반복할지 미리 알 수 없을 때는 `while` 문이 잘 어울려요. 시도 횟수를 세는 변수가 필요하고, 반복 안에서 선택 구조로 크기를 비교해요.',
        answers: GUESS_ANSWERS,
        mistakes: [NUMBER_PLUS_TEXT],
      },
    ],
  },
  {
    id: 'list',
    title: '리스트',
    summary: '여러 값을 순서대로 한 변수에 모아 두고, 번호(인덱스)로 꺼내 써요.',
    problems: [
      {
        level: 'easy',
        title: '리스트 만들고 출력하기',
        task: '`"사과"`, `"바나나"`, `"포도"`를 차례로 담은 리스트 `fruits`를 만들고, 리스트 전체를 출력해 보세요.',
        output: "['사과', '바나나', '포도']",
        hint: '리스트는 대괄호 `[ ]` 안에 값을 쉼표로 구분해서 만들어요. 리스트 이름을 그대로 `print()`에 넣으면 전체가 출력돼요.',
        answers: [lines('fruits = ["사과", "바나나", "포도"]', 'print(fruits)')],
      },
      {
        level: 'easy',
        title: '원하는 자리의 값 꺼내기',
        task: '`scores = [90, 85, 77]`에서 **첫 번째** 값과 **마지막** 값을 한 줄에 하나씩 출력해 보세요.',
        output: lines('90', '77'),
        hint: '리스트의 자리 번호(인덱스)는 1이 아니라 0부터 시작해요. 값이 3개라면 마지막 값의 번호는 몇일까요?',
        answers: [lines('scores = [90, 85, 77]', 'print(scores[0])', `print(scores[${alt('2', '-1', 'len(scores) - 1')}])`)],
      },
      {
        level: 'medium',
        title: '값을 추가하고 개수 세기',
        task: '`menu = ["김밥", "라면"]`의 맨 뒤에 `"떡볶이"`를 추가한 다음, 리스트 전체와 값의 개수를 차례로 출력해 보세요.',
        output: lines("['김밥', '라면', '떡볶이']", '3'),
        hint: '리스트 뒤에 값을 붙이는 `append()`를 찾아보세요. 값이 몇 개인지는 `len()`이 알려 줘요.',
        answers: [lines('menu = ["김밥", "라면"]', alt('menu.append("떡볶이")', 'menu = menu + ["떡볶이"]'), 'print(menu)', 'print(len(menu))')],
      },
      {
        level: 'medium',
        title: '리스트의 값을 하나씩 꺼내 인사하기',
        task: '`names = ["민수", "지아", "현우"]`에 들어 있는 이름을 반복문으로 하나씩 꺼내 아래처럼 인사해 보세요.',
        output: lines('민수님, 안녕하세요!', '지아님, 안녕하세요!', '현우님, 안녕하세요!'),
        hint: '`for 변수 in 리스트:`라고 쓰면 리스트의 값이 처음부터 하나씩 변수에 들어가요.',
        answers: [
          lines('names = ["민수", "지아", "현우"]', 'for name in names:', `    print(${GREETING('name')})`),
          lines('names = ["민수", "지아", "현우"]', `for i in range(${alt('len(names)', '3')}):`, `    print(${GREETING('names[i]')})`),
        ],
      },
      {
        level: 'hard',
        title: '점수의 합계와 평균 구하기',
        task: '`scores = [90, 85, 77, 68]`의 합계와 평균을 구해 출력해 보세요. `sum()`을 쓰지 말고 **반복문으로** 하나씩 더해 보세요.',
        output: lines('합계: 320', '평균: 80.0'),
        hint: '합을 담을 변수를 0으로 만들어 두고, 리스트의 값을 하나씩 꺼내 더해요. 평균은 합계를 값의 개수로 나눈 것이고, 개수는 `len()`으로 알 수 있어요.',
        answers: [lines('scores = [90, 85, 77, 68]', 'total = 0', SCORE_LOOP, SCORE_REPORT)],
      },
    ],
  },
]

// Model answers (solutions.js): shown after a problem is solved, and always accepted as answers.
CONCEPTS.forEach((concept) =>
  concept.problems.forEach((problem, i) => {
    problem.solutions = SOLUTIONS[`${concept.id}-${i + 1}`] ?? []
    problem.answers.push(...problem.solutions.map((solution) => solution.code))
  }),
)
