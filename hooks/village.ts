// 마을 그림(SVG)과 건물 목록 계산. 순수 함수만 있어요.
import type { Building } from '../types'

export const LOTS = 8
export const W = 680
export const H = 450
// 그림이 커질 수 있는 최대 배율. 패널이 이보다 좁으면 패널 폭에 맞춰져요.
export const DRAW_SCALE = 3

// 건물 자리 8곳 (화면 좌표, 땅에 닿는 가운데). 0번은 메인 세션.
const LOT_XY: ReadonlyArray<readonly [number, number]> = [
  [340, 205],
  [175, 250],
  [505, 250],
  [340, 300],
  [130, 345],
  [550, 345],
  [250, 390],
  [430, 390],
]

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// 글자 폭 어림(한글은 넓게).
const textWidth = (s: string, size: number) => {
  let w = 0
  for (const ch of s) w += /[ᄀ-ᇿ　-鿿가-힯＀-￯]/.test(ch) ? size : size * 0.58
  return w
}

export const cut = (s: string, n: number) => {
  const one = s.replace(/\s+/g, ' ').trim()
  const chars = [...one]
  return chars.length > n ? chars.slice(0, n - 1).join('') + '…' : one
}

// 같은 값이면 늘 같은 결과가 나오는 난수(눈송이 위치용).
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

