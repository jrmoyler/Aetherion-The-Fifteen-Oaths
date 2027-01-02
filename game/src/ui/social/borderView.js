// What the strip at an old battleground says and offers. Walking in flags nobody: the banner is the traveller's own choice. No DOM.
/** s: the social mirror (net/social.js). Returns {line, label, on, wait} or null outside a border. */
export function borderView(s, now) {
  if (!s?.war) return null;
  const on = !!s.pvp, wait = Math.max(0, Math.ceil(((s.pvpCd ?? 0) - now) / 1000)), fighting = on && !!s.pvpCombat;
  return {
    name: s.war.name, on, wait: wait > 0 || fighting,
    line: on ? 'Your banner is raised. Others who raised theirs may fight you, and you them.' : 'Old battleground. You pass in peace: only heroes who raise a banner fight here.',
    label: fighting ? 'Lower it after the fight' : wait ? `${on ? 'Lower' : 'Raise'} banner in ${wait} s` : on ? 'Lower your banner' : 'Raise your banner',
  };
}
