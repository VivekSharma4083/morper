import type { Tie, Relationship } from './relationships'

// Independently authored from the earlier introductions. No links from the
// selected movie's LARP cast, plot or ending are used for Catch-up.
const introductions: Record<string, Tie[]> = {
  'The Avengers': [
    [
      'Tony Stark',
      'Steve Rogers',
      'Allies',
      'Team dynamics',
      'Steve leads by the book. Tony improvises. Their styles clash even when their goals line up.',
    ],
    [
      'Tony Stark',
      'Bruce Banner',
      'Allies',
      'Science partners',
      'Tony is fascinated by the mind behind the Hulk. Bruce is used to people seeing only the danger.',
    ],
    [
      'Steve Rogers',
      'Natasha Romanoff',
      'Allies',
      'Soldier & spy',
      'Steve comes from an army background. Natasha brings a spy’s instincts to the team.',
    ],
    [
      'Natasha Romanoff',
      'Clint Barton',
      'Allies',
      'Trusted partners',
      'The two spies trust each other with their lives. Their bond predates the team.',
    ],
    [
      'Steve Rogers',
      'Thor',
      'Allies',
      'Fellow fighters',
      'Steve is a soldier from Earth. Thor is a prince from Asgard. They bring different kinds of battlefield experience to the team.',
    ],
  ],
  'Captain America: The First Avenger': [
    [
      'Steve Rogers',
      'Peggy Carter',
      'Love',
      'Early connection',
      'Peggy sees courage in Steve before the wartime experiment gives him superhuman strength.',
    ],
  ],
  'Captain America: Civil War': [
    [
      'Tony Stark',
      'Steve Rogers',
      'Conflict',
      'Who decides?',
      'Tony wants oversight after the damage the team has caused. Steve fears a government might order them to stand aside.',
    ],
  ],
  'Guardians of the Galaxy': [
    [
      'Gamora',
      'Nebula',
      'Family',
      'Sisters & rivals',
      'Thanos raised the two sisters in competition with one another.',
    ],
    [
      'Thanos',
      'Gamora',
      'Family',
      'Adoptive father',
      'Thanos sees Gamora as a weapon and measures her against Nebula.',
    ],
    [
      'Thanos',
      'Nebula',
      'Family',
      'Adoptive father',
      'Nebula grew up under pressure to prove herself against Gamora.',
    ],
  ],
  'Avengers: Age of Ultron': [
    [
      'Tony Stark',
      'Bruce Banner',
      'Allies',
      'Science partners',
      'The two scientists work on an independent defense system to protect Earth.',
    ],
  ],
  'Thor: Ragnarok': [
    [
      'Thor',
      'Loki',
      'Family',
      'Brothers',
      'Thor and his adopted brother Loki have a long history of betrayal and reconciliation.',
    ],
  ],
  'Ant-Man and the Wasp': [
    [
      'Scott Lang',
      'Hope van Dyne',
      'Allies',
      'Quantum partners',
      'Scott can shrink to subatomic size. Hope’s family operates the equipment that brings him back.',
    ],
  ],
  'Captain Marvel': [
    [
      'Carol Danvers',
      'Nick Fury',
      'Allies',
      'Pilot & agent',
      'Carol is a pilot with immense energy powers. Fury is an intelligence officer on Earth.',
    ],
  ],
  'Spider-Man': [
    [
      'Peter Parker (2002)',
      'Norman Osborn',
      'Context',
      'A friend’s father',
      'In this continuity, Peter is friends with Harry, the son of scientist Norman Osborn.',
    ],
  ],
  'Spider-Man 2': [
    [
      'Peter Parker (2002)',
      'Otto Octavius',
      'Allies',
      'A scientific idol',
      'Peter admires Otto’s work on fusion. His mentor uses mechanical arms to handle the experiment.',
    ],
  ],
  'The Amazing Spider-Man 2': [
    [
      'Peter Parker (2014)',
      'Gwen Stacy',
      'Love',
      'Partners',
      'In this version of the story, Peter loves Gwen, a scientist who insists on choosing her own risks.',
    ],
  ],
  'Spider-Man: Homecoming': [
    [
      'Peter Parker',
      'Tony Stark',
      'Allies',
      'Mentor & student',
      'Tony mentors Peter while he tries to balance high school and superhero duties.',
    ],
    ['Peter Parker', 'Ned Leeds', 'Allies', 'Best friends', 'Ned is Peter’s closest friend at school.'],
  ],
  'Avengers: Endgame': [
    [
      'Peter Parker',
      'Tony Stark',
      'Allies',
      'Father figure',
      'Tony feels responsible for the teenager he recruited.',
    ],
  ],
  'Spider-Man: Far From Home': [
    [
      'Peter Parker',
      'MJ',
      'Love',
      'School crush',
      'Peter hopes a school trip will give him a chance to tell MJ how he feels.',
    ],
    [
      'Peter Parker',
      'Mysterio',
      'Context',
      'A new hero',
      'Mysterio presents himself to Peter as another superhero. Peter would like a break from the job.',
    ],
  ],
  Deadpool: [
    [
      'Wade Wilson',
      'Vanessa',
      'Love',
      'Partners',
      'Vanessa is the person behind Wade’s fiercely protective streak.',
    ],
  ],
  Logan: [
    [
      'Logan',
      'Laura',
      'Family',
      'Shared DNA',
      'This version of Logan and the young mutant Laura share a genetic connection.',
    ],
  ],
  'Deadpool 2': [
    [
      'Wade Wilson',
      'Cable',
      'Context',
      'Two timelines',
      'Wade is building an unlikely team in the present. Cable comes from the future.',
    ],
  ],
  Dune: [
    [
      'Paul Atreides',
      'Lady Jessica',
      'Family',
      'Mother & son',
      'Jessica is Paul’s mother and a member of the Bene Gesserit, an order that shapes bloodlines and plants prophecies.',
    ],
    [
      'Paul Atreides',
      'Chani',
      'Context',
      'A face in his dreams',
      'Paul has seen Chani, a Fremen fighter, in his dreams of possible futures.',
    ],
    [
      'Chani',
      'Stilgar',
      'Allies',
      'Fremen community',
      'Chani is a fighter in the desert community led by Stilgar.',
    ],
  ],
  'Spider-Man: Into the Spider-Verse': [
    [
      'Miles Morales',
      'Gwen Stacy',
      'Context',
      'Parallel worlds',
      'Miles lives in Brooklyn. Gwen is a Spider-Person from a parallel world brought into his by a collider.',
    ],
    [
      'Miles Morales',
      'Peter B. Parker',
      'Context',
      'Two Spider-Men',
      'Miles is new to his powers. Peter B. is an older Spider-Man from another universe.',
    ],
  ],
  'Batman Begins': [
    [
      'Bruce Wayne',
      'Rachel Dawes',
      'Allies',
      'Childhood friends',
      'Rachel grew up with Bruce and works as an assistant district attorney in Gotham.',
    ],
    [
      'Bruce Wayne',
      'Jim Gordon',
      'Allies',
      'Inside & outside the law',
      'Bruce works behind a mask. Gordon is one of the honest police officers in Gotham.',
    ],
  ],
}

