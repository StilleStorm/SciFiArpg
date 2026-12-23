/**
 * Enemy AI: wander near home, notice the player inside the aggro radius, chase or keep range, attack, go home
 * when led too far. Simple obstacle steering, group spacing, defect and elite mechanics, escalation, claim
 * rotation, existence drift, first-meeting footnotes. `updateEnemyAi` is the one entry (systems/enemies.ts).
 */
import { staged } from '../combat/claims';
import { RECLAIM_S } from '../combat/dispute';
import { applyStatus, getStatus, isSilenced, isStunned, statusSpeedMul } from '../combat/status';
import type { Bus } from '../core/events';
import type { Rng } from '../core/rng';
import { clamp } from '../core/vec';
import type { Enemy, Grid } from '../entities';
import { t } from '../i18n';
import { attack, standOff } from '../systems/combat';
import { enemySpeedMul } from '../heroes/quirks';
import { aggroMul } from '../world/laws';
import { resolveMove } from '../world/pages';
import type { RunState } from '../world/run';
import { isAnomalia } from './anomalia/state';
import { assemble, assembleBoss, serialOf } from './assemble';
import { bossBodyOf } from './bossBody';
import { tickBoss } from './bosses';
import {
  AURA_DMG_MUL,
  AURA_RADIUS,
  CLAIM_ROTATE_S,
  DEFECTS,
  ELITES,
  eliteWord,
  ESCALATE_S,
  SPONSOR_SPEED_MUL,
  enemyName,
  pickClaim,
  tierStats,
} from './families';
import { NIEPOTWIERDZONY_E, NIEPOTWIERDZONY_EVERY_S, NIEPOTWIERDZONY_HOLD_S, ODNAWIALNY_QUIET_S, ODNAWIALNY_RATE, SHARED_AFFIXES, WIELOKROTNY_SHOTS, affixSpeedMul, affixTempoMul, hasAffix, ownAffixes, ownsAffix } from './elites';
import { pinExistence } from './hooks';
import { applyTierStats } from './make';
import { namedRecord } from './named';
import { bindEliteDeaths, tickReturns, trackElite } from './spawn';
import { fireShot, updateEnemyProjectiles } from './projectiles';
import { defectLearned, rtOf } from './runtime';
import type { RangedSpec } from './partsBase';
import { callTurns, TURNS, waitStep } from './turns';

const WANDER_RADIUS = 120;
const LEASH = 480;
const LEASH_HOME_S = 6;
const WAKE_RADIUS = 100;
/** Seconds after being drawn in during which an untouched enemy minds its own business instead of charging. */
const SETTLE_S = 1.6;
const MEET_RANGE = 300;
const MEET_RANGE_SEES_DEFECTS = 620;
const MEET_GAP_S = 2.5;
const BOSS_AGGRO = 700;

interface Target {
  x: number;
  y: number;
  r: number;
  /** The enemy being chased, when it is not the player (a taunting copy). */
  enemy: Enemy | null;
  player: boolean;
}

/** The ranged weapon of an enemy, resolved once. */
export function rangedOf(e: Enemy): RangedSpec | null {
  const rt = rtOf(e);
  if (rt.ranged === undefined) {
    const a = e.boss ? assembleBoss(bossBodyOf(e, e.family), e.seed) : assemble(e.seed, e.family, e.tier);
    rt.ranged = a.ranged ?? null;
  }
  return rt.ranged;
}

export function aggroRadius(s: RunState, e: Enemy): number {
  const base = e.boss ? BOSS_AGGRO : tierStats(e.family, e.tier).aggro;
  return base * (e.defect === 'loud' ? 2 : 1) * aggroMul(s);
}

