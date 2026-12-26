import { secondPolish } from './core/secondPolish.js';
import { settings } from './config/settings.js';
import { labDock } from './ui/labDock.js';
import { installArenaBook } from './ui/arenaBook.js';
import { installEteru } from './eteru/registry.js';
import { App } from './core/App.js';
import { CombatWorldBridge } from './catalyst/CombatWorldBridge.js';
import { ReactionPresentation } from './catalyst/presentation.js';
import { installReactionLab } from './catalyst/ReactionLab.js';
import { installMatrixBridge } from './bridge/MatrixBridge.js';
import { LoadingScreen } from './ui/HUD.js';
import { PackAdapter } from './combat/ucsm/PackAdapter.js';
import { SandboxFramework } from './framework/SandboxFramework.js';
import { installFrameworkBridge } from './bridge/FrameworkBridge.js';
import { hasLiveExpansion } from './abilities/expansion-2026/status.js';
import { Editor } from './ui/Editor.js';
import { buildMechanicLookEditors } from './combat/ucsm/mechanics/ConvergenceCounterStanceEditor.js';
import { buildWeaveEditor, WEAVE_LOOK } from './combat/ucsm/mechanics/WeaveLook.js';
import { buildWorldshapeEditor, WORLDSHAPE_LOOK } from './combat/ucsm/mechanics/WorldshapeLook.js';
import {
  createWorldStateEngine,
  createBiomeTriadAdapter,
  CastableWorldBridge,
  ReplayRecorder,
  resolveDeviceProfile
} from './world/genesis/index.js';
import { WorldStateOverlay } from './world/genesis/WorldStateOverlay.js';
import { WorldStateDebugPanel } from './world/genesis/WorldStateDebugPanel.js';
import { installWorldStateBridge } from './bridge/WorldStateBridge.js';

/**
 * Entry point.
 *
 * Everything interesting lives in `core/App.js`; this file only wires the app
 * to the page and reports fatal boot errors somewhere the user can see them.
 */
const canvas = document.getElementById('viewport');

