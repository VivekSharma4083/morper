// Story facts are indexed by work, year and first applicable season. Their
// triggers are story concepts. No post IDs, image URLs or meme captions here.
// The prompt asks the model to resolve the other side of the joke visually.
const links = [
  [
    'Breaking Bad',
    2008,
    1,
    /\b(?:cook(?:ing)?|soup)\b/,
    'Walter White and Jesse use the word cook to mean making meth after Walt learns he has cancer.',
    'What literal kind of cooking does the image substitute?',
    'literal',
  ],
  [
    'Breaking Bad',
    2008,
    5,
    /\b(?:say my|heisenberg)\b/,
    'Walt forces a rival to say his alias, Heisenberg. He wants recognition of his power, even more than money.',
    'What is someone demanding recognition for here, and why is the demand excessive?',
  ],
  [
    'Breaking Bad',
    2008,
    2,
    /\b(?:we are not|gus fring)\b/,
    'Gus Fring hides a ruthless drug empire behind a polite public persona. His absolute self-control makes even a small distinction sound deadly serious.',
    'Contrast the two motives shown here and explain why the second one makes Gus’s seriousness absurd.',
  ],
  [
    'Severance',
    2022,
    1,
    /\boutie(?:s)?\b/,
    'At Lumon, workers have no memories of life outside the office. Ms. Casey reads them mundane facts about their outside selves, or “outies,” as solemn affirmations.',
    'Read the claim about the outie from the picture. Return just that one claim.',
    'deadpan',
  ],
  [
    'Brooklyn Nine-Nine',
    2013,
    1,
    /\bpain thats it\b/,
    'Captain Holt is famously stoic. He describes even his deepest emotions in a few blunt words.',
    'How does Holt sum up an experience that would make most people scream?',
  ],
  [
    'Brooklyn Nine-Nine',
    2013,
    1,
    /\bbar too low\b/,
    'Jake Peralta is a detective who loves a challenge. In this fan edit, Jake gets to look like an expert because the person quizzing him made the test too easy.',
    'What character name does the man give as his answer? Reply with just the name.',
    'trivia',
  ],
  [
    'The Boys',
    2019,
    1,
    /\bperfect\b.*\b(?:minute|detail)/,
    'Homelander grew up in a lab. In a TV interview he tries to sell a story about a happy, ordinary childhood.',
    'Why is the word "perfect" so ironic coming from him?',
  ],
  [
    'The Matrix Reloaded',
    2003,
    0,
    /\bphone book\b/,
    'Smith makes hundreds of copies of himself to fight Neo.',
    'How does the crowd turn a common last name in the phone book into a sight gag?',
  ],
  [
    'Avengers: Endgame',
    2019,
    0,
    /\b(?:absolute win|suspend\w*|faking illness)\b/,
    'Hulk’s time travel test goes wrong, but he calls it a win because Scott survives. He’s grading the experiment by the one thing that went right.',
    'What happens to the student after faking illness?',
    'backfire',
  ],
  [
    'Avengers: Endgame',
    2019,
    0,
    /\b3000\b/,
    'Morgan tries to outdo her dad at bedtime by putting a number on her love. Tony later repeats it in his farewell.',
    'What number follows the words “love you” in the picture? Reply with just the number.',
    'farewell',
  ],
  [
    'John Wick',
    2014,
    0,
    /\b(?:johnny|utah|point break)\b/,
    'Keanu Reeves plays both the relentless assassin John Wick and the undercover FBI agent Johnny Utah in Point Break.',
    'Which character does the sign favor? Give just the character name.',
    'roles',
  ],
  [
    'Stranger Things',
    2016,
    1,
    /\b(?:egg[oa]s?|waffles?)\b/,
    'Eleven can move objects with her mind. After escaping the lab, she discovers Eggo waffles and they become her favorite comfort food.',
    'Why is the same intensity Eleven uses against monsters overkill for protecting her waffles?',
  ],
  [
    'Stranger Things',
    2016,
    1,
    /\b(?:lights?|flicker\w*|bulb)\b/,
    'Joyce realizes that Will can communicate from the Upside Down through the lights in her house.',
    'Explain why an ordinary electrical problem would scare someone who has seen the show.',
  ],
  [
    'Game of Thrones',
    2011,
    1,
    /\b(?:winter|brace yourselves)\b/,
    'Ned Stark repeats his family’s warning about winter because the North must prepare for a long fight for survival.',
    'What takes the place of winter in this picture, and why is Ned’s warning so overdramatic for it?',
  ],
  [
    'Interstellar',
    2014,
    0,
    /\b(?:hour|years?|miller)\b/,
    'Near the black hole on Miller’s planet, an hour costs Cooper seven years with his children back on Earth.',
    'Why might the person in this picture welcome the very time loss Cooper fears?',
  ],
  [
    'Squid Game',
    2021,
    1,
    /\b(?:red light|green light|old guy|001)\b/,
    'In the first game, the doll detects movement and the guards shoot anyone who moves. Player 001 grins while the others panic.',
    'Explain why player 001 seems to be playing a different game from everyone around him.',
  ],
  [
    'Inception',
    2010,
    0,
    /\b(?:dreams?|layers?|deeper)\b/,
    'Cobb’s crew builds dreams inside dreams. Every new level draws the team farther from waking life.',
    'Explain how the image copies the structure of the nested dreams.',
  ],
  [
    'Dune: Part Two',
    2024,
    0,
    /\b(?:lisan|gaib|prophecy|messiah|stilgar)\b/,
    'Stilgar is so convinced Paul is the prophesied savior that he takes even Paul’s denial as a sign of humility.',
    'What ordinary behavior gets treated as proof of the prophecy?',
  ],
  [
    'The Office',
    2005,
    1,
    /\b(?:false|dwight|schrute)\b/,
    'Dwight Schrute takes survival and office rules so seriously that he often misses the social point of a conversation.',
    'How does taking a familiar figure of speech literally ruin its intended meaning?',
  ],
  [
    'The Matrix',
    1999,
    0,
    /\b(?:morpheus|pill|what if|reality)\b/,
    'Morpheus offers Neo a choice between a familiar illusion and a disturbing truth about his world.',
    'What everyday revelation is getting the dramatic treatment of Neo’s choice?',
  ],
]

