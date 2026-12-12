import { clamp, TAU } from '../game/math'

export const thighLength = 0.5,
  shinLength = 0.493,
  footHeight = 0.17

// Phase follows actual travel, so a planted foot travels backward at the
// same speed as the pelvis moves forward. Flight and stance have different
// durations, especially at a sprint.
export function footstep(
  phase: number,
  walk: number,
  sprint: number,
  crouch: number,
  infected: boolean,
  side: number,
  direction = 1,
) {
  const stride = TAU / (infected ? 4.26 : 3.57 - sprint * 0.75)
  const stance = infected ? 0.594 : 0.54 - sprint * 0.145 + crouch * 0.047
  const t = (((phase / TAU + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1
  const up = clamp((t - stance) / (1 - stance))
  const arc = Math.sin(up * Math.PI)
  const front = t < stance ? 0.5 - t / stance : -0.5 * Math.cos(up * Math.PI)
  const step = stride * stance * front
  const lift = (infected ? (side < 0 ? 0.128 : 0.068) : 0.149 + 0.136 * sprint - 0.092 * crouch) * arc
  return {
    z: step * walk * direction + (1 - walk) * side * 0.055 + 0.058 * crouch,
    x: side * (0.045 - 0.032 * walk + 0.078 * crouch),
    lift: lift * walk,
    pitch: arc * (0.15 + 0.42 * Math.cos(up * Math.PI)) * (0.64 + 0.35 * sprint) * walk * direction,
  }
}
export type Footstep = ReturnType<typeof footstep>

// Account for extension at heel strike before solving the two-bone chain.
export function hipLimit(foot: Footstep) {
  return footHeight + foot.lift + Math.sqrt((thighLength + shinLength - 0.006) ** 2 - foot.z ** 2 - foot.x ** 2)
}
export function solveLeg(hip: number, foot: Footstep) {
  const dy = hip - footHeight - foot.lift
  const v = Math.hypot(dy, foot.x)
  const d = Math.hypot(v, foot.z)
  const a = thighLength,
    b = shinLength
  const angle = (c: number) => Math.acos(clamp(c, -1, 1))
  const knee = Math.PI - angle((a * a + b * b - d * d) / (2 * a * b))
  const upper = -Math.atan2(foot.z, v) - angle((a * a + d * d - b * b) / (2 * a * d))
  return { roll: Math.atan2(foot.x, dy), upper, knee, ankle: foot.pitch - upper - knee }
}
