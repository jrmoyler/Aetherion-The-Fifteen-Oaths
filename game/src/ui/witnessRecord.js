/** Build the journal entry from authoritative state, including after a reload. */
export function witnessRecord(you) {
  const decision = you?.wardDecision;
  if (!['evidence', 'relief'].includes(decision)) return null;
  const aid = decision === 'relief';
  if (you.campaignComplete) return {
    kicker: 'Opening campaign complete · Oathbound',
    title: you.origin?.title || 'Two Hands on the Glass',
    body: you.origin?.outcome || (aid
      ? 'We closed the breach together. The last wagon driver keeps the second seal. When the bell calls, someone on the road will always have a say.'
      : 'We closed the breach together. Both accounts now hang at every crossing. No keeper can open the ward alone, and anyone can read why.'),
  };
  if (you.actOneComplete) return {
    kicker: 'Act I complete · A Second Witness',
    title: aid ? 'The Names on the Wagon' : 'The Second Record',
    body: you.origin?.discovery ? `${you.origin.discovery} The other sanctuary received our message before the breach. I have the seal to prove it.` : aid
      ? 'A blanket hung on the rail for every passenger we brought home. The chronicler copied a seal for me. Someone signed the wagon order before the ward fell.'
      : 'I sent the mark through the shrine. The second chronicler had already seen it. I carry both accounts now. The first signs appeared on the road before either ward failed.',
  };
  return {
    kicker: 'The Broken Ward · My decision',
    title: you.origin?.decision || (aid ? 'A call for wagons' : 'A seal for the record'),
    body: you.origin?.discovery || (aid
      ? 'The glass held one last message. I spent it on the wounded. At the next sanctuary I’ll ask whose names made the arrival list.'
      : 'I chose to send the thumbprint in the wax. If someone held our ward open, the other sanctuaries need to know.'),
  };
}
