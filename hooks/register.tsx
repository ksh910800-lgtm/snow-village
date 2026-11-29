import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Building } from '../types'
import { cut, describeTool, MAIN_ID, mainBuilding, remove, upsert, villageSvg } from './village'

const PANE = 'snow-village'
const TITLE = '작업 마을'
// 건물 모양(필드)을 바꾸면 태그도 바꿔요: 예전에 저장한 값을 버리고 새로 시작해요.
const town = atom({ plugin: 'snow-village', key: 'town' } as const, [], { shape: 'town-1' })

type Loose = Record<string, unknown>
const loose = (v: unknown): Loose => (v && typeof v === 'object' ? (v as Loose) : {})

let lastOpen = '아직 안 열었어요'

// 패널을 열고 결과를 기억해요. 앱이 늦게 연결되면 다시 불러요.
async function openPane($: EngineInterface, why: string): Promise<void> {
  try {
    const r = await $.ui.open({ id: PANE, title: TITLE })
    lastOpen = `${why}: ${r.isPlaced ? '화면에 놓였어요' : `대기 (${r.reason})`}`
  } catch (err) {
    lastOpen = `${why}: 실패 (${String(err).slice(0, 200)})`
  }
}

async function ensurePane($: EngineInterface, why: string): Promise<void> {
  try {
    const panes = await $.ui.panes()
    if (panes.some(p => p.id === PANE && p.isPlaced)) return
  } catch {}
  await openPane($, why)
}

