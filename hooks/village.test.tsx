import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'snow-village',
  component: 'Pane',
  requestId: 'snow-village',
  props: {
    title: '작업 마을',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('도구를 쓰면 메인 건물 라벨이 바뀌고 불이 켜져요', async ($, on) => {
  on('command.register', () => ({ value: { command: 'village' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('clock.now', () => ({ value: 1000 }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/a/b/register.tsx' })

  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const row = await term.find({ type: 'Text', text: /메인 세션/ })
  expect(row?.text).toContain('읽는 중: register.tsx')
  expect(row?.text).toContain('💡')
  await term.unmount()

  for (const surface of ['desktop', 'mobile', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const svg = await ui.find({ type: 'Svg' })
    expect(svg).toBeTruthy()
    await ui.unmount()
  }
})