function findTarget(s: RunState, e: Enemy): Target | null {
  const p = s.player;
  const taunt = getStatus(e, 'przeczytane');
  if (taunt && taunt.source !== null && taunt.source !== p.id) {
    const other = s.enemies.find((o) => o.id === taunt.source);
    if (other) return { x: other.x, y: other.y, r: other.r, enemy: other, player: false };
    const sum = s.summons.find((o) => o.id === taunt.source);
    if (sum) return { x: sum.x, y: sum.y, r: sum.r, enemy: null, player: false };
  }
  if (p.suspended || s.status !== 'running') return null;
  return { x: p.x, y: p.y, r: p.r, enemy: null, player: true };
}

// ---------- timed traits (exported for tests) ----------

/** Existence drifts to a new value every few seconds; a pin (confirm / mark) overrides it. */
export function tickExistence(e: Enemy, rng: Rng, dt: number): void {
  if (e.existence === undefined) return;
  const rt = rtOf(e);
  if (rt.ePin) {
    rt.ePin.t -= dt;
    e.existence = rt.ePin.value;
    if (rt.ePin.t <= 0) rt.ePin = null;
    return;
  }
  rt.eTimer -= dt;
  if (rt.eTimer <= 0) {
    rt.eTimer = rng.range(2, 4.5);
    rt.eTarget = rng.range(0.3, 1);
  }
  e.existence = clamp(e.existence + (rt.eTarget - e.existence) * Math.min(1, dt * 1.5), 0.3, 1);
}

/**
 * Elite niepotwierdzony: every 6 s it stops being confirmed and for 2 s exists at 0.3 (the existence pin, so a hero's confirm
 * overrides it). A body of another family has no existence of its own: it takes one for the flicker and gives it back after.
 * Runs before tickExistence, which applies the pin.
 */
export function tickNiepotwierdzony(e: Enemy, dt: number): void {
  if (e.boss || !ownsAffix(e, 'niepotwierdzony')) return;
  const rt = rtOf(e);
  if (rt.nieOn) {
    if (rt.ePin) return;
    rt.nieOn = false;
    rt.nieT = NIEPOTWIERDZONY_EVERY_S;
    if (e.family !== 'wygenerowane') e.existence = undefined;
    return;
  }
  rt.nieT -= dt;
  if (rt.nieT > 0 || rt.ePin) return;
  rt.nieOn = true;
  if (e.existence === undefined) e.existence = NIEPOTWIERDZONY_E;
  pinExistence(e, NIEPOTWIERDZONY_E, NIEPOTWIERDZONY_HOLD_S);
}

/** A notification left alive climbs to the next tier every ESCALATE_S seconds. Returns true when it did. */
export function tickEscalation(e: Enemy, rng: Rng, bus: Bus, dt: number): boolean {
  if (e.escalateIn === undefined || e.boss) return false;
  e.escalateIn -= dt;
  if (e.escalateIn > 0) return false;
  if (e.tier >= 4) {
    e.escalateIn = undefined;
    return false;
  }
  e.tier += 1;
  applyTierStats(e, true);
  e.claim = pickClaim(rng, 'powiadomienia', e.tier);
  rtOf(e).offTopicShown = false;
  e.escalateIn = e.tier < 4 ? ESCALATE_S : undefined;
  bus.emit('enemy:escalated', { id: e.id, tier: e.tier, x: e.x, y: e.y });
  return true;
}

/** Elites swap their claim every CLAIM_ROTATE_S seconds (a new bubble, drawn in). */
export function tickClaimRotation(e: Enemy, rng: Rng, dt: number): boolean {
  if (!e.elite || e.boss || rtOf(e).returned) return false; // the one that came back keeps its "Oddzwaniam"
  const rt = rtOf(e);
  rt.claimT -= dt;
  if (rt.claimT > 0) return false;
  rt.claimT = CLAIM_ROTATE_S;
  e.claim = pickClaim(rng, e.family, e.tier, e.claim?.base ?? e.claim?.textKey, rt.body);
  if (ownsAffix(e, 'dwuetapowy')) e.claim = staged(e.claim);
  rtOf(e).offTopicShown = false;
  return true;
}

