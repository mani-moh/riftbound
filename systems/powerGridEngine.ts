import type { BuildPieceType, PlacedBuild } from '../types';

/**
 * Deterministic BFS Base Power Grid & Distribution Engine (Phase 3, Pass 24).
 * Zero React dependency, zero per-frame allocations when cached on build mutations.
 *
 * Design philosophy (graceful fallback):
 *   - Unpowered consumer modules still operate at 100% baseline.
 *   - Powered / Overclocked modules gain +35% bonus performance (or module-specific perks).
 *   - Generators transmit directly up to 18m; Power Relays bridge hops up to 24m.
 */

export type PowerRole = 'generator' | 'relay' | 'consumer' | 'none';
export type PowerStatus = 'overclocked' | 'brownout' | 'offline';

export interface PowerPieceSpec {
  role: PowerRole;
  watts: number; // Positive generatedW for generators, positive drawW for consumers, 0 for relays
  radius: number;
  terminalY: number;
  bonusDesc: string;
}

export const GENERATOR_LINK_RADIUS = 18;
export const RELAY_LINK_RADIUS = 24;
export const OVERCLOCK_BONUS_MULT = 1.35;

export const POWER_SPECS: Readonly<Partial<Record<BuildPieceType, PowerPieceSpec>>> = Object.freeze({
  // Generators
  solar_panel: {
    role: 'generator',
    watts: 30,
    radius: GENERATOR_LINK_RADIUS,
    terminalY: 1.15,
    bonusDesc: '+30W Solar Output',
  },
  rift_generator: {
    role: 'generator',
    watts: 85,
    radius: GENERATOR_LINK_RADIUS,
    terminalY: 2.25,
    bonusDesc: '+85W Rift Reactor Output',
  },
  // Relay
  power_relay: {
    role: 'relay',
    watts: 0,
    radius: RELAY_LINK_RADIUS,
    terminalY: 2.75,
    bonusDesc: 'Bridges grid links up to 24m',
  },
  // Consumers
  turret: {
    role: 'consumer',
    watts: 15,
    radius: 0,
    terminalY: 1.28,
    bonusDesc: '+35% Fire Rate & +20% Range',
  },
  cryo_turret: {
    role: 'consumer',
    watts: 20,
    radius: 0,
    terminalY: 1.32,
    bonusDesc: '+35% Fire Rate & Frost AoE Splash',
  },
  shield_gen: {
    role: 'consumer',
    watts: 20,
    radius: 0,
    terminalY: 1.55,
    bonusDesc: '+40% Shield Regen & +4m Radius',
  },
  healing_beacon: {
    role: 'consumer',
    watts: 15,
    radius: 0,
    terminalY: 1.55,
    bonusDesc: '+40% Heal Rate & Clears DoTs',
  },
  laser_tripwire: {
    role: 'consumer',
    watts: 10,
    radius: 0,
    terminalY: 0.92,
    bonusDesc: 'Auto-rearms every 4s',
  },
  teleporter: {
    role: 'consumer',
    watts: 15,
    radius: 0,
    terminalY: 0.42,
    bonusDesc: 'Zero-cooldown warp',
  },
  blast_door: {
    role: 'consumer',
    watts: 5,
    radius: 0,
    terminalY: 2.65,
    bonusDesc: 'Auto-opens within 4.5m',
  },
});

export interface PowerNetworkSummary {
  id: number;
  generatedW: number;
  consumedW: number;
  efficiency: number; // 0..1
  status: PowerStatus;
  nodeIds: string[];
}

export interface PowerNodeState {
  buildId: string;
  role: PowerRole;
  watts: number;
  status: PowerStatus;
  networkId: number | null;
  efficiency: number; // 0..1
  bonusMultiplier: number; // 1.0 baseline, up to 1.35 overclocked
}

export interface PowerLink {
  key: string;
  fromId: string;
  toId: string;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  active: boolean;
  overloaded: boolean;
}

export interface PowerGridSnapshot {
  networks: PowerNetworkSummary[];
  nodeStates: Map<string, PowerNodeState>;
  powerLinks: PowerLink[];
  totalGeneratedW: number;
  totalConsumedW: number;
  overallStatus: PowerStatus;
}

