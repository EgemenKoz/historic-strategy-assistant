/** A passage that helps to answer a query, named by a few words that only it contains. */
export interface Passage {
  /** The title of the article it is in. */
  article: string;
  /** Copied exactly from the article. */
  quote: string;
}

export interface EvalQuery {
  id: string;
  text: string;
  /** Finding any one of these is a success: there is rarely a single right comparison. */
  passages: Passage[];
}

/**
 * Invented situations, as a user would describe them. They name no battle, person or place of the
 * war: finding the comparable battle is the search's job. The passages were chosen by reading the
 * articles, not from search results, which would only confirm what the search already finds.
 */
export const SCENARIOS: readonly EvalQuery[] = [
  {
    id: "ski-troops-against-column",
    text: "It is midwinter. A motorised division, several times larger than my force, is coming through the forest along a single road. My light infantry knows the country and can move on skis. How do I stop them?",
    passages: [
      {
        article: "Battle of Suomussalmi",
        quote: "Finnish troops possessed higher mobility due to skis and sleds",
      },
      {
        article: "Battle of Suomussalmi",
        quote: "became easy targets for the mobile Finnish ski troops",
      },
      {
        article: "Battle of Suomussalmi",
        quote: "JR 27 had severed the Soviet Raate road communication link",
      },
    ],
  },
  {
    id: "attack-through-wet-forest",
    text: "I have more men, tanks and aircraft than the enemy, but I have to attack through a dense, wet forest with steep ravines in late autumn. Will my advantages still count?",
    passages: [
      {
        article: "Battle of Hürtgen Forest",
        quote: "was thus greatly negated by weather and terrain",
      },
      {
        article: "Battle of Hürtgen Forest",
        quote: "its effects of reducing artillery effectiveness",
      },
    ],
  },
  {
    id: "impassable-flank",
    text: "The wooded hills on my flank look impassable for tanks. I want to hold them with one weak division and keep my best troops elsewhere. Is that safe?",
    passages: [
      {
        article: "Battle of Sedan (1940)",
        quote: "They were certain such terrain could not be crossed by tanks",
      },
      {
        article: "Battle of Sedan (1940)",
        quote: "The French had long believed that the German Army would not attack",
      },
      {
        article: "Soviet invasion of Manchuria",
        quote: "believed the Greater Khingan to be impassable",
      },
      {
        article: "Battle of the Bulge",
        quote: "Because the Ardennes was considered a quiet sector",
      },
    ],
  },
  {
    id: "river-crossing-with-air-support",
    text: "I have to cross a river under fire from concrete bunkers, with enemy guns on the heights behind them. I have little artillery but many dive bombers. What can they achieve?",
    passages: [
      {
        article: "Battle of Sedan (1940)",
        quote: "The Luftwaffe cowed the defenders, breaking them psychologically",
      },
      {
        article: "Battle of Sedan (1940)",
        quote: "none of the bunkers had been destroyed by direct hits",
      },
    ],
  },
  {
    id: "counter-attack-on-bridgehead",
    text: "Enemy infantry got across the river last night, but their tanks are still on the far bank. My armoured reserve is hours away. Do I strike at once with what I have, or wait and prepare?",
    passages: [
      {
        article: "Battle of Sedan (1940)",
        quote: "The Germans had a seven-hour delay in getting their armour across the bridge",
      },
      {
        article: "Battle of Sedan (1940)",
        quote: "could have prevented Guderian from breaking out of the bridgeheads",
      },
    ],
  },
  {
    id: "airborne-assault-on-island",
    text: "I want to seize a mountainous island with parachute and glider troops, without control of the sea. What should they take first, and what losses should I expect?",
    passages: [
      {
        article: "Battle of Crete",
        quote: "it was the largest airfield and big enough for heavy transport aircraft",
      },
      {
        article: "Battle of Crete",
        quote: "parachuting a small force onto enemy airfields",
      },
      {
        article: "Battle of Crete",
        quote: "concluded after the war that Crete was the death of the airborne force",
      },
    ],
  },
  {
    id: "landing-on-atoll",
    text: "My marines will land on a small, flat island behind a shallow reef, and every part of it is fortified. What could go wrong?",
    passages: [
      {
        article: "Battle of Tarawa",
        quote: "the miscalculation of the tide and the height of the obstructing coral reefs",
      },
      {
        article: "Battle of Tarawa",
        quote: "usually went off before penetrating the Japanese defensive works",
      },
      {
        article: "Battle of Tarawa",
        quote: "the need for hydrographic reconnaissance and underwater demolition",
      },
    ],
  },
  {
    id: "landing-below-bluffs",
    text: "I land infantry at dawn on a beach below steep bluffs. The sea is rough, so boats may drift and tanks may not arrive. What should I prepare for?",
    passages: [
      {
        article: "Omaha Beach",
        quote: "Because sea conditions were so rough",
      },
      {
        article: "Omaha Beach",
        quote: "they had to wade through water sometimes neck deep",
      },
      {
        article: "Omaha Beach",
        quote: "Nearly all had landed at least a few hundred meters off target",
      },
    ],
  },
  {
    id: "defend-coast-with-few-troops",
    text: "I have few troops to defend a long coast. Do I put everything at the water's edge, or keep a strong reserve inland?",
    passages: [
      {
        article: "Omaha Beach",
        quote: "their plan was to stop the invasion at the beaches",
      },
      {
        article: "Omaha Beach",
        quote: "strategy to concentrate defenses at the water's edge",
      },
      {
        article: "Battle of Tarawa",
        quote: "stop the attackers in the water or pin them on the beaches",
      },
    ],
  },
  {
    id: "prepare-against-armour",
    text: "In about three months the enemy will attack with massed armour across open steppe. I have plenty of labour. How should I build my defence?",
    passages: [
      {
        article: "Battle of Kursk",
        quote: "each constructed three main defensive belts in their sectors",
      },
      {
        article: "Battle of Kursk",
        quote: "Anti-tank forces were incorporated into every level of command",
      },
      {
        article: "Battle of Kursk",
        quote: "make the enemy exhaust himself against our defences",
      },
    ],
  },
  {
    id: "infantry-afraid-of-tanks",
    text: "My infantry runs when tanks appear. How can I train them to stay in their trenches and destroy tanks at close range?",
    passages: [
      {
        article: "Battle of Kursk",
        quote: "help them overcome the tank phobia",
      },
    ],
  },
  {
    id: "breach-deep-minefields",
    text: "I attack in the desert against deep minefields covered by anti-tank guns, and there is no open flank. How do I get my tanks through?",
    passages: [
      {
        article: "Second Battle of El Alamein",
        quote: "Montgomery intended to cut two corridors through the Axis minefields",
      },
      {
        article: "Second Battle of El Alamein",
        quote: "Engineers would clear and mark the two lanes through the minefields",
      },
    ],
  },
  {
    id: "hide-an-offensive",
    text: "I am massing tanks and ammunition in flat country, within reach of enemy reconnaissance aircraft. How do I hide where and when I will attack?",
    passages: [
      {
        article: "Second Battle of El Alamein",
        quote: "real tanks and field guns were disguised as trucks",
      },
      {
        article: "Battle of Kursk",
        quote: "constructing dummy airfields and depots",
      },
      {
        article: "Battle of Monte Cassino",
        quote: "left behind dummy tanks and vehicles",
      },
      {
        article: "Battle of the Bulge",
        quote: "a special radio silence order was imposed",
      },
    ],
  },
  {
    id: "infantry-in-ruined-city",
    text: "I defend a ruined city against an enemy with better tanks, artillery and air support. How can my infantry take those advantages away?",
    passages: [
      {
        article: "Battle of Stalingrad",
        quote: "keeping Soviet front-line positions as close as possible",
      },
      {
        article: "Battle of Stalingrad",
        quote: "with buildings fortified as strongpoints with clear fields of fire",
      },
    ],
  },
  {
    id: "weakly-held-flanks",
    text: "My best divisions are tied up in street fighting, while poorly equipped allied troops guard the long flanks on open ground. What is the danger?",
    passages: [
      {
        article: "Battle of Stalingrad",
        quote: "were being defended by a single platoon",
      },
      {
        article: "Battle of Stalingrad",
        quote: "punch through the overstretched and weakly defended flanks",
      },
      {
        article: "Battle of Stalingrad",
        quote: "was overrun, due to thin lines",
      },
    ],
  },
  {
    id: "surrounded-in-winter",
    text: "My army is surrounded in winter. Should I break out now, or hold my ground and be supplied by air?",
    passages: [
      {
        article: "Battle of Stalingrad",
        quote: "Despite Manstein's recommendation for a breakout",
      },
      {
        article: "Battle of the Bulge",
        quote: "supplies (primarily ammunition) were dropped over four of the next five days",
      },
      {
        article: "Battle of Kohima",
        quote: "Allied air supply enabled British and Indian troops to hold out",
      },
    ],
  },
  {
    id: "garrison-on-jungle-ridge",
    text: "A small garrison on a steep jungle ridge blocks the only supply road. It is cut off and running out of drinking water. How long can it hold?",
    passages: [
      {
        article: "Battle of Kohima",
        quote: "they were very short of drinking water",
      },
      {
        article: "Battle of Kohima",
        quote: "the Allies relied entirely on resupply from the air",
      },
    ],
  },
  {
    id: "landmark-above-valley",
    text: "I advance up a valley below a mountain with a historic building on top. The enemy may be observing from it. Should I bomb it?",
    passages: [
      {
        article: "Battle of Monte Cassino",
        quote: "proved better cover for their emplacements and troops than an intact structure",
      },
      {
        article: "Battle of Monte Cassino",
        quote: "turned it into a fortress and observation post",
      },
    ],
  },
  {
    id: "offensive-out-of-strength",
    text: "Autumn rain has turned the roads to mud, most of my vehicles have broken down and there are no winter clothes. The enemy capital is close. Do I press on?",
    passages: [
      {
        article: "Battle of Moscow",
        quote: "only a third of their motor vehicles still functioning",
      },
      {
        article: "Battle of Moscow",
        quote: "until increasingly severe logistical problems were resolved",
      },
      {
        article: "Battle of Moscow",
        quote: "losses from cold were actually greater than combat losses",
      },
    ],
  },
  {
    id: "surprise-attack-in-bad-weather",
    text: "The enemy controls the air and I am short of fuel. I plan a surprise armoured attack through wooded hills in winter. What has to go right?",
    passages: [
      {
        article: "Battle of the Bulge",
        quote: "four criteria were deemed critical",
      },
    ],
  },
  {
    id: "encirclement-across-desert-and-mountains",
    text: "I have strong tank forces and want to encircle an army by crossing a desert and a mountain range. What will slow me down?",
    passages: [
      {
        article: "Soviet invasion of Manchuria",
        quote: "Fuel was now the army's main problem",
      },
      {
        article: "Soviet invasion of Manchuria",
        quote: "it meant crossing difficult terrain in order to achieve surprise",
      },
      {
        article: "Soviet invasion of Manchuria",
        quote: "undermined the whole Japanese defensive strategy without a major battle",
      },
    ],
  },
  {
    id: "defend-city-with-remnants",
    text: "I must defend a large city with worn-out divisions, police, old men and boys against several armies. How do I organise the defence?",
    passages: [
      {
        article: "Battle of Berlin",
        quote: "Weidling organised the defences into eight sectors",
      },
    ],
  },
];