async function boot() {
  try {
    const app = new App(canvas);
    await app.load();

    // Handy for poking at the scene from the console.
    window.app = app;
    // Every cast, from every pack, reports into one combat state (combat/ucsm).
    app.combat = new PackAdapter(app);
    const combatFolder = app.combat.buildEditor(app.editor.gui);
    // The Ability Framework, live: composed casts, passives, the duel's AI brain.
    app.framework = new SandboxFramework({ app });
    app.framework.buildEditor(combatFolder);
    // Look folders for the five mechanic families' presentation.
    buildMechanicLookEditors(app.editor.gui, Editor);
    buildWeaveEditor(app.editor.gui, WEAVE_LOOK, Editor);
    buildWorldshapeEditor(app.editor.gui, WORLDSHAPE_LOOK, Editor);
    if (hasLiveExpansion()) {
      const { installProductionExpansion } = await import('./abilities/expansion-2026/ProductionRegistration.js');
      installProductionExpansion(app);
      secondPolish(settings);
    }
    if (new URLSearchParams(location.search).get('expansionDev') === '1') {
      const { installExpansionHarness } = await import('./dev/ExpansionHarness.js');
      installExpansionHarness(app);
    }
    installEteru(app);
    installMatrixBridge(app, 'sandbox');

    window.matrix.combat = app.combat.api();
    // The Arch-Wizard duel and the Targets panel (combat/duel).
    const [{ Duel }, { DuelPanel }, { installDuelBridge }] = await Promise.all([
      import('./combat/duel/Duel.js'),
      import('./combat/duel/DuelPanel.js'),
      import('./combat/duel/DuelBridge.js')
    ]);
    app.duel = new Duel(app);
    app.duelPanel = new DuelPanel(app, app.duel);
    installDuelBridge(app, app.duel);
    app.framework.attachDuel(app.duel);
    installFrameworkBridge(app, app.framework);

    // Project Genesis — Persistent Elemental World State Engine, Biome Triad
    // versioned adapter, castable bridge, GPU ground mirror & debug tools.
    const genesisProfile = resolveDeviceProfile(navigator);
    const genesisEngine = createWorldStateEngine({
      biomeId: 'arena',
      maxCells: genesisProfile.maxCells
    });
    const genesisAdapter = createBiomeTriadAdapter(genesisEngine);
    const genesisBridge = new CastableWorldBridge({
      manager: app.combat.manager,
      engine: genesisEngine
    });
    app.catalyst = new CombatWorldBridge({
      manager: app.combat.manager, world: genesisEngine, genesisBridge,
      presentation: new ReactionPresentation(app.scene),
      generation: id => app.combat._dummyGenerations.get(app.combat._byId.get(id)) ?? 0,
      targetable: id => {
        if (!app.combat._expansionTargetable(id)) return false;
        const duel = app.duel;
        if (duel?.mode !== 'duel' || !duel.round) return true;
        const side = id === 'caster' ? 'player' : id === duel.ownerId ? 'wizard' : null;
        return !side || (!duel.round.over && duel.round.since[side] >= duel.round.grace);
      }
    });
    const genesisRecorder = new ReplayRecorder(genesisEngine);
    const genesisOverlay = new WorldStateOverlay(genesisEngine, {
      device: navigator,
      textureSize: app.renderer.budget.lean && app.renderer.budget.software ? 48 : null
    });
    app.ground.attachWorldState(genesisOverlay);
    const genesisPanel = new WorldStateDebugPanel({
      app,
      engine: genesisEngine,
      overlay: genesisOverlay,
      adapter: genesisAdapter,
      recorder: genesisRecorder,
      bridge: genesisBridge
    });
    genesisPanel.buildEditor(app.editor.gui);
    app.worldState = {
      engine: genesisEngine,
      adapter: genesisAdapter,
      bridge: genesisBridge,
      overlay: genesisOverlay,
      recorder: genesisRecorder,
      panel: genesisPanel,
      tractionAt: (x, z) => genesisEngine.tractionAt(x, z),
      update: (dt, raw) => {
        if (!app.combat.enabled) genesisBridge.step(dt);
        genesisPanel.update(raw);
      },
      reset: () => {
        genesisEngine.reset(genesisEngine.biomeId);
        genesisOverlay.sync(app.character?.position?.x ?? 0, app.character?.position?.z ?? 0, true);
      },
      dispose: () => {
        genesisBridge.dispose();
        app.ground.attachWorldState(null);
        genesisOverlay.dispose();
        genesisPanel.dispose();
      }
    };
    installWorldStateBridge(app, app.worldState);
    app.reactionLab = installReactionLab(app);
    // Project Metamorphosis — the Mutation Laboratory, and opt-in live mutation
    // of arena casts (off unless the Lab attaches it or ?metamorphosis=1).
    const [{ installMetamorphosisLab }, { installLiveMetamorphosis }, { CASTABLES }, { createGenomeRegistry }] = await Promise.all([
      import('./metamorphosis/lab.js'),
      import('./metamorphosis/live.js'),
      import('./metamorphosis/data/castables.js'),
      import('./metamorphosis/genome.js')
    ]);
    const mutationRegistry = createGenomeRegistry(CASTABLES);
    app.metamorphosis = installLiveMetamorphosis(app, { registry: mutationRegistry });
    app.mutationLab = installMetamorphosisLab(app, { registry: mutationRegistry, live: app.metamorphosis });
    const metaParams = new URLSearchParams(location.search);
    if (metaParams.get('foundryLive') !== '1' && metaParams.get("foundryTraining") === "1") {
      const { installTraining } = await import("./foundry/training.js");
      app.foundryTraining = installTraining(app);
    }
    const embedded = window.parent !== window;
    const foundry = document.createElement('button');
    foundry.className = 'catalyst-launch';
    foundry.type = 'button';
    foundry.textContent = 'Foundry';
    foundry.setAttribute('aria-haspopup', 'dialog');
    foundry.onclick = async () => {
      foundry.disabled = true;
      try {
        (await import('./foundry/editor.js')).openFoundry();
        const dialog = document.querySelector('dialog.df');
        if (dialog) {
          // Keep the hidden arena from simulating or submitting frames under the editor.
          app.stop();
          dialog.addEventListener('close', () => app.start(), {once:true});
        }
        if (dialog && window.parent !== window) {
          const notify = open => window.parent.postMessage({matrix:'foundry', open}, location.origin);
          notify(true);
          dialog.addEventListener('close', () => notify(false), {once:true});
        }
      }
      finally { foundry.disabled = false; }
    };
    labDock().append(foundry);
    if (metaParams.get('foundry') === '1') foundry.click();
    if (metaParams.get('metamorphosis') === '1') app.metamorphosis.enable((metaParams.get('mutations') ?? '').split(',').filter(Boolean));
    app.territory = (await import('./sovereignty/arena.js')).installArena(app);
    window.matrix.territory = app.territory;
    if (!app.foundryTraining) {
      const launcher = document.createElement('button');
      launcher.className = 'catalyst-launch';
      launcher.type = 'button';
      launcher.textContent = 'Live casts';
      launcher.setAttribute('aria-expanded', 'false');
      let loading;
      app.openFoundry = async uid => {
        launcher.disabled = true;
        try {
          loading ??= import('./foundry/liveBar.js').then(({ installLiveBar }) => installLiveBar(app, launcher));
          app.foundryLive = await loading;
          if (uid) app.foundryLive.show(uid);
        } catch (error) {
          loading = null;
          app.hud.showToast('Unable to load live casts');
          console.error(error);
        } finally {
          launcher.disabled = false;
        }
      };
      launcher.onclick = () => app.foundryLive ? app.foundryLive.toggle() : app.openFoundry();
      // Labs are for making things. Inside the Matrix page, casting existing
      // Foundry spells starts from the one spellbook, so only a standalone
      // arena keeps this picker in the Labs row.
      if (!embedded) labDock().append(launcher);
      if (metaParams.get('foundryLive') === '1') await launcher.onclick();
    }
    // One spellbook: inside the Matrix page the page's own book lists every
    // lab entry and saved creation, so the arena does not add a second one.
    if (embedded) (await import('./ui/labBridge.js')).installLabBridge(app);
    else installArenaBook(app, window.matrix);
    window.matrix.metamorphosis = {
      enable: ids => app.metamorphosis.enable(ids),
      disable: () => app.metamorphosis.disable(),
      state: () => app.metamorphosis.state(),
      lab: app.mutationLab
    };
    // Compile and load everything in idle time so the first Cast never waits.
    window.matrix.warmup = () => ({ ...app.warmup });
    app.warmEverything();
    // The framework kit compiles every live castable in idle time, after the
    // balance data (if the compiler takes it) is in.
    // presets/balance.json sits two levels up only in the staged site (site/packs/sandbox/);
    // the bare dev server has no presets folder, so the kit builds on compiler defaults there.
    const staged = /\/packs\/sandbox\//.test(location.pathname);
    setTimeout(() => (staged ? app.framework.loadBalance() : Promise.resolve()).finally(() => app.framework.buildKit()), 1500);
  } catch (error) {
    console.error('[boot] failed to start', error);
    new LoadingScreen().fail(
      error?.message ? `Failed to start: ${error.message}` : 'Failed to start — see the console.'
    );
  }
}

boot();