export const register: Register = on => {
  const agentKey = (id: string) => `agent:${id}`
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'village', description: '작업 마을 패널 열기 (눈 내리는 마을)' })
    await $.tool.register({
      name: 'village_status',
      description: '작업 마을 패널의 상태(연결된 화면, 패널이 놓였는지, 건물 수)를 알려 줘요. 패널이 안 보일 때 확인용.',
      inputSchema: { type: 'object', properties: {} },
      isDeferred: false,
    })
    const now = await $.clock.now()
    await update($, town, list => (list.some(b => b.id === MAIN_ID) ? list : [mainBuilding(now), ...list]))
    void openPane($, '세션 시작')
    return next(e)
  })

  // PC 앱·휴대폰 앱이 나중에 연결되면 그때 다시 열어요.
  on('session.attach', async ($, e, next) => {
    const r = await next(e)
    await openPane($, `${e.surface} 연결`)
    return r
  })

  on('tool.run', { tool: 'mcp__snow-village__village_status' as never }, async $ => {
    let surfaces: readonly string[] = []
    let panes: unknown = []
    try { surfaces = await $.session.surfaces() } catch {}
    try { panes = await $.ui.panes() } catch {}
    const list = await read($, town)
    return { result: JSON.stringify({ surfaces, panes, lastOpen, buildings: list.length }) }
  })

  on('command.run', { command: 'village' }, async $ => {
    await openPane($, '/village')
    return { text: `작업 마을 패널: ${lastOpen}` }
  })

  // 서브에이전트가 생기면 건물을 지어요.
  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    if ('agentId' in r && r.agentId) {
      const now = await $.clock.now()
      const id = agentKey(r.agentId)
      await update($, town, list =>
        upsert(list, id, { name: e.description || e.subagentType, activity: `${e.subagentType} 시작`, isActive: true, isDone: false }, {
          kind: 'agent', name: e.description || e.subagentType, activity: '', isActive: true, isDone: false,
        }, now),
      )
    }
    return r
  })

  on('turn.start', async ($, e, next) => {
    const now = await $.clock.now()
    if (!e.agentId) {
      void ensurePane($, '작업 시작')
      await update($, town, list =>
        upsert(list, MAIN_ID, { isActive: true, isDone: false, activity: e.text ? `생각 중: ${cut(e.text, 30)}` : '생각 중' }, null, now),
      )
    } else {
      const id = agentKey(e.agentId)
      let name = '에이전트'
      try {
        const info = (await $.agent.list()).find(a => a.id === e.agentId)
        if (info) name = info.description || info.name || info.type
      } catch {}
      await update($, town, list =>
        upsert(list, id, { isActive: true, isDone: false, activity: '생각 중' }, {
          kind: 'agent', name, activity: '생각 중', isActive: true, isDone: false,
        }, now),
      )
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    const now = await $.clock.now()
    if (!e.agentId) {
      await update($, town, list => upsert(list, MAIN_ID, { isActive: false, activity: '쉬는 중' }, null, now))
    } else {
      await update($, town, list => upsert(list, agentKey(e.agentId as string), { isActive: false, isDone: true, activity: '일을 마쳤어요 ✓' }, null, now))
    }
    return r
  })

  on('tool.call', async ($, e, next) => {
    const input = loose(e)
    const owner = e.agentId ? agentKey(e.agentId) : MAIN_ID
    const now = await $.clock.now()
    await update($, town, list =>
      upsert(list, owner, { isActive: true, isDone: false, activity: describeTool(e.tool, input) }, e.agentId ? {
        kind: 'agent', name: '에이전트', activity: '', isActive: true, isDone: false,
      } : null, now),
    )

    const ran = await next(e)
    if (!('result' in ran) || ran.isError) return ran
    const result = loose(ran.result)
    const later = await $.clock.now()

    // 할 일(Task) 목록도 건물로 보여 줘요.
    if (e.tool === 'TaskCreate') {
      const task = loose(result.task)
      const tid = typeof task.id === 'string' ? task.id : ''
      if (tid) {
        const name = String(task.subject ?? input.subject ?? `할 일 ${tid}`)
        await update($, town, list =>
          upsert(list, `task:${tid}`, {}, { kind: 'task', name, activity: '대기 중', isActive: false, isDone: false }, later),
        )
      }
    } else if (e.tool === 'TaskUpdate') {
      const tid = String(input.taskId ?? '')
      const status = input.status
      if (tid && status === 'deleted') {
        await update($, town, list => remove(list, `task:${tid}`))
      } else if (tid) {
        const patch: Partial<Building> = {}
        if (typeof input.subject === 'string') patch.name = input.subject
        if (status === 'in_progress') {
          Object.assign(patch, { isActive: true, isDone: false, activity: typeof input.activeForm === 'string' ? input.activeForm : '진행 중' })
        } else if (status === 'completed') {
          Object.assign(patch, { isActive: false, isDone: true, activity: '완료 ✓' })
        } else if (status === 'pending') {
          Object.assign(patch, { isActive: false, isDone: false, activity: '대기 중' })
        }
        await update($, town, list =>
          upsert(list, `task:${tid}`, patch, { kind: 'task', name: patch.name ?? `할 일 ${tid}`, activity: '대기 중', isActive: false, isDone: false }, later),
        )
      }
    } else if (e.tool === 'TodoWrite') {
      const todos = Array.isArray(input.todos) ? (input.todos as unknown[]).map(loose) : []
      await update($, town, list => {
        let out = list.filter(b => !b.id.startsWith('todo:'))
        todos.slice(0, 7).forEach((t, i) => {
          const st = t.status
          out = upsert(out, `todo:${i}`, {}, {
            kind: 'task',
            name: String(t.content ?? `할 일 ${i + 1}`),
            activity: st === 'in_progress' ? String(t.activeForm ?? '진행 중') : st === 'completed' ? '완료 ✓' : '대기 중',
            isActive: st === 'in_progress',
            isDone: st === 'completed',
          }, later)
        })
        return out
      })
    }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const list = await read($, town)
    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Text bold>❄ 작업 마을 · 불 켜진 곳 {list.filter(b => b.isActive).length}</Text>
          {[...list].sort((a, z) => a.slot - z.slot).map(b => (
            <Text dimColor={!b.isActive}>
              {b.isActive ? '🏠💡' : b.isDone ? '🏠✓ ' : '🏠  '} {cut(b.name, 20)} — {cut(b.activity, 30)}
            </Text>
          ))}
        </Box>
      )
    }
    const { Box, Svg } = $.ui.resolve(e)
    const active = list.filter(b => b.isActive)
    const alt =
      `작업 마을: 건물 ${list.length}채, 불 켜진 곳 ${active.length}곳. ` +
      list.map(b => `${b.name}(${b.isActive ? '작업 중' : b.isDone ? '끝남' : '쉬는 중'}: ${b.activity})`).join(', ')
    return (
      <Box flexDirection="column">
        <Svg source={villageSvg(list)} alt={alt} isInteractive />
      </Box>
    )
  })
}