const outcomes: Record<string, Tie[]> = {
  'Iron Man': [
    [
      'Tony Stark',
      'Pepper Potts',
      'Allies',
      'Trust',
      'Pepper keeps Tony grounded as he walks away from weapons production to become Iron Man.',
    ],
  ],
  'Captain America: Civil War': [
    [
      'Steve Rogers',
      'Bucky Barnes',
      'Allies',
      'A secret kept',
      'Steve kept part of the truth about Bucky’s role in the death of Tony’s parents from Tony.',
    ],
    [
      'Tony Stark',
      'Bucky Barnes',
      'Conflict',
      'A painful discovery',
      'Tony finds out that Bucky killed his parents while brainwashed.',
    ],
  ],
  'Avengers: Infinity War': [
    [
      'Tony Stark',
      'Nebula',
      'Allies',
      'Stranded on Titan',
      'After the Snap, Tony and Nebula are left far from home on Titan.',
    ],
    [
      'Thor',
      'Thanos',
      'Conflict',
      'A missed chance',
      'Thor believes he could have prevented the Snap by stopping Thanos in time.',
    ],
    [
      'Thanos',
      'Gamora',
      'Family',
      'The price of a Stone',
      'Thanos sacrifices his adopted daughter on Vormir to obtain the Soul Stone.',
    ],
    [
      'Thanos',
      'Vision',
      'Conflict',
      'The Mind Stone',
      'Thanos takes the Mind Stone from Vision to complete his collection.',
    ],
    [
      'Thanos',
      'Loki',
      'Conflict',
      'The opening attack',
      'Loki dies confronting Thanos aboard the Asgardians’ ship.',
    ],
    [
      'Tony Stark',
      'Thanos',
      'Conflict',
      'Battle on Titan',
      'Tony fights Thanos on Titan but cannot keep him from completing the gauntlet.',
    ],
  ],
  'Avengers: Age of Ultron': [
    [
      'Wanda Maximoff',
      'Vision',
      'Allies',
      'New recruits',
      'Wanda and Vision both join the Avengers after the battle with Ultron.',
    ],
  ],
  'Spider-Man: Far From Home': [
    [
      'Peter Parker',
      'Mysterio',
      'Conflict',
      'Public betrayal',
      'Mysterio’s edited footage frames Peter for murder and reveals his identity.',
    ],
  ],
  Dune: [
    [
      'Paul Atreides',
      'Stilgar',
      'Allies',
      'Desert refuge',
      'Stilgar offers shelter to Paul and Jessica after they flee the attack on their house.',
    ],
    [
      'Paul Atreides',
      'Chani',
      'Allies',
      'A borrowed blade',
      'Chani lends Paul a blade to face Jamis. His victory earns him a place among the Fremen.',
    ],
    [
      'Paul Atreides',
      'Duke Leto',
      'Family',
      'A house divided',
      'Paul loses his father when the Emperor helps the Harkonnens destroy House Atreides.',
    ],
  ],
  'Spider-Man: Into the Spider-Verse': [
    [
      'Miles Morales',
      'Gwen Stacy',
      'Allies',
      'Across universes',
      'Miles sends Gwen home. She finds a way to reach him again from her own universe.',
    ],
  ],
  'Deadpool 2': [
    [
      'Wade Wilson',
      'Peter',
      'Allies',
      'Second chance',
      'Wade uses Cable’s repaired device to save his teammate Peter.',
    ],
  ],
}

