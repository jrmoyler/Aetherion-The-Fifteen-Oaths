/**
 * Project Metamorphosis — Universal Ability Mutation & Runtime Evolution Engine.
 * Public surface. Headless modules (no DOM, no Three.js) are re-exported here;
 * the Lab, its stage, the presentation and the live bridge are imported from
 * their own files by the browser entry (main.js) so tests never load WebGL.
 */
export * from './schema.js';
export { MUTATION_GRAPH, createMutationGraph, validateMutation, staticEligibility, requiredChannels, COUNTERPLAY_MECHANISMS, MOTIFS } from './graph.js';
export { FAMILY_DEFINITIONS, validateFamilyParams } from './families.js';
export { SIGNATURE_MUTATIONS } from './signatures.js';
export { genomeFromPreset, createGenomeRegistry, syntheticGenome, validateGenome, classifyDelivery } from './genome.js';
export { createInstance, cloneInstance, dominantElement } from './instance.js';
export { LineageLedger, DEFAULT_LIMITS } from './lineage.js';
export { MutationEngine } from './engine.js';
export { createSimulation, observeWorld } from './simulation.js';
export { compatibilityMatrix, compatibilityRow, STATUS_CODE } from './compatibility.js';
export { SCENARIOS, runScenario } from './scenarios.js';
export { PROBES, runProbe } from './probes.js';
export { METAMORPHOSIS_CONTRACTS, readMetamorphosisContract, biomeObservation, casterProfile, applyCasterProfile, collisionContact, encounterPolicy } from './contracts.js';
export { FOUNDRY_DRAFT_SCHEMA, FOUNDRY_HANDOFF, compileFoundryDraft } from './foundry.js';
