// Model answers shown after a practice problem is solved (src/practice.js).
// Key: problem id `${concept.id}-${number}` (see problems.js).
// - Problems that can be solved in really different ways list 2–3 approaches
//   (for vs while, and vs or, \n vs '''…'''), not the same code with other names.
// - The other problems list one model answer.
// Every code here must print the problem's example output and be accepted by grader.js
// (both are checked whenever these answers change).

export const SOLUTIONS = {
  // ---------- 출력 ----------
  'output-1': [{ title: '모범 답안', code: 'print("Hello, Python!")' }],
  'output-2': [{ title: '모범 답안', code: 'print("안녕하세요.")\nprint("저는 중학생입니다.")' }],
  'output-3': [{ title: '모범 답안', code: 'print("3 + 4 =", 3 + 4)\nprint("3 * 4 =", 3 * 4)' }],
  'output-4': [
    { title: '문자열 전체를 작은따옴표로 감싸기', code: "print('선생님이 \"참 잘했어요!\"라고 말했다.')" },
    { title: '큰따옴표 앞에 백슬래시(\\) 붙이기', code: 'print("선생님이 \\"참 잘했어요!\\"라고 말했다.")' },
  ],
  'output-5': [
    { title: '줄바꿈 기호 \\n 사용하기', code: 'print("1교시 국어\\n2교시 수학\\n3교시 영어")' },
    { title: "따옴표 세 개(''') 사용하기", code: "print('''1교시 국어\n2교시 수학\n3교시 영어''')" },
    { title: 'print()의 sep 옵션 사용하기', code: 'print("1교시 국어", "2교시 수학", "3교시 영어", sep="\\n")' },
  ],

  // ---------- 변수와 자료형 ----------
  'variables-1': [{ title: '모범 답안', code: 'name = "김코딩"\nage = 14\nprint("이름:", name)\nprint("나이:", age)' }],
  'variables-2': [
    {
      title: '모범 답안',
      code: 'number = 10\npi = 3.14\nsubject = "파이썬"\nis_student = True\nprint(type(number))\nprint(type(pi))\nprint(type(subject))\nprint(type(is_student))',
    },
  ],
  'variables-3': [{ title: '모범 답안', code: 'a = 3\nb = 7\ntemp = a\na = b\nb = temp\nprint(a, b)' }],
  'variables-4': [
    {
      title: '모범 답안',
      code: 'width = 8\nheight = 5\narea = width * height\nperimeter = (width + height) * 2\nprint("넓이:", area)\nprint("둘레:", perimeter)',
    },
  ],
  'variables-5': [
    {
      title: '모범 답안',
      code: 'seconds = 3725\nhours = seconds // 3600\nminutes = seconds % 3600 // 60\nsecs = seconds % 60\nprint(str(hours) + "시간", str(minutes) + "분", str(secs) + "초")',
    },
  ],

  // ---------- 입력 ----------
  'input-1': [{ title: '모범 답안', code: 'name = input()\nprint("안녕하세요, " + name + "님!")' }],
  'input-2': [{ title: '모범 답안', code: 'x = input()\nprint(type(x))' }],
  'input-3': [{ title: '모범 답안', code: 'a = int(input())\nb = int(input())\nprint(a + b)' }],
  'input-4': [{ title: '모범 답안', code: 'c = float(input())\nf = c * 9 / 5 + 32\nprint(f)' }],
  'input-5': [
    {
      title: '모범 답안',
      code: 'a, b = input().split()\na = int(a)\nb = int(b)\nprint(a, "+", b, "=", a + b)\nprint(a, "-", b, "=", a - b)\nprint(a, "*", b, "=", a * b)\nprint(a, "/", b, "=", a / b)',
    },
  ],

  // ---------- 선택 구조 ----------
  'selection-1': [{ title: '모범 답안', code: 'score = int(input())\nif score >= 60:\n    print("합격")\nelse:\n    print("불합격")' }],
  'selection-2': [{ title: '모범 답안', code: 'n = int(input())\nif n % 2 == 0:\n    print("짝수")\nelse:\n    print("홀수")' }],
  'selection-3': [
    {
      title: '모범 답안',
      code: 'score = int(input())\nif score >= 90:\n    print("A")\nelif score >= 80:\n    print("B")\nelif score >= 70:\n    print("C")\nelse:\n    print("F")',
    },
  ],
  'selection-4': [
    {
      title: 'and로 두 조건을 한 번에 검사하기',
      code: 'height = int(input())\nage = int(input())\nif height >= 120 and age >= 8:\n    print("탑승 가능")\nelse:\n    print("탑승 불가")',
    },
    {
      title: 'if 안에 if를 넣어 하나씩 검사하기',
      code: 'height = int(input())\nage = int(input())\nif height >= 120:\n    if age >= 8:\n        print("탑승 가능")\n    else:\n        print("탑승 불가")\nelse:\n    print("탑승 불가")',
    },
    {
      title: '반대로 생각해 or로 검사하기',
      code: 'height = int(input())\nage = int(input())\nif height < 120 or age < 8:\n    print("탑승 불가")\nelse:\n    print("탑승 가능")',
    },
  ],
  'selection-5': [
    {
      title: 'or로 두 조건을 한 번에 검사하기',
      code: 'score = int(input())\nabsent = input()\nif score < 60 or absent == "예":\n    print("재제출 가능")\nelse:\n    print("재제출 대상 아님")',
    },
    {
      title: 'elif로 조건을 하나씩 검사하기',
      code: 'score = int(input())\nabsent = input()\nif score < 60:\n    print("재제출 가능")\nelif absent == "예":\n    print("재제출 가능")\nelse:\n    print("재제출 대상 아님")',
    },
    {
      title: '반대로 생각해 and로 검사하기',
      code: 'score = int(input())\nabsent = input()\nif score >= 60 and absent == "아니요":\n    print("재제출 대상 아님")\nelse:\n    print("재제출 가능")',
    },
  ],

  // ---------- 반복 구조 ----------
  'loop-1': [{ title: '모범 답안', code: 'for i in range(1, 6):\n    print(i)' }],
  'loop-2': [
    { title: 'for 문으로 반복하기', code: 'n = int(input())\nfor i in range(n):\n    print("파이팅!")' },
    { title: 'while 문으로 반복하기', code: 'n = int(input())\ni = 0\nwhile i < n:\n    print("파이팅!")\n    i = i + 1' },
  ],
  'loop-3': [
    { title: 'for 문으로 더하기', code: 'n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total = total + i\nprint(total)' },
    { title: 'while 문으로 더하기', code: 'n = int(input())\ntotal = 0\ni = 1\nwhile i <= n:\n    total = total + i\n    i = i + 1\nprint(total)' },
  ],
  'loop-4': [
    { title: 'for 문으로 출력하기', code: 'n = int(input())\nfor i in range(1, 10):\n    print(n, "x", i, "=", n * i)' },
    { title: 'while 문으로 출력하기', code: 'n = int(input())\ni = 1\nwhile i <= 9:\n    print(n, "x", i, "=", n * i)\n    i = i + 1' },
  ],
  'loop-5': [
    {
      title: 'while True로 반복하고 맞히면 break로 끝내기',
      code: 'answer = 7\ncount = 0\nwhile True:\n    guess = int(input())\n    count = count + 1\n    if guess < answer:\n        print("더 큰 수예요")\n    elif guess > answer:\n        print("더 작은 수예요")\n    else:\n        print("정답! " + str(count) + "번 만에 맞혔어요")\n        break',
    },
    {
      title: '틀린 동안만 반복하기 (while 조건)',
      code: 'answer = 7\ncount = 1\nguess = int(input())\nwhile guess != answer:\n    if guess < answer:\n        print("더 큰 수예요")\n    else:\n        print("더 작은 수예요")\n    guess = int(input())\n    count = count + 1\nprint("정답! " + str(count) + "번 만에 맞혔어요")',
    },
  ],

  // ---------- 리스트 ----------
  'list-1': [{ title: '모범 답안', code: 'fruits = ["사과", "바나나", "포도"]\nprint(fruits)' }],
  'list-2': [{ title: '모범 답안', code: 'scores = [90, 85, 77]\nprint(scores[0])\nprint(scores[-1])' }],
  'list-3': [{ title: '모범 답안', code: 'menu = ["김밥", "라면"]\nmenu.append("떡볶이")\nprint(menu)\nprint(len(menu))' }],
  'list-4': [
    { title: '리스트의 값을 바로 꺼내기', code: 'names = ["민수", "지아", "현우"]\nfor name in names:\n    print(name + "님, 안녕하세요!")' },
    { title: '자리 번호(인덱스)로 꺼내기', code: 'names = ["민수", "지아", "현우"]\nfor i in range(len(names)):\n    print(names[i] + "님, 안녕하세요!")' },
    { title: 'while 문으로 꺼내기', code: 'names = ["민수", "지아", "현우"]\ni = 0\nwhile i < len(names):\n    print(names[i] + "님, 안녕하세요!")\n    i = i + 1' },
  ],
  'list-5': [
    {
      title: '모범 답안',
      code: 'scores = [90, 85, 77, 68]\ntotal = 0\nfor score in scores:\n    total = total + score\naverage = total / len(scores)\nprint("합계:", total)\nprint("평균:", average)',
    },
  ],
}