const foods =
  /\b(soup|pasta|pizza|eggs|rice|chicken|breakfast|dinner|noodles|pancakes|bacon|burgers|steak|sandwiches)\b/
// A template can have many different punchlines. Only ask a narrow visual
// question if the actual image text supports that particular setup.
function supportsFrame(frame, words) {
  switch (frame) {
    case 'literal':
      return foods.test(words) && /\bcook/.test(words)
    case 'trivia':
      return words.includes('harry potter') && /\bname (?:1|one|a) character\b/.test(words)
    case 'farewell':
      return /\blove you 3000\b/.test(words)
    case 'backfire':
      return /\bsuspend\w*/.test(words) && /\bschool\b/.test(words) && /\b(?:skip|fak\w*)\b/.test(words)
    case 'roles':
      return /\bwic[kh]?\b/.test(words) && /utah/.test(words) && /\bbetter\b/.test(words)
    case 'deadpan':
      return (
        (/\bvegetables?\b/.test(words) && /cook/.test(words) && /bad|spoil/.test(words)) ||
        (/\bmeme\b/.test(words) && /\bknow\b/.test(words))
      )
    default:
      return false
  }
}

export function storyLink(movie, season, words, labels = '') {
  const record = links.find(
    ([title, year, from, pattern]) =>
      title.toLowerCase() === movie.title.toLowerCase() &&
      year === Number(movie.year) &&
      (from ? movie.kind === 'series' && season >= from : movie.kind !== 'series') &&
      pattern.test(words + ' ' + labels),
  )
  if (!record) return
  const [, , , , detail, question, frame] = record
  if (frame && !supportsFrame(frame, words)) {
    return {
      detail,
      question:
        'What makes the new situation funny in light of this scene? Explain the specific comparison.',
    }
  }
  return { detail, question, frame }
}

// For recurrent kinds of wordplay, make the comparison explicit using the
// object or choice read by vision. Only fill a slot corroborated by the pixels.
export function connectClue(frame, answer, words) {
  if (!supportsFrame(frame, words)) return
  const both = (pattern) => pattern.test(answer) && pattern.test(words)
  if (frame === 'farewell' && both(/\b3000\b/))
    return 'Morgan makes “I love you” into a contest she can win with a really big number. Putting her words over Tony’s victory pose turns the celebration into a goodbye.'
  if (frame === 'trivia' && both(/\bharry potter\b/i))
    return 'Jake can name Harry Potter just by repeating the title. Even someone who has never read a page could pass this test of being a huge fan.'
  if (frame === 'literal') {
    const food = answer.toLowerCase().match(foods)?.[0]
    if (food && words.split(' ').includes(food))
      return (
        'The ' +
        food +
        ' turns “cook” back into an ordinary kitchen instruction. Walt delivers a request for food with the same urgency as a trip to the meth lab.'
      )
  }
  if (frame === 'backfire' && both(/\b(?:school|suspend\w*|illness)\b/i))
    return 'The student wanted to skip school. Getting suspended gives them even more time off, so the punishment is a win by Hulk’s logic.'
  if (frame === 'roles') {
    const pick = /(?:johnny|utah)/i.test(answer)
      ? 'Johnny Utah'
      : /wick/i.test(answer)
        ? 'John Wick'
        : ''
    if (pick)
      return (
        'The sign dares you to argue against ' +
        pick +
        '. Whichever side of the debate you take, you end up defending Keanu Reeves.'
      )
  }
  if (frame === 'deadpan' && both(/\bvegetables?\b/i) && /cook/.test(words))
    return 'Using up vegetables before they spoil gets the reverent delivery of a major life achievement. Anyone who has thrown away a bag of wilted greens might actually be impressed.'
  if (frame === 'deadpan' && both(/\bmeme\b/i) && /\bknow\b/.test(words))
    return 'Recognizing the reference makes you the “innie.” The version of you outside the office has no idea why this is funny, which is exactly how Lumon’s memory split works.'
}
