// Shared mutable game state. Modules attach their pieces here to avoid circular imports.
export const G = { enemies: new Map(), others: new Map(), nodes: [], inter: [], projs: [], timers: [], hostFlags: {}, hour: 9, now: 0, cam: { yaw: 0, pitch: .3, dist: 8, lastDrag: -9 }, input: { x: 0, y: 0, attack: false }, ui: {} };
