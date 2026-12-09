// Fireworks over the whole screen (picture only, no sound), drawn on a canvas.
// Used by 01 문제풀기 when every problem of a concept is solved (src/practice.js).
//
// Each firework is a small rocket that climbs with a sparkling tail and bursts into a heart.
// Hearts come in different colours and sizes; the final celebration ends with one big heart
// in the middle. Sparks leave soft fading trails, fall gently and twinkle out.
// Nothing is shown when the device asks for reduced motion.

// colour sets: each burst uses one set, so it looks planned rather than random
const PALETTES = [
  ['#fde68a', '#fbbf24', '#f59e0b'], // gold
  ['#fbcfe8', '#f472b6', '#db2777'], // pink
  ['#ddd6fe', '#a78bfa', '#6366f1'], // violet
  ['#bae6fd', '#38bdf8', '#0284c7'], // sky
  ['#a7f3d0', '#34d399', '#059669'], // mint
  ['#fecdd3', '#fb7185', '#e11d48'], // rose
]
const GRAVITY = 0.055
const TRAIL = 7 // positions kept per spark
const LAUNCH_GAP = 230 // ms between rockets

const random = (min, max) => min + Math.random() * (max - min)
const pick = (list) => list[Math.floor(Math.random() * list.length)]

/** Unit directions for one burst shape, with a speed factor each. */
function shape(kind, count) {
  const points = []
  for (let i = 0; i < count; i += 1) {
    const t = (Math.PI * 2 * i) / count
    if (kind === 'heart') {
      // the classic heart curve, scaled to about 1
      const x = 16 * Math.sin(t) ** 3
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
      points.push({ x: x / 17, y: y / 17, speed: 1 })
    } else if (kind === 'ring') {
      points.push({ x: Math.cos(t), y: Math.sin(t), speed: 1 })
    } else {
      // peony and willow: a filled ball, sparks at different speeds
      const a = t + random(-0.08, 0.08)
      points.push({ x: Math.cos(a), y: Math.sin(a), speed: random(0.45, 1) })
    }
  }
  return points
}

/**
 * @param {object} [options]
 * @param {number} [options.bursts] how many fireworks, one after another
 * @param {boolean} [options.grand] the final celebration: bigger, and one heart
 */
export function fireworks({ bursts = 3, grand = false } = {}) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  canvas.className = 'fireworks'
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  document.body.append(canvas)

  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const width = window.innerWidth
  const height = window.innerHeight
  canvas.width = width * ratio
  canvas.height = height * ratio
  ctx.scale(ratio, ratio)

  const scale = Math.min(width, height) / 700 // bigger screens, bigger bursts
  const rockets = []
  const sparks = []

  // plan the rockets: hearts spread across the screen; the final celebration ends with a big one in the middle
  for (let i = 0; i < bursts; i += 1) {
    const finale = grand && i === bursts - 1
    rockets.push({
      at: i * LAUNCH_GAP + (finale ? 250 : 0),
      x: finale ? width / 2 : width * random(0.15, 0.85),
      y: height + 10,
      targetY: finale ? height * 0.34 : height * random(0.18, 0.45),
      kind: 'heart',
      size: finale ? 1.6 : random(0.7, 1.15),
      palette: finale ? PALETTES[1] : PALETTES[(i * 2 + Math.floor(Math.random() * 2)) % PALETTES.length],
      done: false,
      trail: [],
    })
  }

  function explode(rocket) {
    const count = Math.round(56 + 30 * (rocket.size - 0.7)) // bigger hearts, more sparks
    const power = (rocket.kind === 'heart' ? 6.6 : rocket.kind === 'willow' ? 5.8 : 7) * scale * rocket.size
    for (const p of shape(rocket.kind, count)) {
      sparks.push({
        x: rocket.x,
        y: rocket.y,
        vx: p.x * power * p.speed,
        vy: p.y * power * p.speed,
        drag: rocket.kind === 'willow' ? 0.955 : 0.965,
        gravity: GRAVITY * (rocket.kind === 'willow' ? 1.6 : rocket.kind === 'heart' ? 0.5 : 1),
        life: 1,
        decay: random(0.011, 0.017) * (rocket.kind === 'willow' ? 0.75 : 1),
        size: random(2, 3.2) * Math.max(scale, 0.8),
        colour: Math.random() < 0.2 ? rocket.palette[0] : pick(rocket.palette.slice(1)),
        twinkle: Math.random() < 0.35,
        trail: [],
      })
    }
    // a soft glow where it burst
    sparks.push({ glow: true, x: rocket.x, y: rocket.y, life: 1, decay: 0.06, size: 46 * scale, colour: rocket.palette[1] })
  }

  let start = null
  let last = null
  function frame(now) {
    start ??= now
    const elapsed = now - start
    // movement is per 1/60 s, so it looks the same on 60 Hz and 120 Hz screens
    const dt = last === null ? 1 : Math.min(3, (now - last) / (1000 / 60))
    last = now
    ctx.clearRect(0, 0, width, height)
    ctx.lineCap = 'round'

    // rockets climbing with a sparkling tail
    for (const r of rockets) {
      if (r.done || elapsed < r.at) continue
      r.trail.push({ x: r.x, y: r.y })
      if (r.trail.length > 10) r.trail.shift()
      r.y -= Math.max(3, (r.y - r.targetY) * 0.075) * Math.max(scale, 0.8) * dt
      r.x += Math.sin(elapsed / 90 + r.at) * 0.4 * dt
      for (let i = 1; i < r.trail.length; i += 1) {
        ctx.globalAlpha = (i / r.trail.length) * 0.8
        ctx.strokeStyle = r.palette[1]
        ctx.lineWidth = 2.4 * (i / r.trail.length)
        ctx.beginPath()
        ctx.moveTo(r.trail[i - 1].x, r.trail[i - 1].y)
        ctx.lineTo(r.trail[i].x, r.trail[i].y)
        ctx.stroke()
      }
      if (r.y - r.targetY < 4) {
        r.done = true
        explode(r)
      }
    }

    // sparks
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i]
      s.life -= s.decay * dt
      if (s.life <= 0) {
        sparks.splice(i, 1)
        continue
      }
      if (s.glow) {
        const radius = s.size * (1.6 - s.life * 0.6)
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius)
        g.addColorStop(0, s.colour)
        g.addColorStop(1, 'rgba(255, 255, 255, 0)')
        ctx.globalAlpha = s.life * 0.5
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(s.x, s.y, radius, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      s.trail.push({ x: s.x, y: s.y })
      if (s.trail.length > TRAIL) s.trail.shift()
      const drag = s.drag ** dt
      s.vx *= drag
      s.vy = s.vy * drag + s.gravity * dt
      s.x += s.vx * dt
      s.y += s.vy * dt

      // fading tail
      ctx.strokeStyle = s.colour
      for (let t = 1; t < s.trail.length; t += 1) {
        ctx.globalAlpha = s.life * (t / s.trail.length) * 0.6
        ctx.lineWidth = s.size * (t / s.trail.length)
        ctx.beginPath()
        ctx.moveTo(s.trail[t - 1].x, s.trail[t - 1].y)
        ctx.lineTo(s.trail[t].x, s.trail[t].y)
        ctx.stroke()
      }
      // bright head (some of them twinkle as they fade)
      const flicker = s.twinkle && s.life < 0.6 ? (Math.random() < 0.5 ? 0.25 : 1) : 1
      ctx.globalAlpha = Math.min(1, s.life * 1.4) * flicker
      ctx.fillStyle = s.colour
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size * 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    if (rockets.every((r) => r.done) && sparks.length === 0) {
      canvas.remove()
      return
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