export function createEmptyPowerGrid(): PowerGridSnapshot {
  return {
    networks: [],
    nodeStates: new Map(),
    powerLinks: [],
    totalGeneratedW: 0,
    totalConsumedW: 0,
    overallStatus: 'offline',
  };
}

export function getPowerSpec(type: BuildPieceType): PowerPieceSpec | undefined {
  return POWER_SPECS[type];
}

function getLinkRangeBetween(roleA: PowerRole, roleB: PowerRole): number {
  if (roleA === 'relay' || roleB === 'relay') return RELAY_LINK_RADIUS;
  return GENERATOR_LINK_RADIUS;
}

/** Format a crisp compact label for the Upgrade / Repair inspect card. */
export function formatPowerNodeLabel(
  buildType: BuildPieceType,
  nodeState: PowerNodeState | undefined,
): { text: string; status: PowerStatus | '' } {
  const spec = POWER_SPECS[buildType];
  if (!spec || spec.role === 'none') return { text: '', status: '' };
  if (spec.role === 'generator') {
    const st: PowerStatus = nodeState?.status ?? 'overclocked';
    return {
      text: `+${spec.watts}W GEN · ${st === 'brownout' ? 'BROWNOUT' : 'ONLINE'}`,
      status: st,
    };
  }
  if (spec.role === 'relay') {
    const st: PowerStatus = nodeState?.status ?? 'offline';
    return {
      text: `RELAY (24m) · ${st.toUpperCase()}`,
      status: st,
    };
  }
  const st: PowerStatus = nodeState?.status ?? 'offline';
  if (st === 'overclocked') {
    return { text: `${spec.watts}W · OVERCLOCKED +35%`, status: 'overclocked' };
  }
  if (st === 'brownout') {
    const bonusPct = Math.round(((nodeState?.bonusMultiplier ?? 1) - 1) * 100);
    return { text: `${spec.watts}W · BROWNOUT (+${bonusPct}%)`, status: 'brownout' };
  }
  return { text: `${spec.watts}W · UNPOWERED`, status: 'offline' };
}

/**
 * Pure BFS power-distribution solver.
 * Connects generators (18m direct) and power_relays (24m relay hop) into discrete networks.
 * Consumers attach to reachable generators/relays without re-transmitting power across gaps.
 */