const pt = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`

const PALETTE = ['#ff5d6c', '#ffd34e', '#5be38a', '#5ab8ff', '#c38bff']

function building(b: Building, cx: number, cy: number): string {
  const big = b.kind === 'main'
  const w = big ? 56 : 44
  const d = big ? 28 : 22
  const h = big ? 58 : b.kind === 'task' ? 36 : 46
  const roofH = big ? 30 : 24
  const lit = b.isActive
  const wall = b.kind === 'agent' ? ['#53598a', '#3c4170'] : b.kind === 'task' ? ['#5b5175', '#433a5c'] : ['#5f668f', '#454c78']
  const L = (u: number, v: number) => pt(cx - w + u * w, cy + u * d - v)
  const R = (u: number, v: number) => pt(cx + u * w, cy + d - u * d - v)
  const apex = pt(cx, cy - h - roofH)
  const win = (side: 'L' | 'R', u1: number, u2: number, v1: number, v2: number, i: number) => {
    const P = side === 'L' ? L : R
    const fill = lit ? '#ffd27a' : b.isDone ? '#242845' : '#2d3256'
    const glow = lit ? ' filter="url(#glow)"' : ''
    const flick = lit
      ? `<animate attributeName="opacity" values="1;0.82;1;0.95;1" dur="${(2.6 + i * 0.7).toFixed(1)}s" repeatCount="indefinite"/>`
      : ''
    return `<polygon points="${P(u1, v1)} ${P(u2, v1)} ${P(u2, v2)} ${P(u1, v2)}" fill="${fill}"${glow}>${flick}</polygon>`
  }
  const parts: string[] = []
  // 땅에 비치는 불빛
  if (lit) {
    parts.push(
      `<ellipse cx="${cx}" cy="${cy + d + 6}" rx="${w + 26}" ry="${d + 12}" fill="url(#halo)"><animate attributeName="opacity" values="0.75;1;0.75" dur="3s" repeatCount="indefinite"/></ellipse>`,
    )
  }
  parts.push(`<ellipse cx="${cx}" cy="${cy + d * 0.5}" rx="${w + 8}" ry="${d + 4}" fill="#0c1030" opacity="0.35"/>`)
  // 벽
  parts.push(`<polygon points="${L(0, 0)} ${L(1, 0)} ${L(1, h)} ${L(0, h)}" fill="${wall[0]}"/>`)
  parts.push(`<polygon points="${R(0, 0)} ${R(1, 0)} ${R(1, h)} ${R(0, h)}" fill="${wall[1]}"/>`)
  // 창문
  const rows: Array<readonly [number, number]> = big ? [[0.3, 0.62], [0.68, 0.9]] : [[0.38, 0.75]]
  let i = 0
  for (const [a, z] of rows) {
    parts.push(win('L', 0.14, 0.38, h * a, h * z, i++))
    parts.push(win('L', 0.58, 0.82, h * a, h * z, i++))
    parts.push(win('R', 0.56, 0.82, h * a, h * z, i++))
  }
  // 문
  parts.push(
    `<polygon points="${R(0.16, 0)} ${R(0.38, 0)} ${R(0.38, h * 0.42)} ${R(0.16, h * 0.42)}" fill="${lit ? '#8a5a2e' : '#2b2440'}"/>`,
  )
  // 지붕(눈 덮임)
  parts.push(`<polygon points="${L(0, h)} ${L(1, h)} ${apex}" fill="#e8eefc"/>`)
  parts.push(`<polygon points="${R(0, h)} ${R(1, h)} ${apex}" fill="#c3cdea"/>`)
  parts.push(`<polygon points="${L(0, h)} ${pt(cx, cy - d - h)} ${R(1, h)} ${apex}" fill="#f4f7ff" opacity="0.5"/>`)
  // 굴뚝 연기(일하는 중)
  if (lit) {
    const sx = cx + w * 0.42
    const sy = cy - h - roofH * 0.45
    parts.push(`<rect x="${sx - 4}" y="${sy - 12}" width="8" height="14" fill="#3a3f66"/>`)
    for (let k = 0; k < 3; k++) {
      parts.push(
        `<circle cx="${sx}" cy="${sy - 14}" r="4" fill="#cfd6ee" opacity="0"><animate attributeName="cy" values="${sy - 14};${sy - 46}" dur="3s" begin="${k}s" repeatCount="indefinite"/><animate attributeName="r" values="3;9" dur="3s" begin="${k}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.55;0" dur="3s" begin="${k}s" repeatCount="indefinite"/></circle>`,
      )
    }
  }
  // 처마 전구(일하는 중이면 깜빡임)
  const bulbs = big ? 9 : 7
  for (let k = 0; k <= bulbs; k++) {
    const u = k / bulbs
    const [x = 0, y = 0] = (u <= 0.5 ? L(u * 2, h - 2) : R((u - 0.5) * 2, h - 2)).split(',').map(Number)
    const color = PALETTE[k % PALETTE.length]
    if (lit) {
      parts.push(
        `<circle cx="${x}" cy="${y + 3}" r="2.4" fill="${color}" filter="url(#glow)"><animate attributeName="opacity" values="1;0.25;1" dur="${(1.2 + (k % 3) * 0.4).toFixed(1)}s" begin="${(k * 0.17).toFixed(2)}s" repeatCount="indefinite"/></circle>`,
      )
    } else {
      parts.push(`<circle cx="${x}" cy="${y + 3}" r="2" fill="#3b4068"/>`)
    }
  }
  // 라벨
  const name = cut(b.name, 16)
  const act = cut(b.activity, 22)
  const lw = Math.min(196, Math.max(textWidth(name, 12) + 26, textWidth(act, 10.5) + 16, 70))
  const ly = cy - h - roofH - 46
  const lx = cx - lw / 2
  const dot = lit ? '#5be38a' : b.isDone ? '#8b93b8' : '#5a6290'
  parts.push(
    `<g class="label">` +
      `<line x1="${cx}" y1="${ly + 38}" x2="${cx}" y2="${cy - h - roofH + 2}" stroke="#9aa3d6" stroke-opacity="0.45" stroke-width="1"/>` +
      `<rect x="${lx.toFixed(1)}" y="${ly}" width="${lw.toFixed(1)}" height="38" rx="7" fill="#141833" fill-opacity="0.9" stroke="${lit ? '#ffd27a' : '#4a5182'}" stroke-opacity="${lit ? 0.85 : 0.6}"/>` +
      `<circle cx="${(lx + 11).toFixed(1)}" cy="${ly + 13}" r="3.6" fill="${dot}">${lit ? '<animate attributeName="opacity" values="1;0.35;1" dur="1.4s" repeatCount="indefinite"/>' : ''}</circle>` +
      `<text x="${(lx + 20).toFixed(1)}" y="${ly + 17}" font-size="12" font-weight="700" fill="#f2f4ff">${esc(name)}</text>` +
      `<text x="${(lx + 8).toFixed(1)}" y="${ly + 31}" font-size="10.5" fill="${lit ? '#ffe2a6' : '#a3abd3'}">${esc(act)}</text>` +
      `<title>${esc(b.name)} — ${esc(b.activity)}</title>` +
      `</g>`,
  )
  return `<g>${parts.join('')}</g>`
}

function tree(x: number, y: number, s = 1): string {
  const t = (dy: number, hw: number, hh: number) =>
    `<polygon points="${pt(x, y - dy - hh * s)} ${pt(x - hw * s, y - dy)} ${pt(x + hw * s, y - dy)}" fill="#1f4a46"/>` +
    `<polygon points="${pt(x, y - dy - hh * s)} ${pt(x - hw * s * 0.55, y - dy - hh * s * 0.45)} ${pt(x + hw * s * 0.55, y - dy - hh * s * 0.45)}" fill="#eef3ff"/>`
  return `<g><rect x="${x - 2 * s}" y="${y - 4 * s}" width="${4 * s}" height="${6 * s}" fill="#3a2c2a"/>${t(2 * s, 13, 16)}${t(12 * s, 10, 14)}${t(21 * s, 7, 12)}</g>`
}

function lamp(x: number, y: number): string {
  return (
    `<rect x="${x - 1}" y="${y - 26}" width="2" height="26" fill="#2a2f4e"/>` +
    `<circle cx="${x}" cy="${y - 28}" r="3.2" fill="#9fd0ff" filter="url(#glow)"/>` +
    `<ellipse cx="${x}" cy="${y + 2}" rx="16" ry="6" fill="#9fd0ff" opacity="0.12"/>`
  )
}

type Rect = { x: number; y: number; w: number; h: number }

function snow(count: number, v: Rect, k: number): string {
  const r = rng(7)
  const out: string[] = []
  for (let n = 0; n < count; n++) {
    const x = v.x + 4 * k + r() * (v.w - 28 * k)
    const size = (0.8 + r() * 1.9) * k
    const dur = 7 + r() * 9
    const sway = (6 + r() * 14) * k
    const begin = -(r() * dur)
    out.push(
      `<circle cx="0" cy="0" r="${size.toFixed(2)}" fill="#ffffff" opacity="${(0.55 + r() * 0.45).toFixed(2)}">` +
        `<animateTransform attributeName="transform" type="translate" values="${x.toFixed(1)},${(v.y + 2 * k).toFixed(1)}; ${(x + sway).toFixed(1)},${(v.y + v.h / 2).toFixed(1)}; ${x.toFixed(1)},${(v.y + v.h - 2 * k).toFixed(1)}" dur="${dur.toFixed(1)}s" begin="${begin.toFixed(1)}s" repeatCount="indefinite"/>` +
        `</circle>`,
    )
  }
  return out.join('')
}

function stars(v: Rect, k: number): string {
  const r = rng(42)
  let s = ''
  for (let n = 0; n < 28; n++) {
    const x = v.x + 4 * k + r() * (v.w - 28 * k)
    const y = v.y + r() * Math.min(120, v.h * 0.3)
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((0.5 + r()) * k).toFixed(2)}" fill="#fff" opacity="0.6"><animate attributeName="opacity" values="0.2;0.8;0.2" dur="${(2 + r() * 4).toFixed(1)}s" repeatCount="indefinite"/></circle>`
  }
  return s
}

