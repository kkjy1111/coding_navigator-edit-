// Small bottom notification. Needs <div id="toast" class="toast" hidden> in the page.
let timer

export function showToast(message, ms = 3000) {
  const toast = document.querySelector('#toast')
  if (!toast) return
  toast.textContent = message
  toast.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => {
    toast.hidden = true
  }, ms)
}
