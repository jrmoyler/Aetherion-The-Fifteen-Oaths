# Aetherion interface direction

The first session moves from the story title through Oath and fighting style selection into the living Three.js world. Covenant lore and naming remain optional. Preserve the authored fifteen-oath canon. Use the existing raster reference artwork in cropped portrait and equipment windows; do not draw SVG symbols or substitute stick figures. The title is typography over the live world, without an ornamental wheel.

Use existing serif display typography and sans-serif labels. Maintain dark ink surfaces (#101720), warm text (#f1ead8), muted secondary text (#b8b2a7), and selected-oath accent tokens. Keep 8/12/16/24 pixel spacing, clear borders, 44 pixel touch targets and visible keyboard focus. Selection is indicated by text and border, not color alone.

Onboarding uses two required choices with a persistent footer and an optional lore tab. On phones each view has a single vertical scroll region and native touch scrolling. Desktop retains a three-column overview. Content must reflow at 320 pixels and when the software keyboard shrinks the viewport. Transitions never replace the focused control or prevent input. Reduced motion disables nonessential motion. Validate selecting the final oath, scrolling its covenant, reaching the name field and confirming on desktop and touch.

## Playable command layer

The HUD keeps the world sightline open: vitals upper left, target upper centre, navigation upper right, six abilities bottom centre, and a labelled menu strip in the lower right corner on desktop. Use existing ink, parchment and covenant accent tokens; serif headings and 12–14px sans-serif operational labels. Command buttons have 44px minimum targets, explicit keyboard hints and visible focus. No new icon libraries or ornamental SVGs are introduced.

The legacy field guide advances after actual movement, targeting, casting and conversation. The story HUD instead teaches controls alongside the current objective. Completion is saved per browser; a reset control makes instruction discoverable again. On phones the guide starts compact inside the existing flow dock. Touch utilities retain at least 44 physical pixels and readable labels. In-game settings show a clear return-to-world action and truthful local/online pause status. Modal windows trap focus and restore it on close; reduced-motion preferences continue to suppress ornamental animation.

## Covenant prologue and game presentation

The first session leads from title and live hero selection to a code-rendered realm arrival and the Broken Ward investigation. The covenant audition always shows the selected Oath name, element, class, and actual GLB hero; changing either selection updates that stage. On touch the stage remains visible above a scrollable choice section. Loading and unavailable states must never present the previous hero as the new selection.

Keep the established charcoal/navy, warm parchment text, brass rules and oath accent. Use serif display headings (24–48px) with system sans instructions (13–16px), 8px spacing increments, restrained borders, clear selected/focus states and ≥44px controls. Inventory/technique illustrations stay authored raster art; utility symbols have coherent silhouettes with readable labels. Avoid document-like palette/material tables in the primary selection hierarchy.

Arrival films use only runtime Three.js geometry, camera paths, lights and subtitles, never video or external generated art. Three short shots establish realm, hero, and control handoff. Skip is always accessible; reduced motion removes camera travel. Input locks only during the film, restores on completion/error/skip, and all temporary scene resources are disposed. The HUD yields to the cinematic and returns with a clear objective.

Story objectives advance on NPC interaction, discovery and authoritative combat outcomes. World-space objective markers connect the HUD destination to a place in the realm. Desktop and portrait layouts preserve the center combat sightline; all screen transitions must be verified through real input with zero console errors.

## Covenant arrival film

The selected realm and the loaded hero are the imagery: three live Three.js shots establish the sanctuary, frame an element-specific covenant manifestation, then settle behind the player. Ink letterboxing, restrained warm serif titling and 14–18px high-contrast subtitles use the existing visual language. A 44px “Enter the realm” button stays visible above the lower safe area; Space/Escape skip immediately. A thin progress rule and labelled shot number explain duration. At narrow widths text wraps within 24px gutters. Reduced motion bypasses the film. The 10-second sequence gates gameplay input, hides inactive HUD layers, disposes all temporary geometry and restores the actual follow camera on skip, completion or cancellation. All visuals are code, no downloaded images, video or new UI library.

## Cinematic world presentation — November 2026

Keep all fifteen authored realm palettes and character silhouettes. Improve depth with local lamp light, contact occlusion and the shipped outdoor HDR reflection environment. No sepia grade, artificial teal/orange split, forced motion blur or always-on depth of field. HDR highlights retain the existing ability bloom cap. Low/medium tiers omit ambient occlusion; high/ultra expose it as a real render pass. Every quality tier remains explicit and user-selected.

Camera framing uses a bounded velocity lead and continuous obstruction sampling. Camera field of view, shake and motion preferences are editable live. Reduced motion removes lead, sprint lens changes and shake. Sanctuary lights come from authored lamp positions, with a fixed nearest-light pool and dusk/day fade; they must not create new gameplay collision or alter terrain.

All existing menus share dark mineral ink (#0b1018), warm white (#f1ead8), muted stone (#b8b2a7) and brass (#c9a866), with each oath's accent retained. Squared 2px corners, restrained 1px rules, serif section titles and tabular numeric labels replace rounded card framing. Preserve control dimensions, 44px targets, keyboard focus, scroll behavior and mobile safe areas. The central playfield remains unobstructed. Existing art and icons are retained.

Acceptance: all-realm day/night views, character close-ups and combat effects at low/high tiers; menu keyboard/touch checks at 390x844 and 844x390; shader compile errors fail capture. Unit/build evidence cannot certify visual quality or physical-device performance. The reference is premium cinematic third-person readability; this remains a Three.js game, not an Unreal migration.

Hero material finishes use the existing physical-material path: restrained fabric sheen, glazed porcelain, and lacquer clearcoat. Recipe-specific overrides retain priority. No character mesh, rig, costume, weapon, texture, or production asset is replaced. Ability Matrix distortion and the existing bloom-input ceiling remain in the finishing chain.

## Story-first open world

The title puts the local story first. Oath and discipline selection lead into an opening incident in the chosen sanctuary, followed by a brief, a fight along the road, a breach encounter and a return with consequences. The player can leave the route and explore. The objective follows the character's progress and remains available when they return.

A single objective sits below the player vitals. Show an action verb, a camera-relative bearing with distance and one input hint for the current action. The map and world beacon mark the same destination. Put context and optional tasks in the journal. Keep the upper-right map compact and leave the middle of the screen clear for enemies and terrain. The lower-left stick and lower-right actions reserve independent thumb zones on touch. Use charcoal ink, warm text and restrained gold for shared story cues. Use the oath accent for the hero and abilities.

The opening is complete when a first-time player can choose a hero, find the marked contact, win both fights and report back using the controls and guidance shown in the game. Verify the route with regular inputs and check portrait, compact landscape and desktop. Retain save compatibility for existing characters and the online realm.

### Field controls

Movement, targeting and interaction use ivory silhouettes on dark steel, with one brass detail per symbol. Spell slots retain their covenant artwork. Captions sit below utility symbols and remain visible during play. Keyboard focus and pressed states use the outer rim so the image stays readable.

### The guiding thread
Use the live story waypoint for the arrival camera and the first forward step. The gold bearing row inside the story card doubles as a camera command (G or tap), with Journal remaining in the command bar. A short line of brass glints follows the ground toward the next gate or contact. It fades near the destination and during close combat. Manual look always wins. Reduced motion uses a cut and stationary highlights. Keep the title illustration and character preview independent of terrain streaming.

### Witness record

After the ward decision the journal carries an illustrated record of the choice and its consequences. Use the original home realm panorama, gold chapter label, ivory serif title and the shared journal scroll area. On the final conversation, allow the player to read the witness statement before showing the completion card. Subsequent visits retain the record and the next available tasks without replaying the celebration.

## The playing screen, the Menu and the first minutes

Bottom centre belongs to the action bar alone. Prompts and the cast bar stack upward from its top edge (`--bar-top` in `hud-layout.css`). The menu strip names every window until four of them have been opened, then draws in to the Menu button and opens on hover or focus; it also draws in during a fight. Passing notes (device help, the coach, first discoveries, the returning player's recap) share one lane, `ui.hud.notes`, and never appear two at a time or over a control. A system's control arrives with the system: no Mastery chip before the first shard, no Ultimate before it is unlocked. `test/hud-clear.browser.mjs` checks this with everything shown at once.

The Menu (Esc, Start, touch Menu) opens on Return to world, then the windows, then settings by subject; a subject is a page with tabs, never part of one long scroll. The loading screen shows the chosen hero in front of the chosen realm and says first how that Oath fights. Text is at least 12px in windows and 11px on HUD counters.

## Field sightlines on phones

Keep vitals, target, joystick and casting cluster available while moving. In portrait the two-column drawer temporarily takes the map’s place above the Map and More keys. In landscape it opens beside the map. Map stays one tap away. Use the existing parchment labels on ink, 44 px targets, brass focus and pressed states. Opening the drawer should keep gameplay running. Picking a destination, closing the drawer or rotating must restore the compact layout without swallowing an active pointer. The drawer appears immediately, including with reduced motion.
