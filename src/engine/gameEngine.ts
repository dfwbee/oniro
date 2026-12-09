import {
  CategoryId,
  GameMode,
  GameSettings,
  Player,
  PlayerCardSecret,
  RoundResult,
  SeriesRivalryCallout,
  SeriesRivalrySummary,
  SeriesVoteSnapshot,
  SpecialRoleId,
  TriviaQuestion,
  VoteTally,
  WordEntry,
} from '../types/game';
import { getCategoryName, isWordGuessMatch } from '../data/wordBank';

const GENERIC_HINT_TOKENS = new Set([
  'rice', 'soup', 'bank', 'house', 'party', 'water', 'yam', 'bread', 'beans',
  'oil', 'nigerian', 'lagos', 'abuja', 'school', 'movie', 'street', 'nigeria',
  'fish', 'meat', 'chicken', 'pepper', 'biscuit', 'drink', 'king', 'queen',
  'prince', 'boy', 'girl', 'man', 'woman', 'star', 'show', 'day', 'night',
  'game', 'card', 'club', 'state', 'road', 'bridge', 'island', 'time', 'life',
  'food', 'music', 'story', 'town', 'brother', 'sister', 'family', 'wedding',
  'market', 'dance', 'challenge', 'festival', 'carnival', 'university', 'hall',
  'stadium', 'airport', 'resort', 'beach', 'rock', 'porridge', 'roll', 'race',
  'fans', 'film', 'drama', 'comedy', 'sunday', 'african', 'super', 'class',
  'first', 'second', 'year', 'born', 'from', 'with', 'that', 'this', 'your',
  'free', 'soft', 'dark', 'black', 'white', 'green', 'blue',
]);

function getSafeRelatedWord(word?: string, relatedWord?: string): string | null {
  const rel = relatedWord?.trim();
  if (!rel) return null;
  const w = (word || '').trim().toLowerCase();
  const r = rel.toLowerCase();
  if (!w) return rel;
  if (w.includes(r) || r.includes(w)) return null;

  const wTokens = w.split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC_HINT_TOKENS.has(t));
  const rTokens = new Set(r.split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC_HINT_TOKENS.has(t)));
  if (wTokens.some((t) => rTokens.has(t))) return null;

  return rel;
}