/** A refuted enemy that is still up finds another claim after a while (RECLAIM_S), so there is always something to answer. */
export function tickReclaim(e: Enemy, rng: Rng, dt: number): boolean {
  const rt = rtOf(e);
  if (e.claim?.struck !== true || rt.returned) return false;
  rt.reclaimT = (rt.reclaimT ?? (e.boss ? RECLAIM_S.boss : RECLAIM_S.common)) - dt;
  if (rt.reclaimT > 0) return false;
  delete rt.reclaimT;
  e.claim = pickClaim(rng, e.family, e.tier ?? 1, e.claim.base ?? e.claim.textKey, rt.body);
  if (ownsAffix(e, 'dwuetapowy')) e.claim = staged(e.claim);
  rt.offTopicShown = false;
  return true;
}

function tickDefects(s: RunState, e: Enemy, dt: number, engaged: boolean): void {
  const rt = rtOf(e);
  const ai = s.rngs.ai;
  rt.spin = Math.max(0, rt.spin - dt);
  if (rt.fwWalk > 0) rt.fwWalk = Math.max(0, rt.fwWalk - dt);
  if (e.defect === 'firmware') {
    rt.fwT -= dt;
    if (rt.fwT <= 0) {
      rt.fwT = 1;
      if (engaged && rt.fwWalk <= 0 && ai.chance(0.2)) {
        rt.fwWalk = 1;
        const a = ai.range(0, Math.PI * 2);
        rt.fwDir = { x: Math.cos(a), y: Math.sin(a) };
      }
    }
  }
  if (e.defect === 'overheat') {
    if (!engaged && rt.heatPhase === 'cool') {
      rt.heatT = 5;
    } else {
      rt.heatT -= dt;
      if (rt.heatT <= 0) {
        if (rt.heatPhase === 'cool') {
          rt.heatPhase = 'hot';
          rt.heatT = 3;
        } else if (rt.heatPhase === 'hot') {
          rt.heatPhase = 'stall';
          rt.heatT = 2;
          applyStatus(e, 'zablokowany', 2, null);
        } else {
          rt.heatPhase = 'cool';
          rt.heatT = 5;
        }
      }
    }
  }
}

// ---------- first meetings ----------

interface Meetings {
  keys: Set<string>;
  last: number;
}
const meetings = new WeakMap<RunState, Meetings>();

function meet(s: RunState, e: Enemy, bus: Bus): void {
  // the Anomalia's bodies have their own notes (the duel of footnotes, the face's and phase 3's meet): no family or boss first-meet
  if (isAnomalia(e)) return;
  let m = meetings.get(s);
  if (!m) {
    m = { keys: new Set(), last: -99 };
    meetings.set(s, m);
  }
  if (s.time - m.last < MEET_GAP_S) return;
  const d = Math.hypot(e.x - s.player.x, e.y - s.player.y);
  const note = (key: string, text: string): void => {
    m.keys.add(key);
    m.last = s.time;
    bus.emit('footnote', { text });
  };
  if (e.boss) {
    const key = `boss:${e.family}`;
    if (!m.keys.has(key) && d < MEET_RANGE * 1.7) note(key, t(`enemies.boss.${bossBodyOf(e, e.family)}.meet`));
    return;
  }
  if (d > (s.player.seesDefects ? MEET_RANGE_SEES_DEFECTS : MEET_RANGE)) return;
  const fk = `family:${e.family}`;
  if (!m.keys.has(fk) && d < MEET_RANGE) {
    note(fk, t(`enemies.family.${e.family}.meet`));
    return;
  }
  // The Konsultant reads the defect at first sight; everyone else only after the first hit on that kind.
  if (e.defect) {
    const dk = `defect:${e.defect}`;
    if (!m.keys.has(dk) && (s.player.seesDefects || defectLearned(s, e.defect))) {
      const def = DEFECTS[e.defect];
      note(dk, t('enemies.defect.footnote', { serial: serialOf(e.seed), cause: t(def.causeKey), effect: t(def.effectKey), vuln: t(`combat.type.${def.vuln}`) }));
      return;
    }
  }
  const rt = rtOf(e);
  if (rt.named) {
    const nk = `named:${e.id}`;
    if (!m.keys.has(nk) && d < MEET_RANGE) {
      const body = assemble(e.seed, e.family, e.tier).body;
      const affixes = ownAffixes(e).map((a) => eliteWord(a, body)).join(', ');
      note(nk, t('enemies.named.footnote', { name: rt.named.name, affixes }));
      const rec = namedRecord(s, e.id);
      if (rec) bus.emit('elite:named', { id: e.id, x: e.x, y: e.y, name: rec.name });
      return;
    }
  }
  if (rt.packSize && !m.keys.has('pack') && d < MEET_RANGE) {
    note('pack', t('enemies.pack.footnote'));
    return;
  }
  if (e.elite && !rt.named) {
    const ek = `elite:${e.elite.affix}`;
    if (!m.keys.has(ek) && d < MEET_RANGE) {
      const body = assemble(e.seed, e.family, e.tier).body;
      note(ek, t('enemies.elite.footnote', { serial: serialOf(e.seed), name: enemyName(body, e.elite.affix), effect: t(`${ELITES[e.elite.affix].prefix}.effect`) }));
    }
  }
}

