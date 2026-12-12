// Runtime authorization for one isolated UCSM actor. The account is scoped to
// the encounter, never a property of the graph or the immutable genome.
import { isCompiled } from './compiler.js';

export class CastAccount {
  #state = new Map();
  #recovery = 0;
  #energy;
  #stamina;
  #lastTick = -1;
  constructor(energy = 100, stamina = 100) {
    if (![energy, stamina].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) throw Error('Invalid resource pool');
    this.#energy = energy;
    this.#stamina = stamina;
  }
  get remaining() { return { energy:this.#energy, stamina:this.#stamina }; }
  authorize(compiled, tick) {
    if (!isCompiled(compiled)) throw Error('Compile before casting');
    if (!Number.isSafeInteger(tick) || tick < 0 || tick < this.#lastTick) throw Error('Invalid cast clock');
    this.#lastTick = tick;
    const d = compiled.definition;
    const pending = (this.#state.get(d.uid) ?? []).filter(t => t > tick);
    if (pending.length >= d.charges) return 'cooldown';
    if (tick < this.#recovery) return 'recovery';
    if (this.#energy < d.energy + d.reserve || this.#stamina < d.stamina) return 'resources';
    this.#energy -= d.energy;
    this.#stamina -= d.stamina;
    this.#recovery = tick + d.recovery;
    this.#state.set(d.uid, [...pending, tick + d.cooldown]);
    return null;
  }
  sustain(compiled) {
    if (!isCompiled(compiled)) throw Error('Compile before casting');
    const cost = compiled.definition.channelCost;
    if (this.#energy < cost + compiled.definition.reserve) return false;
    this.#energy -= cost;
    return true;
  }
}