// Easier Oniro hints: gives a clear sub-topic plus a closely related example
// (without defining or leaking the secret word) so the Oniro can engage and
// slip-ups are easier to spot.
export function getMediumHint(entry: {
  category: string;
  word?: string;
  hint?: string;
  relatedWord?: string;
}): string {
  const cat = entry.category || '';
  const wordLower = (entry.word || '').toLowerCase();
  const text = `${wordLower} ${(entry.hint || '').toLowerCase()}`;

  const matchIn = (haystack: string, terms: string[]) =>
    terms.some((t) => {
      const clean = t.trim().toLowerCase();
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (clean.length <= 4) {
        return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(haystack);
      }
      return new RegExp(`(?:^|[^a-z0-9])${escaped}`).test(haystack);
    });

  const has = (...terms: string[]) => matchIn(text, terms);
  const wordHas = (...terms: string[]) => matchIn(wordLower, terms);

  let subTopic = '';
  switch (cat) {
    case 'naija_food':
      if (wordHas('amala', 'eba', 'fufu', 'pounded yam', 'semovita', 'tuwo', 'lafun')) {
        subTopic = 'Nigerian swallow';
      } else if (has('jollof', 'ofada', 'fried rice', 'coconut rice', 'banga rice', 'native jollof')) {
        subTopic = 'Nigerian rice dish';
      } else if (
        wordHas('ewedu', 'gbegiri', 'efo', 'ayamase', 'soup', 'stew', 'ofe', 'miyam', 'miyan', 'okro', 'egusi', 'ogbono', 'afang', 'edikang') ||
        has('soup', 'ewedu', 'gbegiri', 'efo', 'ayamase', 'stew', 'ofe', 'miyam', 'miyan', 'okro', 'egusi', 'ogbono', 'afang', 'edikang', 'pepper soup')
      ) {
        subTopic = 'Traditional Nigerian soup or stew';
      } else if (has('swallow', 'amala', 'eba', 'fufu', 'pounded yam', 'semovita', 'tuwo', 'lafun')) {
        subTopic = 'Nigerian swallow';
      } else if (has('suya', 'kilishi', 'asun', 'nkwobi', 'isi ewu', 'gizdodo', 'dambu', 'goat', 'beef')) {
        subTopic = 'Spiced Nigerian meat dish';
      } else if (has('zobo', 'chapman', 'tiger nut', 'fura', 'palm wine', 'drink', 'milk', 'mocktail')) {
        subTopic = 'Popular Nigerian drink';
      } else if (has('akara', 'boli', 'puff', 'chin chin', 'buns', 'meat pie', 'fish roll', 'egg roll', 'bread', 'chips', 'kuli', 'ojojo', 'dundun', 'yamarita', 'dodo', 'pap')) {
        subTopic = 'Nigerian snack or street bite';
      } else if (has('beans', 'ewa', 'moi moi', 'okpa', 'ekuru', 'yam', 'porridge', 'abacha', 'ukwa', 'ugba')) {
        subTopic = 'Nigerian beans, yam, or local dish';
      } else {
        subTopic = 'Nigerian main dish';
      }
      break;

    case 'music':
      if (has('fuji', 'juju', 'highlife', 'sunny ade', 'ebenezer obey', 'kwam 1', 'pasuma', 'osupa', 'fela', 'lagbaja', 'seun kuti', 'femi kuti', 'dede', 'asa', '2baba', 'p-square', 'dbanj', 'wande', 'timaya', 'duncan', 'flavour')) {
        subTopic = 'Nigerian music legend or pioneer';
      } else if (has('rap', 'rapper', 'hip-hop', 'olamide', 'phyno', 'm.i abaga', 'ice prince', 'vector', 'reminisce', 'ladipoe', 'blaqbonez', 'odumodu', 'bars', 'lyricist')) {
        subTopic = 'Nigerian hip-hop artist';
      } else if (has('street-hop', 'street-pop', 'shallipopi', 'portable', 'naira marley', 'zlatan', 'zinoleesky', 'bella shmurda', 'seyi vibez')) {
        subTopic = 'Nigerian street-hop star';
      } else {
        subTopic = 'Afrobeats or Afro-pop star';
      }
      break;

    case 'slangs_pidgin':
      if (has('odogwu', 'idan', 'composure', 'steeze', 'aura', 'boss', 'chairman', 'drip', 'grace', 'doings', 'level')) {
        subTopic = 'Naija slang for status or vibe';
      } else if (has('wahala', 'sapa', 'shege', 'vawulence', 'gbas', 'cast', 'stress', 'broke', 'trouble', 'chaos', 'problem', 'suffer')) {
        subTopic = 'Naija slang for drama or struggle';
      } else {
        subTopic = 'Popular Naija expression or catchphrase';
      }
      break;

    case 'family_wahala':
      if (has('parent', 'aunt', 'uncle', 'daughter', 'born', 'mummy', 'daddy', 'neighbour', 'relative', 'elder', 'sibling', 'cousin')) {
        subTopic = 'Nigerian family member or dynamic';
      } else if (has('wedding', 'meeting', 'christmas', 'devotion', 'aso ebi', 'sunday', 'naming', 'party', 'feast', 'prayer', 'ceremony')) {
        subTopic = 'Nigerian family gathering or ritual';
      } else {
        subTopic = 'Relatable Nigerian home wahala';
      }
      break;

    case 'influencers':
      if (has('skit', 'comic', 'comedy', 'sabinus', 'shaggi', 'brain jotter', 'taaooma', 'macaroni', 'lasisi', 'sydney', 'nasboi', 'shank', 'kiekie', 'funny')) {
        subTopic = 'Nigerian comedy skitmaker';
      } else {
        subTopic = 'Popular Nigerian online creator';
      }
      break;

    case 'celebrities':
      if (has('film', 'nollywood', 'actress', 'actor', 'cinema', 'screen', 'movie', 'funke', 'odunlade', 'genevieve', 'omotola', 'mofe-damijo', 'mercy johnson', 'toyin')) {
        subTopic = 'Famous Nigerian screen star';
      } else if (has('music', 'producer', 'comedian', 'stand-up', 'rapper', 'host', 'jazz', 'basketmouth', 'bovi', 'falz', 'ebuka', 'blogger')) {
        subTopic = 'Nigerian entertainment icon';
      } else {
        subTopic = 'Well-known Nigerian public figure';
      }
      break;

    case 'brands':
      if (has('telecom', 'network', 'mtn', 'airtel', 'glo', '9mobile', 'data plan')) {
        subTopic = 'Nigerian telecom network';
      } else if (has('fintech', 'wallet', 'pos', 'checkout', 'payment', 'opay', 'palmpay', 'kuda', 'moniepoint', 'paystack', 'flutterwave', 'app-only bank')) {
        subTopic = 'Nigerian fintech or payment brand';
      } else if (has('bank', 'gtbank', 'zenith', 'access', 'first bank', 'uba', 'fidelity', 'wema', 'stanbic')) {
        subTopic = 'Nigerian commercial bank';
      } else if (has('noodles', 'milk', 'chicken', 'eatery', 'fast-food', 'sausage', 'drink', 'malt', 'biscuit', 'snack', 'food', 'mr biggs')) {
        subTopic = 'Nigerian food, drink, or eatery brand';
      } else {
        subTopic = 'Major Nigerian consumer brand';
      }
      break;

    case 'politics':
      if (has('president', 'tinubu', 'obi', 'atiku', 'jonathan', 'obasanjo', 'osinbajo', 'kwankwaso', 'shettima', 'sowore')) {
        subTopic = 'Nigerian national political leader';
      } else if (has('inec', 'efcc', 'cbn', 'aso rock', 'assembly', 'june 12', 'october 1', 'pvc', 'subsidy', 'minimum wage', 'bridge', 'redesign', 'national cake', 'election', 'umpire')) {
        subTopic = 'Nigerian civic institution or national topic';
      } else {
        subTopic = 'Nigerian governor or public leader';
      }
      break;

    case 'festivals':
      if (has('carnival', 'carniriv', 'felabration', 'detty december', 'flytime', 'countdown', 'rhythm', 'experience', 'homecoming', 'nativeland', 'afrima', 'gidi', 'palmwine', 'concert')) {
        subTopic = 'Nigerian carnival or music celebration';
      } else {
        subTopic = 'Traditional or cultural celebration';
      }
      break;

    case 'cities_places':
      if (has('lekki', 'yaba', 'ojuelegba', 'computer village', 'balogun', 'victoria island', 'ikoyi', 'banana island', 'ikeja', 'surulere', 'oshodi', 'ajah', 'ikorodu', 'badagry', 'epe', 'festac', 'alaba', 'mile 12', 'idumota', 'tarkwa', 'elegushi', 'iganmu', 'terra kulture', 'nike art', 'ladipo', 'murtala')) {
        subTopic = 'Well-known Lagos spot or area';
      } else if (has('rock', 'resort', 'springs', 'reserve', 'castle', 'bridge', 'expressway', 'grove', 'falls', 'lake')) {
        subTopic = 'Famous Nigerian landmark or attraction';
      } else {
        subTopic = 'Major Nigerian city or district';
      }
      break;

    case 'nollywood':
      if (has('edochie', 'ozokwor', 'nouah', 'ibu', 'akindele', 'actor', 'actress', 'star')) {
        subTopic = 'Iconic Nollywood actor';
      } else if (has('series', 'tv', 'tinsel', 'fuji house', 'checkmate', 'super story', 'papa ajasco', 'johnsons', 'flatmates', 'skinny girl', 'ndani', 'blood sisters', 'shanty town', 'far from home', 'flawsome', 'smart money', 'jenifa')) {
        subTopic = 'Popular Nigerian TV or web series';
      } else {
        subTopic = 'Classic or hit Nollywood film';
      }
      break;

    case 'yoruba_nollywood':
      if (has('saworoide', 'agogo eewo', 'ti oluwa', 'koto orun', 'eran iya', 'oleku', 'maami', 'arugba', 'ayinla', 'owo blow', 'efunsetan')) {
        subTopic = 'Classic Yoruba drama or satire film';
      } else if (has('king of thieves', 'elesin oba', 'ajakaju', 'lisabi', 'jagun')) {
        subTopic = 'Yoruba epic or historical film';
      } else if (has('omo ghetto', 'alakada', 'ada omo', 'buka street', 'tribe called judah')) {
        subTopic = 'Hit modern Yoruba comedy-drama';
      } else {
        subTopic = 'Yoruba cinema actor or filmmaker';
      }
      break;

    case 'pop_culture':
      if (has('bbnaija', 'tacha', 'mercy eke', 'laycon', 'whitemoney', 'phyna', 'ilebaye', 'erica', 'ceec', 'alex', 'pere', 'kellyrae', 'idol', 'gulder', 'millionaire', 'edoho', 'reality')) {
        subTopic = 'Nigerian reality TV or show moment';
      } else if (has('gwo gwo', 'ojapiano', 'calm down', 'omo x', 'there is god', 'my oga', 'off the mic', 'achalugo', 'gentleman mike', 'unavailable', 'tyla', 'kese', 'zanku', 'shaku', 'skelewu', 'kukere', 'alanta', 'yahoozee', 'dance', 'challenge')) {
        subTopic = 'Viral Naija trend, meme, or dance';
      } else {
        subTopic = 'Nigerian social media or pop moment';
      }
      break;

    case 'campus_life':
      if (has('unilag', 'oau', 'ibadan', 'unn', 'abu zaria', 'covenant', 'lasu', 'uniben', 'uniport', 'unizik', 'futa', 'futo', 'buk', 'unilorin', 'babcock', 'yabatech', 'hall', 'university', 'campus')) {
        subTopic = 'Nigerian university or campus hall';
      } else if (has('asuu', 'jamb', 'carry over', 'first class', 'spill over', 'post-utme', 'cut-off', 'handout', 'test', 'attendance', 'tdb', 'jacking', 'cram', 'expo', 'giraffing', 'lecture', 'project', 'matriculation', 'convocation', 'course rep', 'exam')) {
        subTopic = 'Nigerian university academic hurdle';
      } else {
        subTopic = 'Nigerian student or service-year life';
      }
      break;

    case 'sports':
      if (has('super eagles', 'super falcons', 'd-tigress', 'enyimba', 'remo', 'shooting', 'rangers', 'pillars', 'afcon', 'stadium', 'usa 94', 'atlanta 96', 'jersey')) {
        subTopic = 'Nigerian team, tournament, or arena';
      } else if (has('viewing', 'monkey post', 'five-aside', 'arsenal', 'man utd', 'bet9ja', 'sportybet', 'fantasy')) {
        subTopic = 'Nigerian football fan culture';
      } else {
        subTopic = 'Nigerian sports star or legend';
      }
      break;

    case 'tradition_culture':
      if (has('aso ebi', 'agbada', 'gele', 'isiagu', 'adire', 'ankara', 'coral', 'iro', 'aso oke', 'sokoto', 'fila', 'babanriga', 'wrapper', 'etibo', 'kaftan', 'senator', 'henna', 'fabric', 'attire', 'wear')) {
        subTopic = 'Traditional Nigerian attire or fabric';
      } else if (has('drum', 'ogene', 'shekere', 'kakaki', 'chieftaincy', 'ooni', 'oba', 'sultan', 'obi of onitsha', 'masquerade', 'royal')) {
        subTopic = 'Nigerian royal title, drum, or symbol';
      } else {
        subTopic = 'Nigerian cultural custom or ceremony';
      }
      break;

    case 'childhood_stories':
      if (has('suwe', 'ten-ten', 'boju', 'police and thief', 'tinko', 'garden', 'fire on the mountain', 'okoto', 'whot', 'ludo', 'snake and ladder', 'ayo olopon', 'table soccer', 'paper boat', 'paper airplane', 'elastic', 'biro fight', 'sand house', 'catapult', 'tyre', 'bicycle')) {
        subTopic = 'Classic Nigerian childhood game';
      } else if (has('ijapa', 'moonlight', 'primer', 'grammar', 'alawiye', 'chike', 'eze goes', 'sugar girl', 'silver spoon', 'drummer boy', 'mallam ilia', 'sugar ant', 'tortoise', 'anansi', 'koi koi', 'bush baby', 'mami wata', 'abula', 'storyland')) {
        subTopic = 'Nigerian childhood story, book, or myth';
      } else if (has('biscuit', 'goody', 'baba dudu', 'trebor', 'choki', 'ping pong', 'fanyogo', 'fanice', 'ice water', 'lolly', 'bobo', 'capri-sonne', 'golden morn', 'milo', 'bournvita', 'garri', 'candy', 'snack', 'drink')) {
        subTopic = 'Nostalgic childhood treat or drink';
      } else if (has('tom and jerry', 'pink panther', 'voltron', 'power rangers', 'supa strikas', 'ben 10', 'avatar', 'hannah montana', 'so raven', 'samurai jack', 'teletubbies', 'barney', 'biker mice')) {
        subTopic = 'Nostalgic childhood cartoon or TV show';
      } else {
        subTopic = 'Nigerian school or childhood memory';
      }
      break;

    case 'everyday_naija':
      if (has('danfo', 'keke', 'okada', 'brt', 'conductor', 'agbero', 'lastma', 'traffic', 'hawker')) {
        subTopic = 'Nigerian street transit or road hustle';
      } else if (has('nepa', 'pure water', 'generator', 'better pass', 'fuel', 'meter', 'borehole', 'harmattan', 'mosquito', 'lamp', 'power bank', 'diesel', 'inverter', 'solar', 'waterlogged', 'sachet water', 'dispenser')) {
        subTopic = 'Nigerian daily utility or weather life';
      } else if (has('sunday rice', 'small chops', 'mama put', 'vigil', 'morning cry', 'mineral', 'takeaway', 'wedding', 'bole', 'jollof', 'environmental')) {
        subTopic = 'Everyday Nigerian street or home culture';
      } else {
        subTopic = 'Everyday Nigerian street hustle';
      }
      break;

    default:
      subTopic = entry.hint?.trim() || 'Something popular in Nigeria';
      break;
  }

  const safeRelated = getSafeRelatedWord(entry.word, entry.relatedWord);
  if (safeRelated && !subTopic.toLowerCase().includes(safeRelated.toLowerCase())) {
    return `${subTopic} · Like ${safeRelated}`;
  }
  return subTopic;
}