// ---------- steering ----------

/** Move e one step toward (tx, ty) at `speed`, bending around inked obstacles. Returns true if it moved. */
function steerStep(s: RunState, e: Enemy, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const dl = Math.hypot(dx, dy);
  if (dl < 1 || speed <= 0) return false;
  let ux = dx / dl;
  let uy = dy / dl;
  for (const o of s.page.obstacles) {
    for (const c of o.colliders) {
      const ox = e.x - c.x;
      const oy = e.y - c.y;
      const od = Math.hypot(ox, oy);
      const look = c.r + e.r + 26;
      if (od >= look || od < 1e-6) continue;
      const toward = -(ux * ox + uy * oy) / od;
      if (toward <= 0.15) continue;
      // slide along the circle on the side that agrees with where we want to go
      let tx2 = -oy / od;
      let ty2 = ox / od;
      if (tx2 * ux + ty2 * uy < 0) {
        tx2 = -tx2;
        ty2 = -ty2;
      }
      const w = ((look - od) / look) * toward * 1.8;
      ux += tx2 * w + (ox / od) * w * 0.5;
      uy += ty2 * w + (oy / od) * w * 0.5;
    }
  }
  const ul = Math.hypot(ux, uy) || 1;
  const step = Math.min(speed * dt, dl);
  e.x += (ux / ul) * step;
  e.y += (uy / ul) * step;
  if (Math.abs(ux) > 0.15) e.facing = ux > 0 ? 1 : -1;
  return true;
}

/** Two figures stand at least this far apart, centre to centre, so each can be seen and read. */
const ELBOW = 58;
/** Keep apart from neighbours so a wave does not stack on one pixel. */
function separate(e: Enemy, grid: Grid<Enemy>, near: Enemy[]): void {
  near.length = 0;
  for (const o of grid.query(e.x, e.y, ELBOW + e.r, near)) {
    if (o === e) continue;
    const ox = e.x - o.x;
    const oy = e.y - o.y;
    const od = Math.hypot(ox, oy) || 0.5;
    const min = Math.max((e.r + o.r) * 1.05, ELBOW + (e.boss || o.boss ? 20 : 0));
    if (od >= min) continue;
    const push = ((min - od) / 2) * 0.6;
    e.x += (ox / od) * push;
    e.y += (oy / od) * push;
  }
}

// ---------- one enemy ----------

