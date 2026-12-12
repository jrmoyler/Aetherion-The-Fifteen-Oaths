/**
 * The Ability Framework on the sandbox bridge — JS, postMessage and URL.
 *
 *   window.matrix.framework.compile('linear/ice')        → CompiledAbility
 *   window.matrix.framework.fuse(a, b)                    → { ok, reaction, tier, def }
 *   window.matrix.framework.castFused(a, b)               → casts both on one spot so they compose
 *   window.matrix.framework.passives.attach('thorns')     → { player: […], wizard: […] }
 *   window.matrix.framework.ai.explain()                  → the duel brain's scoring table
 *   window.matrix.framework.simulate([a, b], { versus })  → Balance Simulator report or duel
 *   window.matrix.framework.graph(uid)                    → SVG string
 *   window.matrix.framework.wire.encode(event) / decode(bytes)
 *
 *   message  { matrix: 'framework', op: 'fuse', a, b }  →  { matrix: 'framework', op, result }
 *   URL      &compose=0  &passives=thorns,kindling  &cpuPassives=last-stand
 *
 * Reference: docs/framework/sandbox-integration.md
 */
import { elementOf } from '../config/elements.js';

const list = (value) => String(value ?? '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9-]+$/.test(s));

/** JSON-safe copy of a result for postMessage (frozen compiled objects clone fine; functions do not). */
const plain = (value) => (value instanceof Uint8Array || typeof value === 'string' || value === null || value === undefined ? value : JSON.parse(JSON.stringify(value)));

export function installFrameworkBridge(app, framework, { matrix = globalThis.window?.matrix } = {}) {
  const post = (message) => {
    const w = globalThis.window;
    if (w?.parent && w.parent !== w) w.parent.postMessage({ ...message, pack: 'sandbox' }, '*');
  };

  /** Reach both casts share: inside both reaches, 60% of the shorter. */
  function sharedDistance(a, b) {
    const pa = framework.compile(a);
    const pb = framework.compile(b);
    const min = Math.max(pa.def.extra?.minRange ?? 0, pb.def.extra?.minRange ?? 0) + 0.5;
    const max = Math.min(pa.range || 12, pb.range || 12);
    return Math.max(min, Math.min(max, max * 0.6));
  }

  /**
   * Cast A, then B, at the same spot ahead of the caster, so the two landings
   * fall inside the composition window and distance. Resolves with what each
   * cast did and what the pair fuses into.
   */
  async function castFused(a, b, options = {}) {
    if (!matrix?.cast) throw new Error('the matrix bridge is not installed');
    const fusion = framework.fuse(a, b);
    const distance = Number.isFinite(options.distance) ? options.distance : sharedDistance(a, b);
    const before = framework.compositions.length;
    // Load both first (a first select can take seconds), so the two casts land
    // inside the composition window rather than one load apart.
    if (matrix.select) {
      await matrix.select(b);
      await matrix.select(a);
    }
    const firstFired = await matrix.cast(a, { distance });
    if (options.gap > 0) await new Promise((resolve) => setTimeout(resolve, options.gap * 1000));
    const secondFired = await matrix.cast(b, { distance });
    return {
      fired: [!!firstFired, !!secondFired],
      distance: Math.round(distance * 100) / 100,
      compose: framework.composeEnabled,
      expect: fusion.ok ? fusion.reaction : null,
      reasons: fusion.reasons,
      composedSoFar: framework.compositions.length - before
    };
  }

  const api = {
    get kit() {
      return framework.kit;
    },
    state: () => framework.state(),
    ready: () => framework.buildKit(),
    compile: (input) => framework.compile(input),
    fuse: (a, b, opts) => framework.fuse(a, b, opts),
    castFused,
    compose: (options) => (options ? framework.setCompose(options) : framework.composeState()),
    compositions: () => framework.compositions.map((c) => ({ ...c })),
    passives: {
      list: () => framework.listPassives(),
      attach: (id, holder = 'player') => framework.attachPassive(id, holder),
      detach: (id, holder = 'player') => framework.detachPassive(id, holder),
      attached: () => framework.attachedPassives(),
      log: () => framework.passiveLog.slice()
    },
    ai: {
      explain: (limit) => framework.explain(limit)
    },
    simulate: (uids, opts) => framework.simulate(uids, opts),
    graph: (input) => framework.graph(input),
    wire: {
      encode: (event, opts) => framework.encode(event, opts),
      decode: (bytes, opts) => framework.decode(bytes, opts)
    },
    elementOf: (uid) => elementOf(uid) ?? framework.kit.get(uid)?.element ?? null
  };
  if (matrix) matrix.framework = api;

  const OPS = {
    state: () => api.state(),
    compile: (d) => api.compile(d.uid ?? d.def),
    fuse: (d) => api.fuse(d.a, d.b, d.options),
    castFused: (d) => api.castFused(d.a, d.b, d.options ?? {}),
    compose: (d) => api.compose(d.options),
    compositions: () => api.compositions(),
    'passives.list': () => api.passives.list(),
    'passives.attach': (d) => api.passives.attach(d.id, d.holder),
    'passives.detach': (d) => api.passives.detach(d.id, d.holder),
    'passives.attached': () => api.passives.attached(),
    explain: (d) => api.ai.explain(d.limit),
    simulate: (d) => api.simulate(d.uids, d.options ?? {}),
    graph: (d) => api.graph(d.uid ?? d.def),
    encode: (d) => api.wire.encode(d.event, d.options),
    decode: (d) => api.wire.decode(d.bytes, d.options)
  };

  globalThis.window?.addEventListener?.('message', async (event) => {
    const data = event.data;
    if (!data || data.matrix !== 'framework') return;
    const op = OPS[data.op] ? data.op : 'state';
    try {
      const result = await OPS[op](data);
      post({ matrix: 'framework', op, id: data.id, result: plain(result) });
    } catch (error) {
      post({ matrix: 'framework', op, id: data.id, error: String(error?.message ?? error) });
    }
  });

  // URL flags.
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  if (params.get('compose') === '0') framework.setCompose({ enabled: false });
  else if (params.get('compose') === '1') framework.setCompose({ enabled: true });
  for (const [key, holder] of [['passives', 'player'], ['cpuPassives', 'wizard']]) {
    for (const id of list(params.get(key))) {
      try {
        framework.attachPassive(id, holder);
      } catch (error) {
        console.warn('[framework] URL passive left out:', error.message);
      }
    }
  }
  return api;
}
