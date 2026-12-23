import { rollDamage, type DamageType } from '../combat/damage';
import { learnDefect, rtOf } from '../enemies/runtime';
import { ownsAffix } from '../enemies/elites';
import { canMelee, enemyOutgoing, modifyDamage, onEnemyHurt } from '../enemies/hooks';
import type { Bus } from '../core/events';
import type { Grid } from '../entities';
import type { Enemy, Player } from '../entities';
import { isStunned } from '../combat/status';
import { resolveMove } from '../world/pages';
import { type RunState } from '../world/run';
import { fireAuto } from '../heroes/auto';
import { isRebuttal } from '../combat/claims';
import { killFill, meterGain, METER_REBUTTAL } from '../combat/meter';
import { heroDef } from '../heroes/defs';
import { blowDeferred, dealtMul } from '../heroes/quirks';
import { absorbShield, playerDamageMul } from '../heroes/shield';
import { onPlayerBlow } from './recovery';
import { hitSkill } from '../heroes/hitSource';
import { wearerDefence } from '../items/stats';
import { dodgesBlow } from './dodge';

type Fighter = Player | Enemy;

/** A crit shoves the enemy this far away from the player; the clause Grawitacja doradcza multiplies it. */
export const CRIT_KNOCKBACK = 12;

/** The hero's plain blows come faster and lighter than the sheet says: a steady patter under the ripostes (combat/dispute.ts). A plain blow is no argument: it never answers a claim. */
export const PLAYER_TEMPO = 0.62;
export const PLAYER_BLOW = 0.8;
/** An enemy raises itself for a blow this long before it falls, seconds; the hero who has left its reach by then is not hit. */
export const WINDUP_S = 0.45;
export const WINDUP_BOSS_S = 0.6;
/** A raised blow is seen coming, so the one that lands counts. */
export const ENEMY_BLOW = 2.2;
/** A fighter's drawing takes this much room round its collision circle: enemies stop this far from the hero, centre to centre `r + r + STAND`. */
export const STAND = 36;
export const standOff = (e: Enemy, r: number): number => e.r + r + STAND;
/** The hero reaches whoever stands face to face with him. */
const HERO_REACH = 84;
/** Slack on the reach when the blow falls, units. */
const REACH_SLACK = 12;

/** Push `e` away from (fromX, fromY) by `dist * state.law.knockbackMul` units, stopping at walls and obstacles. */
export function knockback(s: RunState, e: Enemy, fromX: number, fromY: number, dist: number): void {
  const d = Math.hypot(e.x - fromX, e.y - fromY);
  const push = dist * s.law.knockbackMul;
  if (d < 0.001 || push <= 0) return;
  e.x += ((e.x - fromX) / d) * push;
  e.y += ((e.y - fromY) / d) * push;
  resolveMove(s.page, e, e.r);
}

/** One attack: roll, apply, emit. Returns true if the defender died. */
export function attack(s: RunState, bus: Bus, attacker: Fighter, defender: Fighter): boolean {
  const guard = defender.kind === 'player' ? wearerDefence(defender, s.rngs.combat) : defender.stats; // domniemany gear may be ignored
  let res = rollDamage(attacker.stats, guard, attacker.damageType, s.rngs.combat);
  if (attacker.kind === 'player' && !res.hit) res = rollDamage(attacker.stats, guard, attacker.damageType, s.rngs.combat); // the hero seldom misses: a blow into the air reads as a fault of the game
  attacker.attackTimer = attacker.attackCooldown * (attacker.kind === 'player' ? PLAYER_TEMPO : 1);
  const dir = defender.x - attacker.x;
  // a walking player keeps facing where he walks (movement sets it every step); a turn here would flicker one frame
  if (Math.abs(dir) > 1 && !(attacker.kind === 'player' && attacker.moving)) attacker.facing = dir > 0 ? 1 : -1;
  // a ranged hero's shot announced itself when it left the hand (heroes/auto.ts); this call is only its landing
  if (!(attacker.kind === 'player' && heroDef(attacker.heroId).auto.projectile)) {
    bus.emit('attack:started', { attackerId: attacker.id, attacker: attacker.kind, x: attacker.x, y: attacker.y, tx: defender.x, ty: defender.y, ranged: false });
  }
  if (!res.hit) {
    if (defender.kind === 'enemy') bus.emit('enemy:miss', { id: defender.id });
    return false;
  }
  const dealt =
    attacker.kind === 'player' ? Math.max(1, Math.round(res.amount * PLAYER_BLOW * playerDamageMul(attacker))) : enemyOutgoing(attacker, res.amount * ENEMY_BLOW);
  return applyDamage(s, bus, defender, dealt, res.crit, attacker.kind === 'player' ? undefined : attacker.damageType, attacker.kind !== 'enemy'); // an enemy's blow earns the player no Argument
}