function tickEnemy(s: RunState, e: Enemy, grid: Grid<Enemy>, near: Enemy[], bus: Bus, dt: number): void {
  const rt = rtOf(e);
  const ai = s.rngs.ai;
  rt.age += dt;
  tickNiepotwierdzony(e, dt);
  if (!e.boss) tickExistence(e, ai, dt);
  tickEscalation(e, ai, bus, dt);
  tickClaimRotation(e, ai, dt);
  tickReclaim(e, ai, dt);
  if (e.claim && ownsAffix(e, 'dwuetapowy')) e.claim = staged(e.claim); // a claim set afresh (escalation) needs its two steps again
  rt.shootT -= dt;
  meet(s, e, bus);

  const tg = findTarget(s, e);
  const dp = tg ? Math.hypot(tg.x - e.x, tg.y - e.y) : Infinity;
  const taunted = getStatus(e, 'przeczytane') !== undefined && tg !== null;
  const aggro = aggroRadius(s, e);
  if (rt.leash > 0) rt.leash -= dt;
  if (!e.boss && rt.leash <= 0 && Math.hypot(e.x - e.home.x, e.y - e.home.y) > LEASH) rt.leash = LEASH_HOME_S;
  const settling = rt.age < SETTLE_S && e.hp >= e.hpMax && !taunted;
  const chasing = tg !== null && rt.leash <= 0 && !rt.asleep && !settling && (taunted || dp < (e.mode === 'chase' ? aggro * 1.3 : aggro));
  e.mode = chasing ? 'chase' : 'wander';

  tickDefects(s, e, dt, chasing);
  if (e.boss) tickBoss(s, e, bus, dt);
  e.attackCooldown = rt.baseCooldown / (rt.atkSpeed * (rt.heatPhase === 'hot' ? 2 : 1) * affixTempoMul(e));
  if (hasAffix(e, 'odnawialny') && e.hp < e.hpMax && s.time - rt.hurtAt > ODNAWIALNY_QUIET_S) {
    e.hp = Math.min(e.hpMax, e.hp + e.hpMax * ODNAWIALNY_RATE * dt);
  }

  if (isStunned(e)) {
    e.moving = false;
    return;
  }
  if (e.windup !== undefined) {
    e.moving = false; // it stands while it raises a blow
    return;
  }
  if (rt.asleep) {
    if (tg && dp < WAKE_RADIUS) rt.asleep = false;
    else {
      e.moving = false;
      return;
    }
  }

  let speed = rt.baseSpeed * statusSpeedMul(e) * rt.speedMul * (rt.limped ? 0.6 : 1) * affixSpeedMul(e, SPONSOR_SPEED_MUL) * enemySpeedMul(s, e);
  if (rt.heatPhase === 'stall') speed = 0;
  let tx = e.x;
  let ty = e.y;
  let mv = 0;
  let face: 1 | -1 | 0 = 0;
  const ranged = rangedOf(e);

  if (rt.fwWalk > 0) {
    tx = e.x + rt.fwDir.x * 40;
    ty = e.y + rt.fwDir.y * 40;
    mv = speed * 0.8;
  } else if (rt.leash > 0) {
    tx = e.home.x;
    ty = e.home.y;
    mv = speed * 0.85;
  } else if (chasing && tg) {
    if (ranged) {
      const want = ranged.range * 0.7;
      if (dp > ranged.range * 0.85) {
        tx = tg.x;
        ty = tg.y;
        mv = speed;
      } else if (dp < want * 0.55) {
        tx = e.x - (tg.x - e.x);
        ty = e.y - (tg.y - e.y);
        mv = speed * 0.7;
      }
    } else if (rt.waits && !tg.enemy) {
      const go = waitStep(e.x - tg.x, e.y - tg.y);
      tx = go < 0 ? e.x * 2 - tg.x : tg.x;
      ty = go < 0 ? e.y * 2 - tg.y : tg.y;
      mv = go === 0 ? 0 : go < 0 ? speed * TURNS.back : speed;
      face = tg.x > e.x ? 1 : -1;
    } else if (dp > Math.max(e.attackRange * 0.75 + tg.r, standOff(e, tg.r))) {
      tx = tg.x;
      ty = tg.y;
      mv = speed;
    }
  } else {
    e.wanderTimer -= dt;
    if (e.wanderTimer <= 0) {
      e.wanderTimer = ai.range(1.5, 3.5);
      e.wanderTarget = ai.chance(0.3)
        ? null
        : { x: e.home.x + ai.range(-WANDER_RADIUS, WANDER_RADIUS), y: e.home.y + ai.range(-WANDER_RADIUS, WANDER_RADIUS) };
    }
    if (e.wanderTarget) {
      tx = e.wanderTarget.x;
      ty = e.wanderTarget.y;
      mv = speed * 0.4;
      if (Math.hypot(tx - e.x, ty - e.y) < 4) e.wanderTarget = null;
    }
  }

  e.moving = mv > 0 && steerStep(s, e, tx, ty, mv, dt);
  if (face !== 0) e.facing = face; // whoever waits looks at the one it waits for
  separate(e, grid, near);
  // it argues face to face, never standing in the hero's drawing: whoever is closer than that is pushed back a little each step
  const off = standOff(e, s.player.r) - 8;
  const dh = Math.hypot(e.x - s.player.x, e.y - s.player.y);
  if (dh < off && dh > 0.01) {
    const push = Math.min(off - dh, 220 * dt);
    e.x += ((e.x - s.player.x) / dh) * push;
    e.y += ((e.y - s.player.y) / dh) * push;
  }
  resolveMove(s.page, e, e.r);

  // shots of ranged enemies (a special: silenced enemies cannot)
  if (ranged && chasing && tg && dp <= ranged.range && rt.shootT <= 0 && !isSilenced(e) && !s.law.botTime) {
    const count = e.boss ? (rt.phase >= 2 ? 5 : 3) : ownsAffix(e, 'wielokrotny') ? WIELOKROTNY_SHOTS : 1;
    fireShot(s, e, tg.x, tg.y, ranged, count);
    bus.emit('attack:started', { attackerId: e.id, attacker: 'enemy', x: e.x, y: e.y, tx: tg.x, ty: tg.y, ranged: true });
    rt.shootT = (ranged.cooldown / (rt.atkSpeed * (rt.heatPhase === 'hot' ? 2 : 1) * affixTempoMul(e))) * ai.range(0.85, 1.2);
  }

  // a taunting copy can be hit too (melee against the player is handled by systems/combat.ts)
  if (tg?.enemy && e.attackTimer <= 0 && !s.law.botTime && dp <= e.attackRange + tg.r + e.r) {
    attack(s, bus, e, tg.enemy);
  }
}