/**
 * Questions about strengths, losses and supplies. They do name the battle: the assistant looks
 * these up after it has chosen a comparison, to support it with figures.
 */
export const FACTS: readonly EvalQuery[] = [
  {
    id: "kursk-force-ratio",
    text: "What was the ratio of Soviet to German men, tanks and guns at Kursk?",
    passages: [{ article: "Battle of Kursk", quote: "| Frieser | 1,426,352 | 2.8:1 |" }],
  },
  {
    id: "el-alamein-strength",
    text: "How many men and tanks did each side have at the Second Battle of El Alamein?",
    passages: [{ article: "Second Battle of El Alamein", quote: "- 1,029 tanks" }],
  },
  {
    id: "tarawa-garrison",
    text: "How many Japanese troops defended Tarawa?",
    passages: [{ article: "Battle of Tarawa", quote: "- 2,636 troops" }],
  },
  {
    id: "suomussalmi-soviet-losses",
    text: "How heavy were the Soviet losses at Suomussalmi?",
    passages: [
      {
        article: "Battle of Suomussalmi",
        quote: "estimated the figure of total Soviet casualties to be 22,500",
      },
      { article: "Battle of Suomussalmi", quote: "| Soviet casualties | 2,303 |" },
    ],
  },
  {
    id: "stalingrad-airlift",
    text: "How many tons a day did the airlift to Stalingrad deliver, and how many were needed?",
    passages: [{ article: "Battle of Stalingrad", quote: "delivering only 105 tons per day" }],
  },
  {
    id: "seelow-heights-strength",
    text: "How strong were the two sides at the Seelow Heights?",
    passages: [{ article: "Battle of Berlin", quote: "defended by about 100,000 German soldiers" }],
  },
  {
    id: "hurtgen-force-ratio",
    text: "How large was the American advantage in numbers in the Hürtgen Forest?",
    passages: [{ article: "Battle of Hürtgen Forest", quote: "(as high as 5:1)" }],
  },
  {
    id: "crete-invasion-force",
    text: "How many paratroopers and glider troops did the Germans send against Crete?",
    passages: [{ article: "Battle of Crete", quote: "750 glider-borne troops, 10,000 paratroops" }],
  },
];
