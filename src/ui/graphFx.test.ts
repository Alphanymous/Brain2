import { describe, expect, it } from 'vitest'
import { depthFog, mixLit } from './graphFx'

describe('depthFog', () => {
  it('keeps far notes readable and near notes solid', () => {
    expect(depthFog(0.6)).toBeGreaterThan(0.3)
    expect(depthFog(0.6)).toBeLessThan(depthFog(1.2))
    expect(depthFog(1.7)).toBe(1)
    expect(depthFog(0.4, 0.34)).toBe(0.34)
  })
})

describe('mixLit', () => {
  it('lifts a colour toward white on the lit face, and leaves a dark face closer to itself', () => {
    const rgb: [number, number, number] = [40, 120, 180]
    const bright = mixLit(rgb, 1)
    const dim = mixLit(rgb, 0)
    expect(bright[0]).toBeGreaterThan(rgb[0])
    expect(bright[1]).toBeGreaterThan(rgb[1])
    expect(dim).toEqual(rgb)
  })
})