/** Per step: auras, every enemy, then the shots in flight. */
export function updateEnemyAi(s: RunState, grid: Grid<Enemy>, bus: Bus, dt: number): void {
  const list = [...s.enemies];
  bindEliteDeaths(s, bus);
  tickReturns(s, bus);
  const byId = new Map<number, Enemy>();
  for (const e of list) {
    rtOf(e).dmgMult = 1;
    byId.set(e.id, e);
    if (e.elite) trackElite(s, e);
  }
  // pack minions borrow the aura and tempo affixes of a living leader
  for (const e of list) {
    const rt = rtOf(e);
    const lead = rt.packOf !== undefined ? byId.get(rt.packOf) : undefined;
    rt.shared = lead ? ownAffixes(lead).filter((a) => SHARED_AFFIXES.includes(a)) : [];
  }
  for (const a of list) {
    if (!ownsAffix(a, 'zweryfikowany')) continue;
    for (const o of list) {
      if (o === a) continue;
      if (Math.hypot(o.x - a.x, o.y - a.y) < AURA_RADIUS || rtOf(o).packOf === a.id) rtOf(o).dmgMult = AURA_DMG_MUL;
    }
  }
  callTurns(s, bus, (e) => rangedOf(e) !== null);
  const near: Enemy[] = [];
  for (const e of list) {
    if (s.enemies.includes(e)) tickEnemy(s, e, grid, near, bus, dt);
  }
  updateEnemyProjectiles(s, bus, dt);
}
