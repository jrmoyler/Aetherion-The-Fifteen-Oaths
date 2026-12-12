/**
 * Who has the caster's body hidden or reshaped right now.
 *
 * There is one body and several casts that take it for a moment (Blink Step
 * squeezes it into a sliver, Voidstep Rift folds it into the rift). Each used
 * to track its holder in its own module, so one could take the body while the
 * other had it hidden, save "hidden" as the body's real state, and restore
 * that — leaving the caster invisible for good. One lease for every cast
 * means whoever takes the body releases the previous holder first, so the
 * state saved is always the body's real one.
 *
 * A holder implements `_releaseCharacter()`, which puts the body back.
 */
export const bodyLease = {
  /** @type {{ _releaseCharacter(): void } | null} */
  owner: null
};

/** Take the body for `holder`, handing it back from whoever had it first. */
export function takeBody(holder) {
  const previous = bodyLease.owner;
  if (previous && previous !== holder) previous._releaseCharacter();
  bodyLease.owner = holder;
}

/** Give the body back; a no-op unless `holder` has it. */
export function returnBody(holder) {
  if (bodyLease.owner === holder) bodyLease.owner = null;
}
