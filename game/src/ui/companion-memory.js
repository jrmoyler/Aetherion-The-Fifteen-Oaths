// What Tarin Esh remembers: his own errand while it is open, and what was decided with him and with the people he walks among
// (shared/saga/company.js). Same rules as companion-lines.js. Each choice has its lines; nothing here is said to a hero who made another.

/** His business while it waits for the hero. He can be spoken to by the arrival stone of any town. */
const CALL = {
  'way-1': ['I have a small thing to ask, when you are next in a town. It is about a packet.', 'They told a story about me in the last inn. I should like to talk about it.', 'I shall be by the next arrival stone, looking like a man who wants a favour.'],
  'way-2': ['Six towns have written to me about my book. I should like your advice, in some town.', 'I am in no hurry. But I have letters here, and they all begin with "We hear".', 'Come and find me by the arrival stone. I have a page that I am not proud of.'],
};
const MEMORY = {
  'way-legend': {
    correct: ['Nobody has asked me to be seven feet tall for some days. I sleep better.', 'I bought my own supper last night. Fact: it was smaller.', 'You stood by that door with me. I have it in the first column.', 'A child wrote to me about the soup. She wants to know if there was barley.'],
    audit: ['Nemi Or has sent back the cheeses. She says that there were ten.', 'They still tell it in the inns. I nod, and think of the paperwork.', 'We did it the slow way. I keep finding that I do not mind.', 'In the new version I have a horse. It will all be in the audit.'],
  },
  'way-copies': {
    redact: ['That makes four hundred pages, and I left out the same one every time.', 'Somebody back there was using my map. I knew the crooked line.', 'I cannot call those copies back. I think about that, mostly at night.', 'A carter thanked me for the road. I told him that it was there already.'],
    seal: ['Two people had to agree before that book opened today. They shook hands on it.', 'A man was cross that he had to wait for the book. He had tea. He was less cross.', 'The door on that page is still shut. I walked past it, and I did not look.', 'I miss having the book in my bag. I keep patting the place.'],
  },
  'care-trail': {
    rest: ['My back still has the shape of that seed sack. I am told it was a good cause.', 'The hart was watching us carry it. I think that he was counting.'],
    mend: ['I went up those steps on the hill. They are made for somebody with four legs.', 'He said yes, in the end, to two thirds of it. I have signed worse contracts.'],
  },
  'care-charter': {
    pool: ['Dessa has her prices on a wall. People stand there and read them like a poem.', 'There is a mule with a pension now. I have asked how one applies.'],
    small: ['Dessa turned me down for a parcel. She was quite right. It was a silly parcel.', 'Two goats and a mule. I have known larger firms with less sense.'],
  },
  'proof-warning': {
    warn: ['I crossed that bridge on the left, as it says. Everybody does. We all wave.', 'Oda Kesh went to a man\'s door to say sorry. I would have paid to carry that.'],
    close: ['I went round by the gully. It is a long way, and I was alive for all of it.', 'They still chalk things about Oda on that rock. Some of it is quite kind now.'],
  },
  'una-lever': {
    mend: ['There is a girl of ten who can stop that lift. I ride it only when she is in.', 'They groan about that brake on the first of every month. It is a fine sound.'],
    parts: ['Una has painted her own face inside the box of spares. She looks worried in it.', 'I saw a man change that part with one hand. He had an apple in the other.'],
  },
};

const has = (o, k) => !!o && typeof o === 'object' && Object.hasOwn(o, k);
/** What he asks for while one of his tales is on offer. `saga` is the player's own record as the realm sends it. */
export function callLines(saga) {
  const open = Array.isArray(saga?.available) ? saga.available.map((q) => q?.id) : [];
  return Object.keys(CALL).filter((id) => open.includes(id)).flatMap((id) => CALL[id]);
}
/** What he may look back on. */
export function memoryLines(saga) {
  const did = saga?.choices;
  return Object.keys(MEMORY).flatMap((key) => (has(did, key) && has(MEMORY[key], did[key]) ? MEMORY[key][did[key]] : []));
}
export { CALL, MEMORY };
