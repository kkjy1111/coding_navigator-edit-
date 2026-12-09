// Checks a practice answer by comparing the CODE TEXT with the accepted answers of the
// problem (problem.answers in src/problems.js). The code is not run.
//
// Code can be written in many ways, so both sides are first rewritten into one common
// form, and one problem can have many accepted answers:
// - spaces, blank lines, comments, and the width of the indentation are ignored
// - 'text' and "text" are the same
// - variable names are free (they are numbered in the order they first appear)
// - the message inside input("...") is free
// - `x += 1` equals `x = x + 1`, and `if (a > b):` equals `if a > b:`
// - '''text''' and """text""" (on one or more lines) equal "text" with \n for each line break
// - an accepted answer may contain choices: <<a||b>> means "a or b" (choices can be nested)
//
// A correct program written in a way that is not listed is NOT recognized,
// so add more accepted answers to the problem when students find other ways.

/** Write "a or b or c" inside an accepted answer. */
export const alt = (...options) => `<<${options.join('||')}>>`

/** Turn one accepted answer with <<a||b>> choices into the list of all plain codes. */
export function expandAnswer(template) {
  let pos = 0

  function sequence() {
    let results = ['']
    while (pos < template.length && !template.startsWith('||', pos) && !template.startsWith('>>', pos)) {
      let options
      if (template.startsWith('<<', pos)) {
        pos += 2
        options = sequence()
        while (template.startsWith('||', pos)) {
          pos += 2
          options = options.concat(sequence())
        }
        pos += 2 // '>>'
      } else {
        const next = ['<<', '||', '>>'].map((mark) => template.indexOf(mark, pos)).filter((i) => i !== -1)
        const end = next.length ? Math.min(...next) : template.length
        options = [template.slice(pos, end)]
        pos = end
      }
      results = results.flatMap((head) => options.map((option) => head + option))
    }
    return results
  }

  return sequence()
}

// Words that keep their meaning; every other name is a variable the student may name freely.
const KEEP = new Set(
  `False None True and as assert break class continue def del elif else except finally for from global if import in is
  lambda nonlocal not or pass raise return try while with yield
  print input int float str bool type len range sum min max abs round list tuple dict set map sorted reversed enumerate zip
  sep end`.split(/\s+/),
)

const WORD = /^[A-Za-z_\u0080-\uffff]/
const TOKEN =
  /\s+|#.*|([fFrRbBuU]{0,2})("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\d+\.\d*|\.\d+|\d+|[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*|\*\*=?|\/\/=?|[-+*/%<>=!]=|[-+*/%<>=()[\]{},:.;]|./g

function variable(name, names) {
  if (!names.has(name)) names.set(name, `v${names.size + 1}`)
  return names.get(name)
}

/** 'text' -> "text"; inside an f-string the {expressions} are rewritten like code. */
function string(prefix, literal, names) {
  let body = literal.slice(1, -1).replace(/\\'/g, "'")
  if (literal[0] === "'") body = body.replace(/\\"|"/g, '\\"')
  if (!/f/i.test(prefix)) return `"${body}"`
  return `f"${body.replace(/\{([^{}]*)\}/g, (_, expression) => `{${tokenize(expression, names).join(' ')}}`)}"`
}

/** Split a piece of code into tokens (no spaces, no comments), with variables renamed. */
function tokenize(text, names) {
  const tokens = []
  for (const [raw, prefix, literal] of text.matchAll(TOKEN)) {
    if (/^\s/.test(raw) || raw.startsWith('#')) continue
    if (literal !== undefined) tokens.push(string(prefix, literal, names))
    else if (WORD.test(raw)) tokens.push(KEEP.has(raw) || tokens.at(-1) === '.' ? raw : variable(raw, names))
    else tokens.push(raw)
  }
  return tokens
}

const isString = (token) => token?.startsWith('"') || token?.startsWith('f"')

/** Rewrite the different spellings of the same statement into one. */
function simplify(tokens) {
  let line = tokens.filter((token, i) => !(token === ';' && i === tokens.length - 1))

  // input("이름: ") -> input()
  line = line.filter((token, i) => !(isString(token) && line[i - 1] === '(' && line[i - 2] === 'input' && line[i + 1] === ')'))

  // total += i -> total = total + i
  if (/^v\d+$/.test(line[0]) && /^(\+|-|\*|\/|\/\/|%|\*\*)=$/.test(line[1] ?? '')) {
    line = [line[0], '=', line[0], line[1].slice(0, -1), ...line.slice(2)]
  }

  // if (a > b): -> if a > b:
  if (['if', 'elif', 'while'].includes(line[0]) && line[1] === '(' && line.at(-1) === ':' && line.at(-2) === ')') {
    let depth = 0
    const close = line.findIndex((token, i) => {
      if (i === 0) return false
      if (token === '(') depth += 1
      if (token === ')') depth -= 1
      return depth === 0
    })
    if (close === line.length - 2) line = [line[0], ...line.slice(2, -2), ':']
  }
  return line
}

/** '''text''' or """text""" (may span lines) -> one ordinary string on one line, with \n for each line break. */
function joinTripleQuotes(code) {
  return code.replace(/([fFrRbBuU]{0,2})('''|""")([\s\S]*?)\2/g, (_, prefix, quotes, body) => {
    const text = body.replace(/\\?"/g, '\\"').replace(/\n/g, '\\n')
    return `${prefix}"${text}"`
  })
}

/** The common form of a piece of Python code: one "indent level:tokens" row per statement. */
export function normalizeCode(code) {
  const names = new Map()
  const indents = [0] // widths of the open indentation levels
  const rows = []
  let open = 0 // brackets still open: the statement continues on the next line
  let row = null

  for (const text of joinTripleQuotes(code.replace(/\r\n?/g, '\n')).replace(/\t/g, '    ').split('\n')) {
    const tokens = tokenize(text, names)
    if (!tokens.length) continue // blank line or comment
    if (open === 0) {
      const width = text.match(/^ */)[0].length
      while (width < indents.at(-1)) indents.pop()
      if (width > indents.at(-1)) indents.push(width)
      row = { level: indents.length - 1, tokens: [] }
      rows.push(row)
    }
    for (const token of tokens) {
      if ('([{'.includes(token)) open += 1
      if (')]}'.includes(token)) open = Math.max(0, open - 1)
      row.tokens.push(token)
    }
  }

  return rows.map((r) => `${r.level}:${simplify(r.tokens).join(' ')}`).join('\n')
}

const accepted = new WeakMap() // problem -> Set of accepted answers in the common form

/** True when the code matches one of the accepted answers of the problem. */
export function isCorrectAnswer(problem, code) {
  if (!accepted.has(problem)) accepted.set(problem, new Set(problem.answers.flatMap(expandAnswer).map(normalizeCode)))
  return accepted.get(problem).has(normalizeCode(code))
}
