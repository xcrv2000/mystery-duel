// Load the same browser rules modules on the server. They publish their classes
// and catalog through globalThis; no DOM APIs are needed by these files.
import '../game/catalog.js';
import '../visual/wireframes/deck-codec-v02.js';
import '../game/rules.js';
import '../game/effects.js';

export const {
  Match,
  Rules,
  randomAnswer,
  shuffle,
  hidden,
  visible,
  def,
  title,
} = globalThis.Duel;

export const cards = globalThis.MYSTERY_CARDS;
export const people = globalThis.MYSTERY_PEOPLE;
export const deckCodec = globalThis.MysteryDeckCodec;