export function computePowerGrid(builds: readonly PlacedBuild[]): PowerGridSnapshot {
  const nodeStates = new Map<string, PowerNodeState>();
  if (!builds || builds.length === 0) {
    return createEmptyPowerGrid();
  }

  interface PowerNodeRef {
    build: PlacedBuild;
    spec: PowerPieceSpec;
  }

  const powerNodes: PowerNodeRef[] = [];
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    const spec = POWER_SPECS[b.type];
    if (!spec || spec.role === 'none') continue;
    powerNodes.push({ build: b, spec });
  }

  if (powerNodes.length === 0) {
    return createEmptyPowerGrid();
  }

  const visited = new Set<string>();
  const networks: PowerNetworkSummary[] = [];
  const linkMap = new Map<string, { a: PowerNodeRef; b: PowerNodeRef; networkId: number }>();

  const registerLink = (a: PowerNodeRef, b: PowerNodeRef, networkId: number) => {
    const key = a.build.id < b.build.id ? `${a.build.id}|${b.build.id}` : `${b.build.id}|${a.build.id}`;
    if (!linkMap.has(key)) {
      linkMap.set(key, { a, b, networkId });
    }
  };

  let totalGeneratedW = 0;
  let totalConsumedW = 0;

  // Build BFS networks seeded from every unvisited generator
  for (let s = 0; s < powerNodes.length; s++) {
    const seed = powerNodes[s];
    if (seed.spec.role !== 'generator' || visited.has(seed.build.id)) continue;

    const netId = networks.length + 1;
    const queue: PowerNodeRef[] = [seed];
    const netNodes: PowerNodeRef[] = [];
    visited.add(seed.build.id);

    let generatedW = 0;
    let consumedW = 0;
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      netNodes.push(cur);
      if (cur.spec.role === 'generator') generatedW += cur.spec.watts;
      else if (cur.spec.role === 'consumer') consumedW += cur.spec.watts;

      // Only generators and relays transmit power; consumers are leaf loads.
      if (cur.spec.role !== 'generator' && cur.spec.role !== 'relay') continue;

      for (let j = 0; j < powerNodes.length; j++) {
        const cand = powerNodes[j];
        if (cand.build.id === cur.build.id) continue;
        const maxDist = getLinkRangeBetween(cur.spec.role, cand.spec.role);
        const dist = Math.hypot(
          cand.build.x - cur.build.x,
          cand.build.y - cur.build.y,
          cand.build.z - cur.build.z,
        );
        if (dist > maxDist) continue;

        registerLink(cur, cand, netId);

        if (!visited.has(cand.build.id)) {
          visited.add(cand.build.id);
          queue.push(cand);
        }
      }
    }

    const efficiency =
      generatedW <= 0 ? 0 : Math.min(1, generatedW / Math.max(1, consumedW));
    const status: PowerStatus =
      generatedW <= 0 ? 'offline' : generatedW >= consumedW ? 'overclocked' : 'brownout';
    const bonusMultiplier =
      status === 'overclocked'
        ? OVERCLOCK_BONUS_MULT
        : status === 'brownout'
          ? Number((1 + (OVERCLOCK_BONUS_MULT - 1) * efficiency).toFixed(3))
          : 1.0;

    networks.push({
      id: netId,
      generatedW,
      consumedW,
      efficiency: Number(efficiency.toFixed(3)),
      status,
      nodeIds: netNodes.map((n) => n.build.id),
    });

    for (let k = 0; k < netNodes.length; k++) {
      const nn = netNodes[k];
      nodeStates.set(nn.build.id, {
        buildId: nn.build.id,
        role: nn.spec.role,
        watts: nn.spec.watts,
        status,
        networkId: netId,
        efficiency: Number(efficiency.toFixed(3)),
        bonusMultiplier: nn.spec.role === 'consumer' ? bonusMultiplier : 1.0,
      });
    }

    totalGeneratedW += generatedW;
    totalConsumedW += consumedW;
  }

  // Mark any unreachable relays/consumers as offline disconnected nodes
  for (let i = 0; i < powerNodes.length; i++) {
    const pn = powerNodes[i];
    if (nodeStates.has(pn.build.id)) continue;
    if (pn.spec.role === 'consumer') totalConsumedW += pn.spec.watts;
    nodeStates.set(pn.build.id, {
      buildId: pn.build.id,
      role: pn.spec.role,
      watts: pn.spec.watts,
      status: 'offline',
      networkId: null,
      efficiency: 0,
      bonusMultiplier: 1.0,
    });
  }

  const powerLinks: PowerLink[] = [];
  const netById = new Map<number, PowerNetworkSummary>(networks.map((n) => [n.id, n]));
  linkMap.forEach(({ a, b, networkId }, key) => {
    const net = netById.get(networkId);
    const active = Boolean(net && net.generatedW > 0);
    const overloaded = Boolean(net && net.status === 'brownout');
    powerLinks.push({
      key,
      fromId: a.build.id,
      toId: b.build.id,
      fromPos: [a.build.x, a.build.y + a.spec.terminalY, a.build.z],
      toPos: [b.build.x, b.build.y + b.spec.terminalY, b.build.z],
      active,
      overloaded,
    });
  });

  let overallStatus: PowerStatus = 'offline';
  if (totalGeneratedW > 0) {
    const anyBrownout = networks.some((n) => n.status === 'brownout');
    overallStatus = anyBrownout || totalGeneratedW < totalConsumedW ? 'brownout' : 'overclocked';
  }

  return {
    networks,
    nodeStates,
    powerLinks,
    totalGeneratedW,
    totalConsumedW,
    overallStatus,
  };
}

/**
 * Deterministic sanity check covering:
 *   1. Empty-grid zero-crash safety
 *   2. Multi-hop relay chaining across 60m+ (generator -> relay -> relay -> turret)
 *   3. Overclock bonus activation (1.35×)
 *   4. Brownout efficiency scaling (30W / 40W = 0.75 efficiency)
 *   5. Disconnected island isolation & link deduplication
 */
