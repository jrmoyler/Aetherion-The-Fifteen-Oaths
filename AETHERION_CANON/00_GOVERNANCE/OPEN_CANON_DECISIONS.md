# Open canon decisions

**Update, 2027-01-02 (LOG-012):** the owner approved the proposed handling of every decision below. What needs evidence rather than a yes stays open: rights (DEC-016), devices and measurements (DEC-010, DEC-011, DEC-018, and the tests named elsewhere), and per-image art (DEC-008, DEC-009).

All entries below were PROPOSED or UNRESOLVED when written. The package supplies concrete defaults where useful, but does not claim founder approval. A decision is not blocked merely because prose can be written; production gates below identify what must be approved before irreversible implementation.

| ID | Decision and proposed handling | Required approval / evidence | Dependent work |
|---|---|---|---|
| DEC-001 | Meaning of 'last true Unbound' versus an initially Unbound player: distinguish ordinary unpledged status from rare stable multi-binding capacity | **Resolved 2027-01-02 (LOG-013):** the Archivist was the last Unbound, and now the player is, the only one | Opening cinematic, tutorial, history |
| DEC-002 | Shared 'Tidal' terminology: oceanic tides and gravitational/celestial tides have a linguistic ancestor without merging institutions | Founder lore approval | Symbols, navigation language, map labels |
| DEC-003 | Proposed historical calendar, era lengths, named wars and treaties | Founder chronology approval | Dialogue, inscriptions, quest timestamps |
| DEC-004 | Continental adjacency, watersheds, capitals and route distances | Geography review and approved world scale; relative positions are not final coordinates | Terrain, streaming, traversal pacing |
| DEC-005 | Proposed leaders, councils, NPC names, voice and personal arcs | Narrative/continuity approval | Casting, portraits, localization |
| DEC-006 | Known/bound/active Oath slot limits and instability rules | Prototype tests plus founder systems approval | Progression saves, build UI, equipment |
| DEC-007 | Restoration/Dominion/Liberation prerequisites and irreversible costs | Branch review with viable neutral/alternate routes | Quest graph, persistent character state |
| DEC-008 | Reference sheets accepted as visual direction versus individually approved final concepts | Per-reference approval evidence; retain originals meanwhile | Modeling, materials, silhouettes |
| DEC-009 | Corrected character silhouettes and construction-sheet revisions | Recovery conflict ledger and founder confirmation where revision chain is unclear | Rigging and equipment sockets |
| DEC-010 | Full-game engine/platform/network topology | Runtime audit only proves existing sandbox technology; prototype comparison and target devices required | Streaming, deployment, save/network stack |
| DEC-011 | Geometry, animation, VFX, draw-call and replication budgets | Measured prototype on nominated devices; proposed tiers are not benchmarks | LODs, pooling, material policy |
| DEC-012 | PvP consent/territory scope and persistent-world reset policy | Exploit/grief review and founder approval | Siege, housing, reputation, new-player access |
| DEC-013 | In-world currency, trade taxes and recovery/upkeep policy | Economy simulation and player-experience review; no real-money design implied | Crafting, trade, plots |
| DEC-014 | Creature/mount/morph anatomy and traversal capability | Art, ecology, navigation and combat reviews | Rigs, mounts, encounters |
| DEC-015 | Cross-element interaction caps and directional state rules | Deterministic prototype, counterplay/accessibility tests | Combat/environment authority |
| DEC-016 | Actual source assets with unclear licensing and noncommercial restrictions | Rights-holder/license review; include provenance without promising commercial clearance | Distribution and commercial release |
| DEC-017 | Source castable behavior that does not fit proposed lore | Preserve source behavior; revise proposal, or obtain separate mechanic-change authorization | Castable-to-world mapping |
| DEC-018 | Physical-device, GPU, animation/audio and network validation | Real executed test evidence; never infer from imports or images | Migration VERIFIED status and release gates |
| DEC-019 | Artifact naming inconsistencies and artwork's embedded text | Asset identity review; preserve file bytes and canonical alias mapping | UI labels, texture repaint recommendations |
| DEC-020 | Oath allegiance versus practical equipment access | Fairness/agency review; no faction reduced to an ingredient or compulsory political pledge | Reputation, crafting, hybrid loadouts |

## Resolution record template

Decision ID; version; old specification; proposed replacement; evidence IDs; rationale; alternatives; affected IDs; gameplay and asset impact; save migration impact; rollback plan; reviewer; founder approval message/location; approval date; validation report; status transition. Never replace an UNRESOLVED field with an invented value simply to satisfy a schema: schemas must allow explicit unknown values with a reason.