export const getBroadHint = getMediumHint;

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function resolveImposterCount(
  playerCount: number,
  settings: GameSettings
): number {
  let requested = 1;
  switch (settings.imposterPreset) {
    case '1':
      requested = 1;
      break;
    case '2':
      requested = 2;
      break;
    case '3':
      requested = 3;
      break;
    case 'half':
      requested = Math.max(1, Math.floor(playerCount / 2));
      break;
    case 'custom':
      requested = settings.customImposterCount || 1;
      break;
  }

  if (settings.gameMode === 'double_wahala') {
    const minOniros = playerCount >= 4 ? 2 : 1;
    const maxOniros = Math.max(1, playerCount - 1);
    return Math.min(Math.max(requested, minOniros), maxOniros);
  }

  const maxSafe = playerCount >= 4 ? playerCount - 2 : Math.max(1, playerCount - 1);
  return Math.min(Math.max(1, requested), maxSafe);
}

export function getVotePickLimit(
  playerCount: number,
  settings: GameSettings
): number {
  if (settings.gameMode === 'na_who_sabi') return 1;
  const imposterCount = resolveImposterCount(playerCount, settings);
  return imposterCount >= 2 && playerCount >= 3 ? 2 : 1;
}

/**
 * Picks an unused word from the active category pool so words do not repeat.
 * Supports Family Wahala mode and host custom words/categories.
 */
