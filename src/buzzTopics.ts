export type Topic = 'popular' | 'memes' | 'theories' | 'ending' | 'characters' | 'details' | 'episodes'
export type Filter = { topic: Topic; name?: string; number?: number }
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

export function matches(filter: Filter, text: string, kind?: string) {
  switch (filter.topic) {
    case 'popular':
      return true
    case 'memes':
      return (
        kind === 'joke' ||
        kind === 'meme' ||
        /\b(memes?|catchphrase|inside joke|running gag|punchline|went viral)\b/i.test(text)
      )
    case 'theories':
      return (
        kind === 'theory' ||
        kind === 'interpretation' ||
        /\b(theor(?:y|ies|ize)|speculate|my guess|one interpretation)\b/i.test(text)
      )
    case 'ending':
      return /\b(ending|finale|end(?:s|ed)?|final (?:shot|moment|scene|battle|episode|act)|last (?:shot|scene|episode)|cliffhanger|credits|conclusion)\b/i.test(
        text,
      )
    case 'details':
      return (
        kind === 'detail' ||
        /\b(easter eggs?|foreshadow\w*|hidden|nod to|callback|subtle|symbol\w*|reference to|clues?|hint\w*|detail\w*|parallel\w*|mirrors?)\b/i.test(
          text,
        )
      )
    case 'episodes':
      return false // Episode identity comes from the validated thread, never loose word matches.
    case 'characters': {
      if (!filter.name) return false
      const full = normalize(filter.name)
      const first = full
        .replace(/^(the|lady|dr|mr|mrs|captain|professor|king|princess|duke|agent|j) /, '')
        .split(' ')[0]
      const words = ' ' + normalize(text) + ' '
      return (
        !!full &&
        (words.includes(' ' + full + ' ') ||
          (first.length >= 3 &&
            !/^(will|may|hope|mark|love|rose|bill|the|one)$/.test(first) &&
            words.includes(' ' + first + ' ')))
      )
    }
  }
}

// Small visual and narrative callbacks for titles with a reviewed guide.
export const details: Record<string, string> = {
  endgame:
    'The elevator full of agents echoes Steve’s fight in The Winter Soldier. This time he knows who they work for, so a few words get him out without a punch.',
  oppenheimer:
    'Watch when the film switches to black and white. The hearing looks different when Strauss is the one trying to make sense of Robert’s actions.',
  across:
    'The bagel Miles throws at a scientist during the first film’s lab escape comes back as part of the Spot’s origin story. A throwaway gag has become a villain’s grievance.',
  interstellar:
    'The dust on Murph’s floor and the moving second hand on her watch deliver different messages. Both use gravity to turn an ordinary object into a way to communicate.',
  batman:
    'Bruce introduces himself as vengeance. Much later, a gunman repeats that description back to him. Hearing his own words from a killer helps explain why Bruce changes how he helps Gotham.',
  deadpool:
    'The opening fight uses the remains of the Wolverine from Logan. The Logan who travels with Wade is a different version, which is why Laura has memories he doesn’t share.',
  dune2:
    'Paul’s refusal to call himself the chosen one makes Stilgar even more certain. Humility is another sign in Stilgar’s eyes, so even a denial can reinforce the prophecy.',
  infinity:
    'Watch Strange’s hand as he gives up the Time Stone. He has already seen the possible outcomes, so his choice to save Tony is a clue to the one future he thinks can work.',
  inception:
    'Cobb spins the top at the end and walks away. The important change is who still cares about the result. The audience keeps watching after Cobb has stopped.',
  dune: 'Jamis appears in Paul’s visions as someone who could teach him the ways of the desert. Their actual encounter is different, but Paul still learns a brutal lesson about survival.',
  dark: 'The Joker tells different stories about his scars. Each version is tailored to the person he is threatening, which makes both stories unreliable.',
  home: 'When a falling MJ is caught by another Peter, his reaction is the clue. He once failed to save Gwen from a similar fall in his own universe.',
}
