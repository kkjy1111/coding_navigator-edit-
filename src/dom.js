// Tiny DOM helpers. Text is always set with textContent (never innerHTML) to stay XSS-safe.

/**
 * el('p', 'class-name', 'text', child1, child2...)
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @param {...Node} children
 */
export function el(tag, className = '', text = '', ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  node.append(...children.filter(Boolean))
  return node
}

export function chips(items) {
  const wrap = el('div', 'chips')
  for (const item of items) wrap.append(el('span', 'chip', item))
  return wrap
}

export function loadingBlock(message) {
  const wrap = el('div', 'loading-block')
  const dots = el('span', 'loading-dots')
  dots.setAttribute('aria-hidden', 'true')
  dots.append(el('span'), el('span'), el('span'))
  wrap.append(dots, el('p', '', message))
  return wrap
}

export function errorBlock(error) {
  return el(
    'div',
    'error-block',
    '',
    el('strong', '', `⚠ ${error.label ?? '요청 실패'}`),
    el('p', '', error.message ?? '알 수 없는 오류가 발생했습니다.'),
  )
}

/** A block of code with line numbers on the left, like the code input boxes. */
export function numberedCode(code) {
  const lines = code.replace(/\s+$/, '').split('\n')
  const gutter = el('pre', 'numbered-code__lines', lines.map((_, i) => i + 1).join('\n'))
  gutter.setAttribute('aria-hidden', 'true')
  return el('div', 'numbered-code', '', gutter, el('pre', 'numbered-code__code', lines.join('\n')))
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
