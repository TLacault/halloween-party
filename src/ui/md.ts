import { iconize } from '../lib/icons'

/** Tiny markdown: escape, then **bold**, line breaks and icons. Player names are user input, so escape first. */
export function md(s: string) {
  return iconize(s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>'))
}

/** Splits a card text into flavour (sentences with no **bold**) and action (the rest), and drops
 *  "**A**: … / **B**: …" lines when the card has its own A/B buttons. */
export function splitCard(s: string, hasChoice: boolean) {
  const lines = s.split('\n').filter((l) => !(hasChoice && /^\*\*[AB]\*\*/.test(l.trim())))
  const flavor: string[] = []
  const action: string[] = []
  for (const l of lines)
    for (const sent of l.replace(/([.!?…])\s+/g, '$1\n').split('\n').filter(Boolean)) // no lookbehind: older iPhones refuse the whole file
      (sent.includes('**') ? action : flavor).push(sent)
  // A card that is all flavour keeps it as the action.
  return action.length ? { flavor: flavor.join(' '), action: action.join(' ') } : { flavor: '', action: flavor.join(' ') }
}
