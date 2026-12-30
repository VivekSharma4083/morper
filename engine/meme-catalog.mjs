// Reviewed Imgflip posts. Keep only an ID and original notes, and show
// each remote image with a link back to its public source page.
const meme = (id, name, alt, context, joke, from = 1) => ({ id, name, alt, context, joke, from })

export const movieMemes = {
  endgame: [
    meme(
      '3k0ayu',
      'An absolute win',
      'Hulk celebrates a student getting suspended for skipping school.',
      'During the time travel tests, Hulk celebrates getting Scott back in one piece even though the experiment goes badly wrong.',
      'The student wanted a day off school. Getting suspended delivers even more time off, so Hulk treats the punishment as a victory.',
    ),
    meme(
      '304fzk',
      'I love you 3000',
      'Tony Stark spreads his arms above the words “I love you 3000”.',
      'Morgan tries to outdo her dad at bedtime by putting a number on how much she loves him. Tony later repeats it in his farewell.',
      'Fans use 3000 as shorthand for an enormous amount of love. Seeing Tony in a triumphant pose makes the farewell especially bittersweet.',
    ),
  ],
  oppenheimer: [
    meme(
      '7tb6nl',
      'Barbenheimer',
      'Two ticket requests pair a dark outfit with Oppenheimer and a pink kit with Barbie.',
      'Barbie and Oppenheimer opened on the same day in 2023. Moviegoers turned the clash of moods into a double feature.',
      'A change of shirt makes the same footballer look dressed for two completely different movies. Fans started treating the outfit change as part of the ritual.',
    ),
  ],
  across: [
    meme(
      '7swqqv',
      'A canon event',
      'Miguel O’Hara declares a canon event against a swirling portal.',
      'Miguel believes some painful experiences must happen in every Spider-person’s life to preserve their universe.',
      'Fans give ordinary embarrassing mistakes cosmic importance. Calling one a canon event is an excuse to let a friend learn the hard way.',
    ),
  ],
  interstellar: [
    meme(
      '7xis4c',
      'Waiting on Miller’s planet',
      'Two astronauts propose waiting on a planet where an hour costs seven Earth years so graduation comes faster.',
      'Gravity near the black hole makes an hour on Miller’s planet last about seven years back on Earth.',
      'The astronauts fear losing those years. Students waiting for graduation would happily take the shortcut.',
    ),
  ],
  batman: [
    meme(
      '6d1ijl',
      'Drop the “The”',
      'A conversation about dropping “the” from a name cuts to Robert Pattinson as Batman.',
      'In The Social Network, Sean Parker suggests shortening The Facebook to Facebook. The Batman puts that same little word in front of a familiar name.',
      'The edit turns branding advice for a tech company into a completely unnecessary note on the title of a superhero movie.',
    ),
  ],
  deadpool: [
    meme(
      'atfxrq',
      'Gambit introduces himself',
      'A reaction image jokes about Deadpool trying to understand Gambit’s introduction.',
      'Channing Tatum introduces Gambit as Remy LeBeau with a pronounced Cajun accent. Deadpool immediately draws attention to the delivery.',
      'A dramatic superhero introduction becomes a request for subtitles. The reaction image exaggerates Deadpool’s confusion.',
    ),
  ],
  dune2: [
    meme(
      '8l71jc',
      'Lisan al-Gaib!',
      'Paul barely starts saying his name before Stilgar declares him the prophesied savior.',
      'Stilgar treats even Paul’s reluctance to be worshipped as proof that the prophecy is coming true.',
      'Paul only gets halfway through introducing himself. For Stilgar, even that is enough evidence. Fans reuse his reaction to celebrate tiny achievements.',
    ),
  ],
  infinity: [
    meme(
      '2x6mdq',
      'You should have gone for the head',
      'Thanos borrows a line about seeing the future before mocking Thor’s aim.',
      'Thor thinks his strike has stopped Thanos. The blow still leaves Thanos able to use the Infinity Stones.',
      'Thanos borrows Doctor Strange’s foresight to tell Thor where to aim when it is already too late to try again.',
    ),
  ],
  inception: [
    meme(
      '14t5u4',
      'We need to go deeper',
      'The same conversation about going deeper repeats inside a smaller copy of itself.',
      'The team enters dreams inside other dreams, each with its own sense of time.',
      'The picture literally puts a copy of itself inside itself. Fans use this format whenever a solution adds another layer to the problem.',
    ),
  ],
  dune: [
    meme(
      '6jr6gy',
      'Two versions of Paul',
      'Two versions of a character from the same story sit above pictures of Timothée Chalamet and Kyle MacLachlan.',
      'Kyle MacLachlan played Paul Atreides in the 1984 adaptation. Timothée Chalamet took on the same role in 2021.',
      'The matching costumes and hairstyles turn a casting comparison into a spot-the-resemblance game across two generations of adaptations.',
    ),
  ],
  dark: [
    meme(
      '2id2fg',
      'Why so serious?',
      'The Joker stares at the viewer beneath his signature question.',
      'The Joker uses the question while telling an unsettling story about his scars. His stories keep changing, so an explanation becomes another threat.',
      'Fans borrow that menacing stare to tease someone for taking an ordinary situation far too seriously.',
    ),
  ],
  home: [
    meme(
      '6getcn',
      'Spider-Man pointing',
      'Three cartoon Spider-Men point at one another in a summary of No Way Home.',
      'A scene from the original Spider-Man cartoon became a meme about two people making the same accusation. This remix adds a third Spider-Man.',
      'Three actors play different versions of Peter Parker in No Way Home. A joke about identical impostors doubles as a surprisingly accurate plot summary.',
    ),
  ],
}
export const showMemes = {
  169: [
    meme(
      '7b7hfs',
      'We need to cook',
      'Walter White holds a tin of soup while telling Jesse they need to cook.',
      'Walt’s diagnosis sets the story in motion. When he talks about cooking with Jesse, he usually means their illegal business.',
      'Walter’s serious speech makes Jesse expect another batch of meth, but the soup can reveals that the only thing cooking is lunch.',
    ),
    meme(
      '120kve',
      'Say my name',
      'Walter in his black hat demands that someone say his name.',
      'Walt wants a rival to acknowledge his reputation as Heisenberg. The demand turns a negotiation into a display of power.',
      'Fans borrow the intimidating pose whenever they want an absurd amount of credit for a minor accomplishment.',
      5,
    ),
  ],
  2993: [
    meme(
      '51byqu',
      'Eleven’s Eggos',
      'Eleven demands her frozen waffles with a fiercely determined expression.',
      'After escaping the lab, Eleven discovers Eggo waffles. They become a familiar comfort in a world full of danger.',
      'Eleven looks ready to fight a monster over a plate of waffles. Her fierce expression makes breakfast feel like an emergency.',
    ),
    meme(
      '8s1evc',
      'When the lights flicker',
      'A calm cartoon character looks terrified by flickering lights after watching Stranger Things.',
      'Joyce notices that the lights can carry messages from Will in the Upside Down.',
      'An electrical fault used to mean changing a bulb. After watching Joyce, the same flicker looks like a message from another dimension.',
    ),
  ],
  39868: [
    meme(
      '4jxczj',
      'Kaleen Bhaiya handles the cake',
      'Kaleen Bhaiya calmly promises to arrange a cake and says not to worry.',
      'Kaleen Bhaiya commands a criminal empire with a measured voice. Even a quiet promise sounds like an order that will be carried out.',
      'The Hindi caption makes Kaleen Bhaiya treat a birthday cake like a high-stakes operation. Even a simple party errand needs a crime boss.',
    ),
  ],
  15299: [
    meme(
      '91cgb8',
      'It was perfect',
      'Homelander describes every last detail as perfect in a television interview.',
      'Homelander sells an idealized version of his childhood for the cameras. The audience knows how carefully his public image is managed.',
      'The exaggerated praise works both as genuine enthusiasm and as a way to pretend a disaster went exactly to plan.',
    ),
  ],
  17861: [
    meme(
      '49rvw5',
      'Mother’s Day in Winden',
      'A woman in Winden checks a calendar and realizes it is Mother’s Day.',
      'Time travel in Winden tangles generations of the same families. Finding out who is related to whom becomes part of the mystery.',
      'Mother’s Day should mean one easy phone call. In Winden, the family tree can turn that call into a research project.',
    ),
  ],
  82: [
    meme(
      '1qcdcd',
      'Brace yourselves',
      'Ned Stark leans on his sword and warns that exams are coming.',
      'Winter is coming is the warning passed down by House Stark. Ned treats preparing for winter as a matter of survival.',
      'Students replace the approaching winter with exam season. Ned’s solemn expression makes an ordinary deadline feel like an existential threat.',
    ),
  ],
  43728: [
    meme(
      '5dlo62',
      'Ask Chellam Sir',
      'Srikant calls Chellam Sir to ask about exam coaching for his children.',
      'Srikant calls on Chellam Sir, a retired intelligence officer with an uncanny ability to find answers in a crisis.',
      'Srikant uses his intelligence contact as a school counselor. The joke is that even a parenting question deserves a top-secret source.',
      2,
    ),
  ],
  18197: [
    meme(
      '2eiykv',
      'An urgent phone call',
      'A tense phone call becomes a question from relatives asking for the time.',
      'A mysterious call launches a countdown to disaster in Mumbai. Ordinary phone conversations quickly take on a sense of urgency.',
      'The caption gives the same anxious expression to someone answering a mundane family question. The contrast supplies the joke.',
    ),
  ],
  269: [
    meme(
      '17crh6',
      'By order of the Peaky Blinders',
      'A birthday wish arrives as an order from the Peaky Blinders.',
      'The Shelby gang invokes its name to make sure a command carries weight.',
      'Attaching that threat to a cheerful birthday greeting makes celebrating sound compulsory.',
    ),
  ],
  46562: [
    meme(
      '7hyl1z',
      'Older than Yoda',
      'Ellie asks Joel how old he is and gets a comparison to Yoda.',
      'Ellie likes to tease Joel, whose dry replies disguise how much he comes to care about her.',
      'The fan-written reply makes Joel older than a centuries-old Jedi. It compresses their entire generation gap into two lines.',
    ),
  ],
  43687: [
    meme(
      '5p9bk4',
      'Red light, green light',
      'A smiling player and a terrified player react to the same playground game.',
      'The first challenge turns a children’s game into a lethal test of stillness. Player 001 keeps smiling while the other players panic.',
      'Fans reuse those opposite expressions for two people experiencing the same stressful situation very differently.',
    ),
    meme(
      '5q46bn',
      'The dalgona challenge',
      'A player focused on his candy is labeled as someone relying on social media to avoid boredom.',
      'Players must separate a shape from brittle sugar without cracking it. Gi-hun tries a surprising technique to free his umbrella.',
      'The labels turn his desperate concentration into a picture of someone reaching for social media the moment they feel bored.',
    ),
  ],
  53647: [
    meme(
      '8svv25',
      'It’s Wednesday',
      'Wednesday Addams gives a deadpan stare over a reminder about the day of the week.',
      'Wednesday Addams rarely reacts the way other people expect. Her name also happens to be a day of the week.',
      'A weekly calendar reminder becomes a character introduction. The command to look unsurprised is especially funny coming from that blank expression.',
    ),
  ],
}
export const otherMovies = {
  'the matrix reloaded|2003': [
    meme(
      '7algbq',
      'A phone book full of Smiths',
      'A crowd of identical agents illustrates a joke about the number of Smiths in a phone book.',
      'Agent Smith can overwrite others with copies of himself. Neo has to face an entire crowd of the same opponent.',
      'The crowd of identical agents makes every Smith in the phone book look like another clone of the same agent.',
    ),
  ],
}
