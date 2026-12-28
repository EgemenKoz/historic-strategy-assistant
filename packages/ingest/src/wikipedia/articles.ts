export interface WikipediaArticle {
  /** Names the output file. Set by hand so it survives a page being renamed on Wikipedia. */
  id: string;
  /** Exact page title on en.wikipedia.org. */
  title: string;
}

/**
 * The first corpus: 15 battles chosen for variety rather than fame, so that a scenario with
 * any common terrain, weather or type of operation has something to retrieve.
 */
export const WIKIPEDIA_ARTICLES: readonly WikipediaArticle[] = [
  // 1939, Finland: forest and frozen lakes, extreme cold; small force against a large one
  { id: "battle-of-suomussalmi", title: "Battle of Suomussalmi" },
  // 1940, France: river crossing under air support, clear spring weather
  { id: "battle-of-sedan-1940", title: "Battle of Sedan (1940)" },
  // 1941, Mediterranean: airborne assault on a mountainous island
  { id: "battle-of-crete", title: "Battle of Crete" },
  // 1941, Eastern Front: defence in depth, autumn mud then severe cold
  { id: "battle-of-moscow", title: "Battle of Moscow" },
  // 1942, North Africa: desert, minefields, set-piece attack
  { id: "second-battle-of-el-alamein", title: "Second Battle of El Alamein" },
  // 1942, Eastern Front: urban combat, then encirclement in winter
  { id: "battle-of-stalingrad", title: "Battle of Stalingrad" },
  // 1943, Eastern Front: armour on open steppe in summer, prepared defences
  { id: "battle-of-kursk", title: "Battle of Kursk" },
  // 1943, Pacific: amphibious assault on a fortified atoll, tide too low for landing craft
  { id: "battle-of-tarawa", title: "Battle of Tarawa" },
  // 1944, Italy: mountain defence, winter rain and mud
  { id: "battle-of-monte-cassino", title: "Battle of Monte Cassino" },
  // 1944, France: amphibious assault below bluffs, rough sea and low cloud
  { id: "omaha-beach", title: "Omaha Beach" },
  // 1944, India: jungle hills, siege supplied by air, monsoon
  { id: "battle-of-kohima", title: "Battle of Kohima" },
  // 1944, Germany: dense forest, rain, mud and snow
  { id: "battle-of-hurtgen-forest", title: "Battle of Hürtgen Forest" },
  // 1944, Ardennes: surprise offensive in fog and snow that grounded aircraft
  { id: "battle-of-the-bulge", title: "Battle of the Bulge" },
  // 1945, Germany: assault on a large city
  { id: "battle-of-berlin", title: "Battle of Berlin" },
  // 1945, East Asia: wide encirclement across desert and mountains
  { id: "soviet-invasion-of-manchuria", title: "Soviet invasion of Manchuria" },
];