// 다각형을 그림 테두리(0..W, 0..H) 안으로 잘라요. 앱이 SVG 자르기를 무시해도 밖으로 안 나가게.
type P = readonly [number, number]
function clipTo(poly: readonly P[], v: Rect): string {
  const x0 = v.x, y0 = v.y, x1 = v.x + v.w, y1 = v.y + v.h
  const edges: Array<[(q: P) => boolean, (a: P, b: P) => P]> = [
    [q => q[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [q => q[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [q => q[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [q => q[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ]
  let out: P[] = [...poly]
  for (const [inside, cross] of edges) {
    const src = out
    out = []
    src.forEach((cur, i) => {
      const prev = src[(i + src.length - 1) % src.length] as P
      if (inside(cur)) {
        if (!inside(prev)) out.push(cross(prev, cur))
        out.push(cur)
      } else if (inside(prev)) {
        out.push(cross(prev, cur))
      }
    })
  }
  return out.map(q => pt(q[0], q[1])).join(' ')
}

// 선 하나를 두께 있는 사각형으로(그래야 테두리로 자를 수 있어요).
function band(a: P, b: P, width: number): P[] {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const len = Math.hypot(dx, dy) || 1
  const nx = (-dy / len) * width / 2, ny = (dx / len) * width / 2
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]
}

// 건물이 있는 곳만 보이게 확대할 범위. 건물이 적으면 크게 확대돼요.
export function cropOf(xys: ReadonlyArray<readonly [number, number]>): Rect {
  if (xys.length === 0) return { x: 0, y: 0, w: W, h: H }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [cx, cy] of xys) {
    x0 = Math.min(x0, cx - 115); x1 = Math.max(x1, cx + 115)
    y0 = Math.min(y0, cy - 165); y1 = Math.max(y1, cy + 60)
  }
  let w = Math.max(380, x1 - x0, ((y1 - y0) * W) / H)
  w = Math.min(W, w)
  const h = (w * H) / W
  const x = Math.min(Math.max((x0 + x1) / 2 - w / 2, 0), W - w)
  const y = Math.min(Math.max((y0 + y1) / 2 - h / 2, 0), H - h)
  return { x, y, w, h }
}


export function villageSvg(list: readonly Building[]): string {
  const active = list.filter(b => b.isActive).length
  const placed = list
    .filter(b => b.slot >= 0 && b.slot < LOTS)
    .map(b => ({ b, xy: LOT_XY[b.slot] ?? ([340, 300] as const) }))
    .sort((a, z) => a.xy[1] - z.xy[1])
  const v = cropOf(placed.map(p => p.xy))
  const k = v.w / W // 1보다 작으면 확대된 거예요(장식·글자 크기를 맞춰요)
  const inside = (x: number, y: number, m: number) => x - m >= v.x && x + m <= v.x + v.w && y - m * 2 >= v.y && y + m * 0.5 <= v.y + v.h
  // 아이소메트릭 땅(마름모)과 길: 모두 보이는 범위 안으로 잘라서 그려요.
  const ground = `<polygon points="${clipTo([[W / 2, 120], [W + 60, 290], [W / 2, H + 170], [-60, 290]], v)}" fill="#c9d3ec"/>`
  const ground2 = `<polygon points="${clipTo([[W / 2, 126], [W + 50, 290], [W / 2, H + 160], [-50, 290]], v)}" fill="#bcc7e4"/>`
  const road =
    `<polygon points="${clipTo(band([40, 260], [340, 410], 16), v)}" fill="#a7b2d2" opacity="0.8"/>` +
    `<polygon points="${clipTo(band([340, 410], [640, 260], 16), v)}" fill="#a7b2d2" opacity="0.8"/>` +
    `<polygon points="${clipTo(band([340, 150], [340, 420], 12), v)}" fill="#a7b2d2" opacity="0.6"/>`
  const trees: Array<[number, number, number]> = [[60, 300, 1.1], [620, 300, 1.1], [250, 175, 0.9], [440, 172, 0.9], [30, 380, 1.2], [655, 395, 1.2]]
  const lamps: Array<[number, number]> = [[255, 312], [430, 312]]
  const deco =
    trees.filter(([x, y]) => inside(x, y, 18)).map(([x, y, sc]) => tree(x, y, sc)).join('') +
    lamps.filter(([x, y]) => inside(x, y, 17)).map(([x, y]) => lamp(x, y)).join('')
  const title = `작업 마을 · 건물 ${list.length}채 · 불 켜진 곳 ${active}`
  const f = 12 * Math.max(k, 0.6)
  const moonX = v.x + v.w - 30 * k
  const moonY = v.y + 38 * k
  // 그림 자체 크기를 크게 적어 두면 패널 폭에 맞춰 줄어들어요. 그래서 넓은 패널도 꽉 채워요.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}" width="${W * DRAW_SCALE}" height="${H * DRAW_SCALE}" preserveAspectRatio="xMidYMid meet" overflow="hidden" font-family="'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif">` +
    `<defs>` +
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset="1" stop-color="#2a3170"/></linearGradient>` +
    `<radialGradient id="halo"><stop offset="0" stop-color="#ffcf6b" stop-opacity="0.55"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>` +
    `<filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `<clipPath id="frame"><rect x="${v.x.toFixed(1)}" y="${v.y.toFixed(1)}" width="${v.w.toFixed(1)}" height="${v.h.toFixed(1)}" rx="${(10 * k).toFixed(1)}"/></clipPath>` +
    `</defs>` +
    `<g clip-path="url(#frame)">` +
    `<rect x="${v.x.toFixed(1)}" y="${v.y.toFixed(1)}" width="${v.w.toFixed(1)}" height="${v.h.toFixed(1)}" fill="url(#sky)"/>` +
    stars(v, k) +
    `<circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="${(16 * k).toFixed(1)}" fill="#f4f1d8" opacity="0.9"/><circle cx="${(moonX - 7 * k).toFixed(1)}" cy="${(moonY - 5 * k).toFixed(1)}" r="${(15 * k).toFixed(1)}" fill="#151b44" opacity="0.9"/>` +
    ground + ground2 + road +
    `<g>${placed.map(p => building(p.b, p.xy[0], p.xy[1])).join('')}</g>` +
    deco +
    snow(70, v, k) +
    `<rect x="${(v.x + 10 * k).toFixed(1)}" y="${(v.y + 10 * k).toFixed(1)}" rx="${(8 * k).toFixed(1)}" width="${(textWidth(title, f) + 20 * k).toFixed(1)}" height="${(f + 14 * k).toFixed(1)}" fill="#0b0f2a" fill-opacity="0.75" stroke="#3d4580" stroke-width="${k.toFixed(2)}"/>` +
    `<text x="${(v.x + 20 * k).toFixed(1)}" y="${(v.y + 10 * k + f + 3 * k).toFixed(1)}" font-size="${f.toFixed(1)}" font-weight="700" fill="#e9ecff">${esc(title)}</text>` +
    `</g>` +
    `</svg>`
  )
}

// ── 건물 목록 계산 ──

export const MAIN_ID = 'main'

export function mainBuilding(now: number): Building {
  return { id: MAIN_ID, kind: 'main', name: '메인 세션', activity: '쉬는 중', isActive: false, isDone: false, slot: 0, updatedAt: now }
}

// 건물을 고치거나 새로 짓기. 자리가 없으면 끝난 건물 중 가장 오래된 것을 비워요.
export function upsert(
  list: readonly Building[],
  id: string,
  patch: Partial<Omit<Building, 'id' | 'slot'>>,
  base: Omit<Building, 'slot' | 'updatedAt' | 'id'> | null,
  now: number,
): Building[] {
  const withMain = list.some(b => b.id === MAIN_ID) ? [...list] : [mainBuilding(now), ...list]
  const at = withMain.findIndex(b => b.id === id)
  if (at >= 0) {
    withMain[at] = { ...(withMain[at] as Building), ...patch, updatedAt: now }
    return withMain
  }
  if (!base) return withMain
  const used = new Set(withMain.map(b => b.slot))
  let slot = -1
  for (let s = 1; s < LOTS; s++) if (!used.has(s)) { slot = s; break }
  let next = withMain
  if (slot < 0) {
    const victims = withMain
      .filter(b => b.id !== MAIN_ID)
      .sort((a, z) => Number(a.isActive) - Number(z.isActive) || Number(z.isDone) - Number(a.isDone) || a.updatedAt - z.updatedAt)
    const out = victims[0]
    if (!out) return withMain
    slot = out.slot
    next = withMain.filter(b => b.id !== out.id)
  }
  return [...next, { ...base, ...patch, id, slot, updatedAt: now }]
}

export function remove(list: readonly Building[], id: string): Building[] {
  return id === MAIN_ID ? [...list] : list.filter(b => b.id !== id)
}

// 도구 호출을 사람 말로.
export function describeTool(tool: string, input: Record<string, unknown>): string {
  const s = (k: string) => (typeof input[k] === 'string' ? (input[k] as string) : '')
  const base = (p: string) => p.split('/').filter(Boolean).pop() ?? p
  switch (tool) {
    case 'Bash':
      return `명령 실행: ${s('description') || s('command')}`
    case 'Read':
      return `읽는 중: ${base(s('file_path'))}`
    case 'Edit':
    case 'MultiEdit':
      return `고치는 중: ${base(s('file_path'))}`
    case 'Write':
      return `쓰는 중: ${base(s('file_path'))}`
    case 'Grep':
      return `찾는 중: ${s('pattern')}`
    case 'Glob':
      return `파일 찾기: ${s('pattern')}`
    case 'Agent':
    case 'Task':
      return `에이전트 보냄: ${s('description')}`
    case 'WebSearch':
      return `웹 검색: ${s('query')}`
    case 'WebFetch':
      return '웹 페이지 읽는 중'
    case 'TaskCreate':
    case 'TaskUpdate':
    case 'TodoWrite':
      return '할 일 목록 정리'
    case 'Skill':
      return `스킬 사용: ${s('skill')}`
    default:
      return tool.startsWith('mcp__') ? `도구: ${tool.split('__').pop()}` : `도구: ${tool}`
  }
}
