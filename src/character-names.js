// Display aliases also cover older browser-saved story copy. Authoring stores
// keep the original writing; only the presented text receives these names.
export function characterNames(text = '') {
  return text.replace(/\bJames\b/g, 'Master').replace(/\bJAMES\b/g, 'MASTER')
    .replace(/\bLorna\b/g, 'Mistress').replace(/\bLORNA\b/g, 'MISTRESS')
    .replace(/(?<!Grandmaster )\bPa\b/g, 'Grandmaster Pa')
    .replace(/(?<!GRANDMASTER )\bPA\b/g, 'GRANDMASTER PA');
}
