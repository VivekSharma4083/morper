// Edges are curated per target. Never infer continuity from a franchise name.
type Edge = {
  title: string
  year: number
  people: string
  background: string
  event: string
  optional: boolean
  wiki: string
}
function link(
  title: string,
  year: number,
  people: string,
  background: string,
  event: string,
  optional = false,
  wiki = title,
): Edge {
  return { title, year, people, background, event, optional, wiki }
}
const iron = link(
  'Iron Man',
  2008,
  'Tony Stark',
  'A weapons designer who builds a suit of armor. His confidence hides a fear of failing the people he loves.',
  'Seeing his weapons harm innocent people pushes Tony to shut down production and become Iron Man. Pepper Potts is the person he trusts to keep him grounded.',
  true,
  'Iron Man (2008 film)',
)
const cap = link(
  'Captain America: The First Avenger',
  2011,
  'Steve Rogers & Peggy Carter',
  'Steve is a stubborn idealist who volunteers for a wartime experiment. Peggy sees his courage before he gains superhuman strength.',
  'Steve crashes a plane to protect civilians. He wakes decades later, having missed a lifetime with Peggy.',
  true,
)
const team = link(
  'The Avengers',
  2012,
  'Tony, Steve, Thor, Natasha, Bruce & Clint',
  'Tony improvises and Steve leads. Thor is a prince from Asgard. Natasha Romanoff and Clint Barton are spies who trust each other with their lives. Bruce Banner becomes the Hulk under stress.',
  'Loki uses the Tesseract, which holds the Space Stone, to open a portal above New York. The six heroes unite to stop his invasion. Tony almost dies steering a missile through the portal.',
  false,
  'The Avengers (2012 film)',
)
const guardians = link(
  'Guardians of the Galaxy',
  2014,
  'Gamora, Nebula & Thanos',
  'Thanos raised Gamora and Nebula as rivals. Peter Quill leads a group of outlaws who stumble across the Power Stone.',
  'Gamora breaks with Thanos and finds a new family with the Guardians. They leave the Power Stone under the protection of the Nova Corps.',
  true,
  'Guardians of the Galaxy (film)',
)
const ultron = link(
  'Avengers: Age of Ultron',
  2015,
  'Vision, Wanda & Clint',
  'Tony and Bruce attempt to build an independent defense system. Clint keeps his family far away from the team’s dangerous work.',
  'Their creation Ultron turns on them. The Mind Stone gives life to Vision, an android who joins the Avengers alongside Wanda. The destruction in Sokovia triggers calls for oversight.',
  true,
)
const split = link(
  'Captain America: Civil War',
  2016,
  'Tony, Steve & Bucky',
  'The team disagrees about government oversight. Tony feels responsible for collateral damage. Steve fears being ordered to ignore people in danger.',
  'Tony discovers that a brainwashed Bucky killed his parents and Steve kept part of the truth from him. Steve leaves his shield behind. The Avengers split, though Steve leaves Tony a way to reach him.',
)
const strange = link(
  'Doctor Strange',
  2016,
  'Stephen Strange',
  'A surgeon learns magic after an accident damages his hands. His order guards Earth from supernatural threats.',
  'Strange uses the Time Stone inside the Eye of Agamotto to trap a powerful enemy in a loop. The sorcerers safeguard the Stone.',
  true,
  'Doctor Strange (2016 film)',
)
const thor = link(
  'Thor: Ragnarok',
  2017,
  'Thor, Loki & Bruce',
  'Thor and his adopted brother Loki have a long history of betrayal and reconciliation. Bruce struggles to share a body with Hulk.',
  'Asgard is destroyed. Thor, Loki, Hulk and the survivors escape into space, only to encounter an enormous ship. Thor now has a people to protect without a home.',
  true,
)
const snap = link(
  'Avengers: Infinity War',
  2018,
  'Thanos & the Infinity Stones',
  'Thanos believes halving the population will end scarcity. He needs all six Stones and a gauntlet strong enough to wield them.',
  'Thanos kills Loki, sacrifices Gamora, takes the Mind Stone from Vision and snaps away half of all life. Peter Parker, Strange, Wanda and many others vanish. Thor blames himself. Tony and Nebula are stranded on Titan.',
)
const quantum = link(
  'Ant-Man and the Wasp',
  2018,
  'Scott Lang & Hope van Dyne',
  'Scott can shrink past the scale of atoms into the Quantum Realm. Hope and her parents operate the equipment that brings him back.',
  'Scott enters the Quantum Realm for a short mission. The Snap takes the team at the controls, leaving him stranded without a way out.',
  true,
)
const carol = link(
  'Captain Marvel',
  2019,
  'Carol Danvers & Nick Fury',
  'Carol is a pilot with immense energy powers. Fury is the intelligence officer who will bring the Avengers together.',
  'Carol leaves Earth to help displaced people in space. She gives Fury an upgraded pager for emergencies. Fury uses it as the Snap hits.',
  true,
  'Captain Marvel (film)',
)
const earlySpider = link(
  'Spider-Man',
  2002,
  'Peter Parker & Norman Osborn',
  'In a different continuity, Tobey Maguire’s Peter is friends with Harry, the son of scientist Norman Osborn.',
  'An experimental serum creates Norman’s Green Goblin persona. He dies by his own glider while trying to kill Peter.',
  true,
  'Spider-Man (2002 film)',
)
const octavius = link(
  'Spider-Man 2',
  2004,
  'Peter Parker & Otto Octavius',
  'Otto is a scientist Peter admires. Four mechanical arms help him manipulate a fusion experiment.',
  'A failed experiment leaves the arms influencing Otto’s decisions. Peter appeals to his mentor’s humanity and Otto sacrifices himself to stop the reactor.',
  true,
)
const gwen = link(
  'The Amazing Spider-Man 2',
  2014,
  'Peter Parker & Gwen Stacy',
  'Andrew Garfield’s version of Peter loves Gwen, a scientist who insists on taking her own risks.',
  'Peter cannot stop Gwen from dying in a fall. The grief haunts him even after he returns to the suit.',
  true,
)
export const paths: Record<string, Edge[]> = {
  endgame: [iron, cap, team, guardians, ultron, split, strange, thor, snap, quantum, carol],
  infinity: [
    iron,
    cap,
    team,
    { ...guardians, optional: false },
    { ...ultron, optional: false },
    split,
    strange,
    { ...thor, optional: false },
  ],
  dune2: [
    link(
      'Dune',
      2021,
      'Paul, Jessica & House Atreides',
      'Paul is heir to House Atreides. His mother Jessica belongs to the Bene Gesserit, an order that shapes bloodlines and plants prophecies. Spice gives Paul glimpses of possible futures.',
      'The Emperor fears Duke Leto’s popularity and helps the Harkonnens destroy his house. Leto dies. Paul and Jessica flee with knowledge of the plot. Paul has seen armies fighting in his name and fears what he could become.',
      false,
      'Dune (2021 film)',
    ),
    link(
      'Dune',
      2021,
      'Chani, Stilgar & the Fremen',
      'Stilgar leads a Fremen community. Chani is a fighter Paul has seen in dreams. The Fremen conserve every drop of water, wear stillsuits and know how to move among giant sandworms.',
      'Stilgar offers Paul and Jessica shelter. Chani lends Paul a blade to fight Jamis. He kills Jamis and joins his people. Some Fremen already see signs that Paul is the promised outsider, the Lisan al-Gaib.',
      false,
      'Dune (2021 film)',
    ),
  ],
  across: [
    link(
      'Spider-Man: Into the Spider-Verse',
      2018,
      'Miles, Gwen & Peter B. Parker',
      'Brooklyn teenager Miles Morales is bitten by a spider. Gwen and Peter B. are Spider-People from parallel worlds, pulled into his by a particle collider.',
      'Miles loses his uncle Aaron, learns to use invisibility and bioelectricity, and sends his friends home. Gwen finds a way to reach him again across universes.',
    ),
  ],
  dark: [
    link(
      'Batman Begins',
      2005,
      'Bruce, Rachel & Gordon',
      'Bruce Wayne is secretly Batman. Rachel is his childhood friend and an assistant district attorney. Gordon is one of the few honest officers in Gotham.',
      'Bruce saves the city from his former teacher. Rachel knows his identity but cannot see a future with him while he lives behind the mask. Gordon warns that criminals may escalate in response to Batman.',
    ),
  ],
  home: [
    earlySpider,
    octavius,
    gwen,
    strange,
    link(
      'Spider-Man: Homecoming',
      2017,
      'Peter, Ned & Tony',
      'Peter is a high-school student mentored by Tony Stark. Ned is his best friend.',
      'Ned discovers Peter’s identity. Peter turns down a spot with the Avengers to focus on helping his neighborhood.',
      true,
    ),
    { ...snap, optional: true },
    link(
      'Avengers: Endgame',
      2019,
      'Peter Parker & Tony Stark',
      'Tony is a father figure who worries about the teenager he recruited.',
      'Peter returns from the Snap. Tony dies defeating Thanos and Peter feels pressure to become his successor.',
      true,
    ),
    link(
      'Spider-Man: Far From Home',
      2019,
      'Peter, MJ & Mysterio',
      'Peter wants a normal school trip and a chance to tell MJ how he feels. Mysterio presents himself as a new hero.',
      'MJ figures out Peter’s identity. Mysterio uses drones to fake disasters. After he dies, edited footage frames Peter for murder and reveals his identity to the world.',
    ),
  ],
  deadpool: [
    link(
      'Deadpool',
      2016,
      'Wade & Vanessa',
      'Wade is a mercenary with a talent for talking and a deep attachment to Vanessa.',
      'An experiment gives Wade extreme healing powers and permanent scars. He hides behind a red suit before reuniting with Vanessa.',
      true,
      'Deadpool (film)',
    ),
    link(
      'Logan',
      2017,
      'Logan & Laura',
      'Wolverine is a mutant with healing powers and metal claws. Laura is a young mutant created using his DNA.',
      'An aging Logan gives his life defending Laura and other children. His burial marked a farewell to this version of Wolverine.',
      false,
      'Logan (film)',
    ),
    link(
      'Deadpool 2',
      2018,
      'Wade, Peter & Cable',
      'Wade builds a makeshift family around an unlikely team called X-Force. Cable comes from the future.',
      'Wade uses Cable’s repaired time device to undo deaths including Vanessa’s and his teammate Peter’s. He has a history of bending timelines for his friends.',
    ),
  ],
}
export const keyOf = (edge: Pick<Edge, 'title' | 'year'>) => edge.title + ' (' + edge.year + ')'
// Character and object nodes link films across the timeline, including optional
// context. Only expose links supported by the visible event or background.
const threads: Record<string, Record<string, string[]>> = {
  'The Avengers': {
    main: ['Tony Stark', 'Steve Rogers', 'Thor', 'Bruce Banner', 'Natasha & Clint'],
    event: ['Infinity Stones'],
  },
  'Iron Man': { main: ['Tony Stark'] },
  'Captain America: The First Avenger': { main: ['Steve Rogers'] },
  'Captain America: Civil War': { main: ['Tony Stark', 'Steve Rogers'] },
  'Guardians of the Galaxy': { main: ['Thanos', 'Infinity Stones', 'Gamora & Nebula'] },
  'Avengers: Age of Ultron': {
    main: ['Tony Stark', 'Bruce Banner', 'Natasha & Clint'],
    event: ['Infinity Stones', 'Wanda & Vision'],
  },
  'Doctor Strange': { main: ['Doctor Strange'], event: ['Infinity Stones'] },
  'Thor: Ragnarok': { main: ['Thor', 'Bruce Banner'] },
  'Avengers: Infinity War': {
    main: ['Thanos', 'Infinity Stones'],
    event: ['Tony Stark', 'Thor', 'Gamora & Nebula', 'Wanda & Vision', 'Doctor Strange', 'Peter Parker'],
  },
  'Ant-Man and the Wasp': { main: ['Scott Lang'] },
  'Captain Marvel': { main: ['Carol Danvers'] },
  'Spider-Man': { main: ['Peter Parker'] },
  'Spider-Man 2': { main: ['Peter Parker'] },
  'The Amazing Spider-Man 2': { main: ['Peter Parker'] },
  'Spider-Man: Homecoming': { main: ['Peter Parker', 'Tony Stark'] },
  'Avengers: Endgame': { main: ['Peter Parker', 'Tony Stark'] },
  'Spider-Man: Far From Home': { main: ['Peter Parker', 'MJ'] },
  Deadpool: { main: ['Wade Wilson'] },
  'Deadpool 2': { main: ['Wade Wilson'] },
  Logan: { main: ['Wolverine'] },
}
export function connections(edge: Edge, events: boolean) {
  const tags = threads[edge.title]
  if (!tags) return [edge.people]
  return events ? [...tags.main, ...(tags.event ?? [])] : tags.main
}
export function guide(id: string, seen: string[], extra: boolean) {
  const all = paths[id] ?? []
  const titles = [...new Map(all.map((edge) => [keyOf(edge), edge])).values()]
  const unseen = all.filter((edge) => !seen.includes(keyOf(edge)))
  return {
    titles,
    edges: unseen.filter((edge) => extra || !edge.optional),
    more: unseen.some((edge) => edge.optional),
    known: titles.filter((edge) => seen.includes(keyOf(edge))).length,
  }
}