export function runPowerGridSanityCheck(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const assert = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };

  // 1. Empty grid safety
  const empty = computePowerGrid([]);
  assert(
    empty.networks.length === 0 &&
      empty.powerLinks.length === 0 &&
      empty.totalGeneratedW === 0 &&
      empty.totalConsumedW === 0 &&
      empty.overallStatus === 'offline',
    'Empty power grid check failed',
  );

  const mk = (id: string, type: BuildPieceType, x: number, z = 0, y = 0): PlacedBuild => ({
    id,
    type,
    theme: 'Neon',
    x,
    y,
    z,
    rotY: 0,
    hp: 200,
    maxHp: 200,
  });

  // 2. Multi-hop relay chain + overclocked consumers (85W feeding 15W + 20W = 35W)
  const g1 = mk('gen1', 'rift_generator', 0);
  const r1 = mk('rel1', 'power_relay', 20);
  const r2 = mk('rel2', 'power_relay', 42);
  const t1 = mk('tur1', 'turret', 62);       // 15W
  const c1 = mk('cryo1', 'cryo_turret', 62, 6); // 20W
  const chainGrid = computePowerGrid([g1, r1, r2, t1, c1]);
  const t1State = chainGrid.nodeStates.get('tur1');
  const c1State = chainGrid.nodeStates.get('cryo1');
  assert(
    chainGrid.networks.length === 1 &&
      chainGrid.networks[0].generatedW === 85 &&
      chainGrid.networks[0].consumedW === 35 &&
      chainGrid.networks[0].status === 'overclocked' &&
      t1State?.status === 'overclocked' &&
      t1State.bonusMultiplier === 1.35 &&
      c1State?.status === 'overclocked' &&
      c1State.bonusMultiplier === 1.35,
    `Multi-hop overclock chain failed: ${JSON.stringify(chainGrid.networks)}`,
  );

  // Check link deduplication (no duplicate a|b & b|a pairs)
  const keys = new Set(chainGrid.powerLinks.map((l) => l.key));
  assert(keys.size === chainGrid.powerLinks.length && chainGrid.powerLinks.length >= 4, 'Duplicate or missing powerLinks');

  // 3. Brownout efficiency scaling (30W solar feeding 2x20W shield_gen = 40W => eff 0.75)
  const s1 = mk('sol1', 'solar_panel', 0);
  const sh1 = mk('sh1', 'shield_gen', 10);
  const sh2 = mk('sh2', 'shield_gen', -10);
  const brownGrid = computePowerGrid([s1, sh1, sh2]);
  const sh1St = brownGrid.nodeStates.get('sh1');
  assert(
    brownGrid.overallStatus === 'brownout' &&
      brownGrid.networks[0].efficiency === 0.75 &&
      sh1St?.status === 'brownout' &&
      (sh1St?.bonusMultiplier ?? 0) > 1.0 &&
      (sh1St?.bonusMultiplier ?? 2) < 1.35,
    `Brownout scaling mismatch: ${JSON.stringify(brownGrid.networks[0])}`,
  );

  // 4. Disconnected island isolation (far turret > 18m with no relay stays offline)
  const farTur = mk('farTur', 'turret', 100);
  const isoGrid = computePowerGrid([g1, farTur]);
  const farSt = isoGrid.nodeStates.get('farTur');
  assert(
    isoGrid.networks.length === 1 &&
      farSt?.status === 'offline' &&
      farSt.networkId === null &&
      farSt.bonusMultiplier === 1.0 &&
      isoGrid.totalConsumedW === 15,
    `Disconnected island isolation failed: ${JSON.stringify(farSt)}`,
  );

  // 5. Format helper check
  const lbl = formatPowerNodeLabel('turret', t1State);
  assert(lbl.status === 'overclocked' && lbl.text.includes('OVERCLOCKED'), `Format helper failed: ${JSON.stringify(lbl)}`);

  return { ok: errors.length === 0, errors };
}
