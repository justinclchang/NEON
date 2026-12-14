export const meta = { game: "NEON//PROTOCOL", minPlayers: 2, maxPlayers: 10 };
const LIMIT = 24;
const SPEED = 0.72;
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function freshPlayer(id, index) {
  const team = index % 2;
  return { id, x: team === 0 ? -8 : 8, z: (index % 5 - 2) * 3, yaw: team === 0 ? Math.PI / 2 : -Math.PI / 2, hp: 100, kills: 0, deaths: 0, team, alive: true };
}
export function setup(players) {
  return { players: players.map((id, i) => freshPlayer(id, i)), score: [0, 0], target: 10, tick: 0, mode: "core" };
}
export function validateAction(state, playerId, action) {
  if (!action || typeof action !== "object") return { ok: false, error: "invalid action" };
  if (action.type === "join") {
    if (state.players.some(p => p.id === playerId)) return { ok: false, error: "already joined" };
    if (state.players.length >= 10) return { ok: false, error: "room full" };
    return { ok: true };
  }
  const p = state.players.find(p => p.id === playerId);
  if (!p) return { ok: false, error: "player not in match" };
  if (action.type === "move") {
    if (!p.alive) return { ok: false, error: "respawning" };
    const x = Number(action.x), z = Number(action.z), yaw = Number(action.yaw);
    if (![x,z,yaw].every(Number.isFinite) || Math.abs(x) > 1 || Math.abs(z) > 1 || Math.abs(yaw) > Math.PI * 8) return { ok: false, error: "invalid movement input" };
    return { ok: true };
  }
  if (action.type === "respawn") {
    if (p.alive) return { ok: false, error: "already alive" };
    return { ok: true };
  }
  if (action.type === "shoot") {
    if (!p.alive) return { ok: false, error: "respawning" };
    const yaw = Number(action.yaw);
    if (!Number.isFinite(yaw) || Math.abs(yaw) > Math.PI * 8) return { ok: false, error: "invalid aim" };
    return { ok: true };
  }
  return { ok: false, error: "unknown action" };
}
export function applyAction(state, playerId, action) {
  if (action.type === "join") return { ...state, players: [...state.players, freshPlayer(playerId, state.players.length)] };
  const players = state.players.map(p => ({ ...p }));
  const me = players.find(p => p.id === playerId);
  if (action.type === "respawn") {
    const team = me.team;
    me.x = team === 0 ? -8 : 8;
    me.z = 0;
    me.yaw = team === 0 ? Math.PI / 2 : -Math.PI / 2;
    me.hp = 100;
    me.alive = true;
  }
  if (action.type === "move") {
    const length = Math.hypot(action.x, action.z) || 1;
    me.x = clamp(me.x + (action.x / length) * SPEED, -LIMIT, LIMIT);
    me.z = clamp(me.z + (action.z / length) * SPEED, -LIMIT, LIMIT);
    me.yaw = action.yaw;
  }
  if (action.type === "shoot") {
    me.yaw = action.yaw;
    let target = null, best = 999;
    for (const enemy of players) {
      if (enemy.team === me.team || !enemy.alive) continue;
      const dx = enemy.x - me.x, dz = enemy.z - me.z;
      const dist = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(angle - me.yaw), Math.cos(angle - me.yaw));
      if (dist < 18 && Math.abs(diff) < 0.24 && dist < best) { target = enemy; best = dist; }
    }
    if (target) {
      target.hp = Math.max(0, target.hp - 34);
      if (target.hp === 0) {
        target.alive = false; target.deaths += 1; me.kills += 1; state = { ...state, score: state.score.map((v,i) => i === me.team ? v + 1 : v) };
      }
    }
  }
  return { ...state, players, tick: state.tick + 1 };
}
export function isGameOver(state) {
  const winner = state.score[0] >= state.target ? 0 : state.score[1] >= state.target ? 1 : null;
  return winner === null ? { over: false } : { over: true, winner: `team-${winner}`, score: state.score };
}
export function viewFor(state, playerId) {
  return { players: state.players, score: state.score, target: state.target, you: playerId, mode: state.mode };
}