/** Subtract racja, emit the hit event, and handle death. Returns true if the defender died. */
export function applyDamage(s: RunState, bus: Bus, defender: Fighter, amount: number, crit: boolean, type?: DamageType, credit = true): boolean {
  const rebuttal = credit && type !== undefined && defender.kind === 'enemy' && isRebuttal(defender.claim, type);
  if (credit && defender.kind === 'enemy' && amount > 0) {
    const mul = dealtMul(s, defender); // the hero's quirk (Kartograf, Odleglosc w linii prostej)
    if (mul !== 1) amount = Math.max(1, Math.round(amount * mul));
  }
  // claims, existence, zgloszony, and the Anomalia's gate as the last word: every factor on the blow goes above this line (Q2-303)
  ({ amount, crit } = modifyDamage(bus, defender, amount, crit, type, s));
  if (rebuttal) meterGain(s, METER_REBUTTAL); // the Argument meter (combat/meter.ts)
  if (defender.kind === 'enemy' && defender.defect) learnDefect(s, defender.defect);
  if (defender.kind === 'player' && dodgesBlow(s, bus)) return false;
  if (defender.kind === 'player') amount = absorbShield(defender, amount);
  // the boss fell (victoryAt set, or -1 once filed): the ticket is won, no blow may turn it into a lost one (Q2-101)
  if (defender.kind === 'player' && s.victoryAt !== null) amount = Math.min(amount, Math.max(0, defender.hp - 1));
  if (amount <= 0) return false;
  if (defender.kind === 'player') onPlayerBlow(s, bus, amount, blowDeferred(s)); // regen pauses; a held potwierdzenie may be used first (not on a blow booked for later)
  defender.hp -= amount;
  const payload = { x: defender.x, y: defender.y, amount, crit };
  const skill = hitSkill();
  if (defender.kind === 'enemy') bus.emit('enemy:hit', { id: defender.id, ...payload, ...(skill !== null ? { skill } : {}) });
  else bus.emit('player:hit', payload);
  if (defender.hp > 0) {
    if (defender.kind === 'enemy') {
      onEnemyHurt(s, bus, defender, type);
      if (crit && !defender.boss) knockback(s, defender, s.player.x, s.player.y, CRIT_KNOCKBACK);
    }
    return false;
  }
  if (defender.kind === 'enemy') killEnemy(s, bus, defender);
  else killPlayer(s, bus, defender);
  return true;
}

export function killEnemy(s: RunState, bus: Bus, e: Enemy): void {
  const i = s.enemies.indexOf(e);
  if (i < 0) return;
  s.enemies.splice(i, 1);
  // An oddzwaniajacy that will return is paid on its second fall only (player, 2026-11-30): no kill, meter, drop, xp or quest kill now.
  const callsBack = ownsAffix(e, 'oddzwaniajacy') && !rtOf(e).returned;
  if (!callsBack) {
    s.kills++;
    meterGain(s, killFill(e.boss ? 'boss' : e.elite ? 'elite' : 'common'));
  }
  bus.emit('enemy:died', { id: e.id, x: e.x, y: e.y, tier: e.boss ? 'boss' : e.elite ? 'elite' : 'common', family: e.family, ...(callsBack ? { callsBack: true as const } : {}) });
  if (e.boss) bus.emit('boss:died', { id: e.id, family: e.family, x: e.x, y: e.y });
}

function killPlayer(s: RunState, bus: Bus, p: Player): void {
  s.status = 'dead';
  p.target = null;
  p.moving = false;
  bus.emit('player:died', { x: p.x, y: p.y });
}

/**
 * Auto-attack the nearest enemy in range, standing or moving (DESIGN 2): a ranged hero shoots while steering or
 * walking to a tap, a melee hero swings at whatever is within reach. Nothing in range, nothing happens. With a mouse
 * aiming (`player.aimAt`), the one in range nearest the cursor is taken instead, and an enemy clicked on (`player.focus`)
 * before any other while it is in reach.
 */
export function playerAttacks(s: RunState, grid: Grid<Enemy>, bus: Bus, dt: number): void {
  const p = s.player;
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  if (p.attackTimer > 0 || isStunned(p)) return;
  let nearest: Enemy | null = null;
  let best = Infinity;
  const from = p.aimAt ?? p;
  for (const e of grid.query(p.x, p.y, Math.max(p.attackRange, HERO_REACH))) {
    if (e.id === p.focus) {
      nearest = e;
      break;
    }
    const d = Math.hypot(e.x - from.x, e.y - from.y);
    if (d < best) {
      best = d;
      nearest = e;
    }
  }
  if (nearest && !fireAuto(s, p, nearest, bus)) attack(s, bus, p, nearest);
}

export function enemiesAttack(s: RunState, bus: Bus, dt: number): void {
  const p = s.player;
  for (const e of [...s.enemies]) {
    e.attackTimer = Math.max(0, e.attackTimer - dt);
    if (s.status !== 'running' || p.suspended || !canMelee(s, e)) {
      delete e.windup;
      continue;
    }
    const far = Math.hypot(p.x - e.x, p.y - e.y) - Math.max(e.attackRange, standOff(e, 0) + 8) - p.r;
    if (e.windup !== undefined) {
      e.windup -= dt;
      if (e.windup > 0) continue;
      delete e.windup;
      if (far <= REACH_SLACK) attack(s, bus, e, p);
      else e.attackTimer = e.attackCooldown * 0.6;
      continue;
    }
    if (e.attackTimer > 0 || far > 0) continue;
    e.windup = e.boss ? WINDUP_BOSS_S : WINDUP_S;
  }
}