export function pickWordForRound(
  wordBank: WordEntry[],
  settings: GameSettings,
  usedWordIds: string[] = []
): { word: WordEntry; nextUsedWordIds: string[] } {
  // Merge host custom words with base word bank without duplicates
  const mergedMap = new Map<string, WordEntry>();
  for (const w of wordBank) {
    mergedMap.set(w.id, w);
  }
  if (Array.isArray(settings.customWords)) {
    for (const cw of settings.customWords) {
      mergedMap.set(cw.id, cw);
    }
  }
  const activeWords = Array.from(mergedMap.values()).filter((w) => w.isActive);

  let targetCategories: CategoryId[] = settings.selectedCategories;
  if (settings.gameMode === 'family_wahala') {
    targetCategories = ['family_wahala'];
  } else if (settings.randomCategoryEachRound || targetCategories.length === 0) {
    const availableCats = Array.from(new Set(activeWords.map((w) => w.category)));
    const freshCats = availableCats.filter((cat) =>
      activeWords.some((w) => w.category === cat && !usedWordIds.includes(w.id))
    );
    const catPool = freshCats.length > 0 ? freshCats : availableCats;
    const randomCat =
      catPool[Math.floor(Math.random() * catPool.length)] || 'naija_food';
    targetCategories = [randomCat];
  }

  let pool = activeWords.filter((w) => targetCategories.includes(w.category));
  if (pool.length === 0) pool = activeWords;

  const freshPool = pool.filter((w) => !usedWordIds.includes(w.id));

  if (freshPool.length > 0) {
    const picked = freshPool[Math.floor(Math.random() * freshPool.length)];
    return {
      word: picked,
      nextUsedWordIds: [...usedWordIds, picked.id],
    };
  }

  // All words in this pool were already played — clear only this pool's IDs and pick fresh
  const poolIdSet = new Set(pool.map((w) => w.id));
  const remainingUsed = usedWordIds.filter((id) => !poolIdSet.has(id));
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    word: picked,
    nextUsedWordIds: [...remainingUsed, picked.id],
  };
}

