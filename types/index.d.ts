export type BuildingKind = 'main' | 'agent' | 'task'

export type Building = {
  id: string
  kind: BuildingKind
  name: string
  activity: string
  isActive: boolean
  isDone: boolean
  slot: number
  updatedAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'snow-village': { town: Shaped<Building[]> }
  }
}