export function earlierLinks(edges: { title: string }[], events: boolean): Relationship[] {
  const pairs = new Map<string, Relationship>()
  for (const { title } of edges) {
    const ties = [...(introductions[title] ?? []), ...(events ? (outcomes[title] ?? []) : [])]
    for (const [a, b, kind, label, detail] of ties) {
      pairs.set([a, b].sort().join('|'), { a, b, kind, label, detail, source: title })
    }
  }
  return [...pairs.values()]
}

// When a film starts a new continuity, introduce only the starting cast
// relationships. These notes do not depend on the LARP character cards.
const startingCast: Record<string, Tie[]> = {
  batman: [
    [
      'Bruce Wayne',
      'Jim Gordon',
      'Allies',
      'Detective work',
      'Gordon is one of the few police officers willing to let Batman examine a crime scene.',
    ],
  ],
  dune: [
    [
      'Paul Atreides',
      'Lady Jessica',
      'Family',
      'Mother & son',
      'Paul’s mother is a member of the Bene Gesserit, an order that trains its members in extraordinary skills.',
    ],
    [
      'Paul Atreides',
      'Duke Leto',
      'Family',
      'Father & heir',
      'Paul is the heir to House Atreides. His father, Duke Leto, leads the house.',
    ],
    [
      'Duke Leto',
      'Lady Jessica',
      'Love',
      'Partners',
      'Jessica and Leto are Paul’s parents. Their family has to navigate a court where marriage is a political tool.',
    ],
  ],
  interstellar: [
    [
      'Cooper',
      'Murph',
      'Family',
      'Father & daughter',
      'Cooper is a farmer and former pilot. His daughter Murph shares his curiosity about how things work.',
    ],
  ],
  inception: [
    [
      'Dom Cobb',
      'Arthur',
      'Allies',
      'Dream specialists',
      'Cobb specializes in extracting information from dreams. Arthur handles the planning behind the work.',
    ],
  ],
  oppenheimer: [
    [
      'J. Robert Oppenheimer',
      'Kitty Oppenheimer',
      'Love',
      'Marriage',
      'Robert is a theoretical physicist. His wife Kitty trained in biology.',
    ],
    [
      'J. Robert Oppenheimer',
      'Leslie Groves',
      'Allies',
      'Project leads',
      'Robert is the scientific director at Los Alamos. Groves heads the military side of the Manhattan Project.',
    ],
  ],
}
export function introductoryLinks(id: string): Relationship[] {
  return (startingCast[id] ?? []).map(([a, b, kind, label, detail]) => ({
    a,
    b,
    kind,
    label,
    detail,
    source: 'Spoiler-free introduction',
  }))
}