export function pickTriviaQuestion(
  triviaBank: TriviaQuestion[],
  usedQuestionIds: string[] = []
): { question: TriviaQuestion; nextUsedIds: string[] } {
  const fresh = triviaBank.filter((q) => !usedQuestionIds.includes(q.id));
  const pool = fresh.length > 0 ? fresh : triviaBank;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const nextUsedIds =
    fresh.length > 0 ? [...usedQuestionIds, picked.id] : [picked.id];
  return { question: picked, nextUsedIds };
}

export function assignRoundCards(
  players: Player[],
  settings: GameSettings,
  wordEntry: WordEntry
): {
  assignments: Record<string, PlayerCardSecret>;
  oniroIds: string[];
  oddWordIds: string[];
  isAllOniroTwist: boolean;
  specialRolesMap: Record<string, SpecialRoleId>;
} {
  const activePlayers = players.filter((p) => !p.isSpectator);
  const playerIds = activePlayers.map((p) => p.id);
  const shuffledForRoles = shuffleArray(playerIds);

  // Surprise random twist (~15% chance in Classic, Double Wahala, or Family Wahala): EVERYBODY becomes the Oniro secretly!
  const shouldTriggerAllOniro =
    activePlayers.length >= 3 &&
    settings.allowAllOniroTwist !== false &&
    (settings.gameMode === 'classic' ||
      settings.gameMode === 'double_wahala' ||
      settings.gameMode === 'family_wahala') &&
    Math.random() < 0.15;

  const assignments: Record<string, PlayerCardSecret> = {};
  const oniroIds: string[] = [];
  const oddWordIds: string[] = [];
  const specialRolesMap: Record<string, SpecialRoleId> = {};

  if (shouldTriggerAllOniro) {
    for (const p of activePlayers) {
      oniroIds.push(p.id);
      assignments[p.id] = {
        playerId: p.id,
        role: 'oniro',
        word: null,
        hint: settings.imposterGetsHint ? getMediumHint(wordEntry) : null,
      };
    }
    return {
      assignments,
      oniroIds,
      oddWordIds,
      isAllOniroTwist: true,
      specialRolesMap,
    };
  }

  const imposterCount = resolveImposterCount(activePlayers.length, settings);
  const chosenIds = shuffledForRoles.slice(0, imposterCount);
  const normalPlayers = activePlayers.filter((p) => !chosenIds.includes(p.id));

  // Optional Special Roles for Normal Players
  if (
    settings.enableSpecialRoles &&
    settings.gameMode !== 'who_be_that' &&
    normalPlayers.length >= 2
  ) {
    const shuffledNormals = shuffleArray(normalPlayers);
    const availableRoles: SpecialRoleId[] = ['chairman', 'amebo', 'whistleblower'];
    shuffledNormals.slice(0, Math.min(3, shuffledNormals.length)).forEach((p, idx) => {
      specialRolesMap[p.id] = availableRoles[idx];
    });
  }

  if (settings.gameMode === 'who_be_that') {
    for (const p of activePlayers) {
      const isOdd = chosenIds.includes(p.id);
      if (isOdd) {
        oddWordIds.push(p.id);
        assignments[p.id] = {
          playerId: p.id,
          role: 'odd_word',
          word: wordEntry.relatedWord,
          hint: null,
        };
      } else {
        assignments[p.id] = {
          playerId: p.id,
          role: 'normal',
          word: wordEntry.word,
          hint: null,
        };
      }
    }
  } else {
    const allyNames = activePlayers
      .filter((p) => chosenIds.includes(p.id))
      .map((p) => p.displayName);

    for (const p of activePlayers) {
      const isOniro = chosenIds.includes(p.id);
      if (isOniro) {
        oniroIds.push(p.id);
        const otherAllies =
          settings.gameMode === 'double_wahala' && settings.knowEachOtherInDoubleWahala
            ? allyNames.filter((n) => n !== p.displayName)
            : undefined;
        assignments[p.id] = {
          playerId: p.id,
          role: 'oniro',
          word: null,
          hint: settings.imposterGetsHint ? getMediumHint(wordEntry) : null,
          allies: otherAllies,
        };
      } else {
        const sr = specialRolesMap[p.id] || null;
        let specialRoleTitle: string | null = null;
        let specialRoleNote: string | null = null;
        if (sr === 'chairman') {
          specialRoleTitle = 'Chairman (2x Vote)';
          specialRoleNote = 'Your vote counts double during accusations.';
        } else if (sr === 'amebo') {
          const otherTrusted = normalPlayers.find((np) => np.id !== p.id);
          specialRoleTitle = 'Amebo (Inside Scoop)';
          specialRoleNote = otherTrusted
            ? `Confirmed Squad Member: ${otherTrusted.displayName} is NOT Oniro.`
            : `Category: ${getCategoryName(wordEntry.category, settings.customCategories)}`;
        } else if (sr === 'whistleblower') {
          specialRoleTitle = 'Whistleblower (+2 Bonus)';
          specialRoleNote = 'Vote right for an Oniro to earn +2 extra points.';
        }
        assignments[p.id] = {
          playerId: p.id,
          role: 'normal',
          word: wordEntry.word,
          hint: null,
          specialRole: sr,
          specialRoleTitle,
          specialRoleNote,
        };
      }
    }
  }

  return {
    assignments,
    oniroIds,
    oddWordIds,
    isAllOniroTwist: false,
    specialRolesMap,
  };
}

export interface TallyOutcome {
  tallies: VoteTally[];
  topPlayerIds: string[];
  isTie: boolean;
  totalVotesCast: number;
  majorityReached: boolean;
}

export function normalizeVoteTargets(
  raw: string | string[] | undefined
): string[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return Array.from(new Set(arr.filter((id) => typeof id === 'string' && id.length > 0)));
}

