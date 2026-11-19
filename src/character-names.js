const girls = new Set(['elizabeth', 'julia', 'lucy']);
const adults = new Set([
  'james', 'master', 'dad', 'lorna', 'mistress', 'mum', 'lorna-household',
  'grandma', 'grandpa', 'granny', 'pa', 'grandmaster pa',
]);

// Display aliases also cover older browser-saved story copy. Authoring stores
// keep the original writing; the speaker determines how presented dialogue
// addresses James and Lorna.
export function characterNames(text = '', { speaker = '' } = {}) {
  const identity = speaker.trim().toLowerCase();
  const narrated = text.replace(/(?<!Grandmaster )\bPa\b/g, 'Grandmaster Pa')
    .replace(/(?<!GRANDMASTER )\bPA\b/g, 'GRANDMASTER PA');
  if (girls.has(identity)) {
    return narrated.replace(/\b(?:James|Master)\b/g, 'Dad').replace(/\b(?:JAMES|MASTER)\b/g, 'DAD')
      .replace(/\b(?:Lorna|Mistress)\b/g, 'Mum').replace(/\b(?:LORNA|MISTRESS)\b/g, 'MUM');
  }
  if (adults.has(identity)) {
    return narrated.replace(/\bMaster\b/g, 'James').replace(/\bMASTER\b/g, 'JAMES')
      .replace(/\bMistress\b/g, 'Lorna').replace(/\bMISTRESS\b/g, 'LORNA');
  }
  return narrated.replace(/\bJames\b/g, 'Master').replace(/\bJAMES\b/g, 'MASTER')
    .replace(/\bLorna\b/g, 'Mistress').replace(/\bLORNA\b/g, 'MISTRESS');
}
