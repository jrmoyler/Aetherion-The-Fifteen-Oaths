// Messages a menu may send while the offline world stands still. The client lets them through a paused
// connection (net/index.js) and the local host answers them without advancing time (net/simHost.js); one list,
// so a window can never offer an action that the pause then swallows.
//   loadout, equip, unequip, use   Character window (use: a potion or ether from the bag)
//   mastery                        Oath Mastery
//   covenant, wilds, camp, saga    Covenant, Craft, Camp and the journal's sagas
//   daily                          The day's board
//   war                            The war grounds: signing up and taking a name off
//   records                        Records and the difficulty setting
//   beasts                         Which mount or shape answers the call
//   rescue                         Help when stuck: the setting, and answering an offer from the death screen
export const MENU_MESSAGES = new Set(['loadout', 'equip', 'unequip', 'use', 'swap', 'mastery', 'covenant', 'wilds', 'camp', 'home', 'saga', 'records', 'rescue', 'ladder', 'daily', 'beasts', 'war']);
/** Sent many times a second or as a reflex; refusing one is not worth telling the player about. */
export const QUIET_MESSAGES = new Set(['move', 'ping', 'target', 'cast', 'interact']);