export function computeVoteTallies(
  players: Player[],
  votes: Record<string, string | string[]>,
  eligibleTargets?: string[],
  specialRolesMap: Record<string, SpecialRoleId> = {}
): TallyOutcome {
  const activePlayers = players.filter((p) => !p.isSpectator);
  const voterMap: Record<string, { voters: string[]; weight: number }> = {};
  for (const p of activePlayers) {
    if (!eligibleTargets || eligibleTargets.includes(p.id)) {
      voterMap[p.id] = { voters: [], weight: 0 };
    }
  }

  let totalVoterWeight = 0;
  for (const [voterId, rawTargets] of Object.entries(votes)) {
    const targets = normalizeVoteTargets(rawTargets).filter((tid) => Boolean(voterMap[tid]));
    if (targets.length === 0) continue;
    const voterName = activePlayers.find((p) => p.id === voterId)?.displayName || 'Player';
    const isChairman = specialRolesMap[voterId] === 'chairman';
    const weight = isChairman ? 2 : 1;
    totalVoterWeight += weight;

    for (const targetId of targets) {
      voterMap[targetId].voters.push(isChairman ? `${voterName} (2x)` : voterName);
      voterMap[targetId].weight += weight;
    }
  }

  const tallies: VoteTally[] = activePlayers
    .filter((p) => !eligibleTargets || eligibleTargets.includes(p.id))
    .map((p) => ({
      playerId: p.id,
      displayName: p.displayName,
      avatarId: p.avatarId,
      votesReceived: voterMap[p.id]?.weight || 0,
      voters: voterMap[p.id]?.voters || [],
    }))
    .sort((a, b) => b.votesReceived - a.votesReceived);

  const maxVotes = tallies.length > 0 ? tallies[0].votesReceived : 0;
  const topPlayerIds =
    maxVotes > 0
      ? tallies.filter((t) => t.votesReceived === maxVotes).map((t) => t.playerId)
      : [];

  const majorityReached =
    topPlayerIds.length === 1 &&
    totalVoterWeight > 0 &&
    maxVotes > totalVoterWeight / 2;

  return {
    tallies,
    topPlayerIds,
    isTie: topPlayerIds.length > 1,
    totalVotesCast: Object.keys(votes).length,
    majorityReached,
  };
}

export function computeSeriesRivalries(
  voteHistory: SeriesVoteSnapshot[],
  players: Player[],
  anonymousVoting = false
): SeriesRivalrySummary | undefined {
  if (!voteHistory || voteHistory.length === 0) return undefined;

  const activePlayers = players.filter((p) => !p.isSpectator);
  const nameOf = (id: string) =>
    activePlayers.find((p) => p.id === id)?.displayName || 'Player';

  const targetCounts: Record<string, number> = {};
  const pairCounts: Record<string, number> = {};
  const orderedRounds = [...voteHistory].sort((a, b) => a.roundNumber - b.roundNumber);

  for (const snap of orderedRounds) {
    for (const [voterId, rawTargets] of Object.entries(snap.votes || {})) {
      const targets = normalizeVoteTargets(rawTargets);
      for (const targetId of targets) {
        targetCounts[targetId] = (targetCounts[targetId] || 0) + 1;
        const pairKey = `${voterId}->${targetId}`;
        pairCounts[pairKey] = (pairCounts[pairKey] || 0) + 1;
      }
    }
  }

  let mostTargeted: SeriesRivalrySummary['mostTargeted'];
  for (const [playerId, accusations] of Object.entries(targetCounts)) {
    if (!mostTargeted || accusations > mostTargeted.accusations) {
      mostTargeted = {
        playerId,
        displayName: nameOf(playerId),
        accusations,
      };
    }
  }

  const callouts: SeriesRivalryCallout[] = [];
  if (mostTargeted && mostTargeted.accusations >= 2) {
    callouts.push({
      id: `heat-${mostTargeted.playerId}`,
      label: 'Public Enemy #1',
      detail: `${mostTargeted.displayName} took the most heat (${mostTargeted.accusations} accusations this series).`,
      count: mostTargeted.accusations,
    });
  }

  let topRivalry: SeriesRivalrySummary['topRivalry'];
  let mutualBeef: SeriesRivalrySummary['mutualBeef'];

  if (!anonymousVoting) {
    for (const [pairKey, times] of Object.entries(pairCounts)) {
      if (times < 2) continue;
      const [voterId, targetId] = pairKey.split('->');
      let maxStreak = 0;
      let currentStreak = 0;
      for (const snap of orderedRounds) {
        const targets = normalizeVoteTargets(snap.votes?.[voterId]);
        if (targets.includes(targetId)) {
          currentStreak += 1;
          if (currentStreak > maxStreak) maxStreak = currentStreak;
        } else {
          currentStreak = 0;
        }
      }
      if (
        !topRivalry ||
        maxStreak > topRivalry.consecutiveRounds ||
        (maxStreak === topRivalry.consecutiveRounds && times > topRivalry.times)
      ) {
        topRivalry = {
          voterId,
          voterName: nameOf(voterId),
          targetId,
          targetName: nameOf(targetId),
          times,
          consecutiveRounds: maxStreak,
        };
      }
    }

    if (topRivalry) {
      const detail =
        topRivalry.consecutiveRounds >= 2
          ? `${topRivalry.voterName} voted ${topRivalry.targetName} ${topRivalry.consecutiveRounds} rounds in a row.`
          : `${topRivalry.voterName} accused ${topRivalry.targetName} ${topRivalry.times} times this series.`;
      callouts.push({
        id: `rivalry-${topRivalry.voterId}-${topRivalry.targetId}`,
        label: 'Biggest Vendetta',
        detail,
        count: Math.max(topRivalry.consecutiveRounds, topRivalry.times),
      });
    }

    for (let i = 0; i < activePlayers.length; i++) {
      for (let j = i + 1; j < activePlayers.length; j++) {
        const a = activePlayers[i];
        const b = activePlayers[j];
        const aToB = pairCounts[`${a.id}->${b.id}`] || 0;
        const bToA = pairCounts[`${b.id}->${a.id}`] || 0;
        if (aToB >= 1 && bToA >= 1 && aToB + bToA >= 2) {
          const totalVotesBetween = aToB + bToA;
          if (!mutualBeef || totalVotesBetween > mutualBeef.totalVotesBetween) {
            mutualBeef = {
              playerAName: a.displayName,
              playerBName: b.displayName,
              totalVotesBetween,
            };
          }
        }
      }
    }

    if (mutualBeef) {
      callouts.push({
        id: `beef-${mutualBeef.playerAName}-${mutualBeef.playerBName}`,
        label: 'Mutual Suspicion',
        detail: `${mutualBeef.playerAName} & ${mutualBeef.playerBName} keep pointing fingers at each other (${mutualBeef.totalVotesBetween} votes exchanged).`,
        count: mutualBeef.totalVotesBetween,
      });
    }
  }

  return {
    roundsTracked: orderedRounds.length,
    mostTargeted,
    topRivalry,
    mutualBeef,
    callouts,
  };
}

export function evaluateRoundResult(params: {
  roundNumber: number;
  gameMode: GameMode;
  players: Player[];
  wordEntry: WordEntry;
  oniroIds: string[];
  oddWordIds: string[];
  votes: Record<string, string | string[]>;
  caughtPlayerId: string | null;
  caughtPlayerIds?: string[];
  finalGuessSubmitted: string | null;
  endedEarlyToVote: boolean;
  settings?: GameSettings;
  specialRolesMap?: Record<string, SpecialRoleId>;
  voteHistory?: SeriesVoteSnapshot[];
}): RoundResult {
  const {
    roundNumber,
    gameMode,
    players,
    wordEntry,
    oniroIds,
    oddWordIds,
    votes,
    caughtPlayerId,
    caughtPlayerIds,
    finalGuessSubmitted,
    endedEarlyToVote,
    settings,
    specialRolesMap = {},
    voteHistory,
  } = params;

  const rivalries = voteHistory
    ? computeSeriesRivalries(voteHistory, players, Boolean(settings?.anonymousVoting))
    : undefined;

  const resolvedCaughtIds =
    caughtPlayerIds && caughtPlayerIds.length > 0
      ? Array.from(new Set(caughtPlayerIds))
      : caughtPlayerId
      ? [caughtPlayerId]
      : [];
  const primaryCaughtId = caughtPlayerId ?? resolvedCaughtIds[0] ?? null;

  const activePlayers = players.filter((p) => !p.isSpectator);
  const { tallies } = computeVoteTallies(activePlayers, votes, undefined, specialRolesMap);
  const pointsAwarded: Record<string, number> = {};
  for (const p of activePlayers) pointsAwarded[p.id] = 0;

  const correctVoters: string[] = [];
  const incorrectVoters: string[] = [];
  const categoryName = getCategoryName(
    wordEntry.category,
    settings?.customCategories || []
  );

  // Surprise All-Oniro Twist Outcome
  const isAllOniroTwist =
    activePlayers.length > 0 && oniroIds.length === activePlayers.length;

  if (isAllOniroTwist) {
    const caughtPlayer = activePlayers.find((p) => p.id === primaryCaughtId);
    const guessCorrect =
      primaryCaughtId !== null && finalGuessSubmitted !== null
        ? isWordGuessMatch(finalGuessSubmitted, wordEntry)
        : null;

    if (guessCorrect && primaryCaughtId) {
      pointsAwarded[primaryCaughtId] += 5;
    } else {
      for (const p of activePlayers) {
        if (p.id !== primaryCaughtId) {
          pointsAwarded[p.id] += 2;
        }
      }
    }

    return {
      roundNumber,
      gameMode,
      secretWord: wordEntry.word,
      hint: getMediumHint(wordEntry),
      categoryName,
      winningSide: guessCorrect ? 'oniro' : 'players',
      isAllOniroTwist: true,
      headline: 'PLOT TWIST! EVERYBODY BE ONIRO!',
      subheadline:
        guessCorrect && caughtPlayer
          ? `Nobody had the word, yet ${caughtPlayer.displayName} guessed "${wordEntry.word}" from pure intuition!`
          : 'Nobody at the table got the secret word at all — pure bluffing and vibes from start to finish!',
      oniroIds,
      oddWordIds,
      caughtPlayerId: primaryCaughtId,
      caughtPlayerIds: resolvedCaughtIds,
      finalGuessSubmitted,
      finalGuessCorrect: guessCorrect,
      voteTallies: tallies,
      pointsAwarded,
      correctVoters: activePlayers.map((p) => p.id),
      incorrectVoters: [],
      endedEarlyToVote,
      anonymousVoting: settings?.anonymousVoting,
      rivalries,
    };
  }

  if (gameMode === 'who_be_that') {
    const hitOddIds = resolvedCaughtIds.filter((id) => oddWordIds.includes(id));
    const caughtOdd = hitOddIds.length > 0;
    const escapedOddIds = oddWordIds.filter((id) => !hitOddIds.includes(id));

    for (const p of activePlayers) {
      const votedTargets = normalizeVoteTargets(votes[p.id]);
      if (!oddWordIds.includes(p.id)) {
        const hits = votedTargets.filter((tid) => oddWordIds.includes(tid)).length;
        if (hits > 0) {
          pointsAwarded[p.id] += 3 * hits;
          correctVoters.push(p.id);
        } else if (votedTargets.length > 0) {
          incorrectVoters.push(p.id);
        }
        if (caughtOdd) pointsAwarded[p.id] += 2;
      }
    }
    if (!caughtOdd) {
      for (const oddId of oddWordIds) {
        pointsAwarded[oddId] += 5;
      }
    } else if (escapedOddIds.length > 0) {
      for (const oddId of escapedOddIds) {
        pointsAwarded[oddId] += 2;
      }
    }
    return {
      roundNumber,
      gameMode,
      secretWord: wordEntry.word,
      oddWord: wordEntry.relatedWord,
      hint: getMediumHint(wordEntry),
      categoryName,
      winningSide: caughtOdd ? 'players' : 'odd_one',
      headline: caughtOdd
        ? 'You too sabi this game!'
        : 'The Odd Player don blend in!',
      subheadline: caughtOdd
        ? `Sharp deduction! The odd word "${wordEntry.relatedWord}" couldn't hide from "${wordEntry.word}".`
        : `Wahala for who no sabi! Nobody spotted "${wordEntry.relatedWord}".`,
      oniroIds,
      oddWordIds,
      caughtPlayerId: hitOddIds[0] ?? primaryCaughtId,
      caughtPlayerIds: resolvedCaughtIds,
      finalGuessSubmitted: null,
      finalGuessCorrect: null,
      voteTallies: tallies,
      pointsAwarded,
      correctVoters,
      incorrectVoters,
      endedEarlyToVote,
      anonymousVoting: settings?.anonymousVoting,
      rivalries,
    };
  }

  // Classic, Double Wahala & Family Wahala
  const hitOniroIds = resolvedCaughtIds.filter((id) => oniroIds.includes(id));
  const uncaughtOniroIds = oniroIds.filter((id) => !hitOniroIds.includes(id));
  const caughtAnOniro = hitOniroIds.length > 0;
  const guessPlayerId = hitOniroIds[0] ?? primaryCaughtId;
  const guessCorrect =
    caughtAnOniro && finalGuessSubmitted !== null
      ? isWordGuessMatch(finalGuessSubmitted, wordEntry)
      : null;

  for (const p of activePlayers) {
    if (oniroIds.includes(p.id)) continue;
    const votedTargets = normalizeVoteTargets(votes[p.id]);
    const hits = votedTargets.filter((tid) => oniroIds.includes(tid)).length;
    if (hits > 0) {
      pointsAwarded[p.id] += 3 * hits;
      if (specialRolesMap[p.id] === 'whistleblower') {
        pointsAwarded[p.id] += 2;
      }
      correctVoters.push(p.id);
    } else if (votedTargets.length > 0) {
      incorrectVoters.push(p.id);
    }
    if (caughtAnOniro && !guessCorrect) {
      pointsAwarded[p.id] += 2;
    }
  }

  let winningSide: RoundResult['winningSide'] = 'players';
  let headline =
    oniroIds.length > 1 && uncaughtOniroIds.length === 0
      ? 'Omo! All Oniros don cast!'
      : 'Omo! You don cast!';
  let subheadline =
    oniroIds.length > 1 && uncaughtOniroIds.length === 0
      ? 'Sharp eyes! The squad caught every Oniro red-handed.'
      : 'You no fit deceive anybody! The squad caught the Oniro red-handed.';

  if (!caughtAnOniro) {
    winningSide = 'oniro';
    headline = 'YOU NO FIT CATCH ME!';
    subheadline =
      resolvedCaughtIds.length === 0
        ? 'No clear accusation stuck — the Oniro walked away clean!'
        : 'Wrong accusation! Wahala for who no sabi!';
    for (const oId of oniroIds) {
      pointsAwarded[oId] += 5;
    }
  } else if (guessCorrect) {
    winningSide = 'oniro';
    headline = 'Plot twist! The Oniro still steal the win!';
    subheadline = `Even after getting caught, they nailed "${wordEntry.word}" on the final guess!`;
    for (const oId of oniroIds) {
      pointsAwarded[oId] += oId === guessPlayerId ? 3 : 2;
    }
  } else if (uncaughtOniroIds.length > 0) {
    const caughtNames = hitOniroIds
      .map((id) => activePlayers.find((p) => p.id === id)?.displayName)
      .filter(Boolean)
      .join(' & ');
    const escapedNames = uncaughtOniroIds
      .map((id) => activePlayers.find((p) => p.id === id)?.displayName)
      .filter(Boolean)
      .join(' & ');
    headline = 'Omo! You cast one Oniro!';
    subheadline = `${caughtNames} got caught, while ${escapedNames} slipped past the table!`;
    for (const uId of uncaughtOniroIds) {
      pointsAwarded[uId] += 2;
    }
  }

  return {
    roundNumber,
    gameMode,
    secretWord: wordEntry.word,
    hint: getMediumHint(wordEntry),
    categoryName,
    winningSide,
    headline,
    subheadline,
    oniroIds,
    oddWordIds,
    caughtPlayerId: guessPlayerId,
    caughtPlayerIds: resolvedCaughtIds,
    finalGuessSubmitted,
    finalGuessCorrect: guessCorrect,
    voteTallies: tallies,
    pointsAwarded,
    correctVoters,
    incorrectVoters,
    endedEarlyToVote,
    anonymousVoting: settings?.anonymousVoting,
    specialRolesRevealed:
      Object.keys(specialRolesMap).length > 0 ? specialRolesMap : undefined,
    rivalries,
  };
}
