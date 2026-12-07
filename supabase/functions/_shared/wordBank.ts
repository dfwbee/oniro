import { CategoryId, CategoryMeta, WordEntry } from './types.ts';
import { EXTRA_WORDS_PART_1 } from './wordBankExtra1.ts';
import { EXTRA_WORDS_PART_2 } from './wordBankExtra2.ts';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'naija_food',
    name: 'Naija Food',
    shortDesc: 'Swallow, party rice, street suya & small chops',
    featured: true,
  },
  {
    id: 'music',
    name: 'Afrobeats & Music',
    shortDesc: 'Superstars, street-hop icons & timeless legends',
    featured: true,
  },
  {
    id: 'slangs_pidgin',
    name: 'Slangs & Pidgin',
    shortDesc: 'Everyday Naija expressions & viral catchphrases',
    featured: true,
  },
  {
    id: 'family_wahala',
    name: 'Family Wahala',
    shortDesc: 'Strict parents, aunties, Christmas rice & family meetings',
    featured: true,
  },
  {
    id: 'influencers',
    name: 'Influencers & Creators',
    shortDesc: 'Skitmakers, livestreamers & viral internet stars',
    featured: true,
  },
  {
    id: 'celebrities',
    name: 'Celebrities & Icons',
    shortDesc: 'Superstar actors, comedians, chefs & icons',
  },
  {
    id: 'brands',
    name: 'Nigerian Brands',
    shortDesc: 'Telcos, fintechs, fast food & household names',
  },
  {
    id: 'politics',
    name: 'Politicians & Leaders',
    shortDesc: 'Presidents, governors, senators & public figures',
  },
  {
    id: 'festivals',
    name: 'Festivals & Carnivals',
    shortDesc: 'Ojude Oba, Calabar Carnival, Durbar & cultural feasts',
  },
  {
    id: 'cities_places',
    name: 'Cities & Places',
    shortDesc: 'Landmarks, markets & cities across Nigeria',
  },
  {
    id: 'nollywood',
    name: 'Nollywood',
    shortDesc: 'Blockbuster movies, classics & unforgettable characters',
  },
  {
    id: 'yoruba_nollywood',
    name: 'Yoruba Nollywood',
    shortDesc: 'Odunlade, Femi Adebayo, Baba Suwe & iconic epics',
    featured: true,
  },
  {
    id: 'pop_culture',
    name: 'Pop & Internet Culture',
    shortDesc: 'BBNaija, memes, trends & X/TikTok moments',
  },
  {
    id: 'campus_life',
    name: 'Campus Life',
    shortDesc: 'Nigerian universities, hostel hustle & student slang',
  },
  {
    id: 'sports',
    name: 'Sports',
    shortDesc: 'Super Eagles, legends & Nigerian football culture',
  },
  {
    id: 'tradition_culture',
    name: 'Tradition & Culture',
    shortDesc: 'Attire, instruments, customs & royal heritage',
  },
  {
    id: 'childhood_stories',
    name: 'Childhood Stories',
    shortDesc: 'Suwe, Boju-Boju, Madam Koi Koi, cartoons & school memories',
    featured: true,
  },
  {
    id: 'everyday_naija',
    name: 'Everyday Naija',
    shortDesc: 'NEPA, Danfo, POS, Sunday rice & life at home',
    featured: true,
  },
];

const w = (
  id: string,
  category: CategoryId,
  word: string,
  hint: string,
  relatedWord: string,
  alternativeSpellings: string[] = []
): WordEntry => ({
  id,
  category,
  word,
  hint,
  relatedWord,
  alternativeSpellings,
  isActive: true,
});

export const DEFAULT_WORD_BANK: WordEntry[] = [
  // A. NAIJA FOOD (20)
  w('nf-1', 'naija_food', 'Jollof Rice', 'Smoky party pot centerpiece everyone fiercely debates', 'Fried Rice', ['jollof', 'party jollof']),
  w('nf-2', 'naija_food', 'Amala', 'Dark yam-flour swallow paired with green and bean soups', 'Eba', ['amala and ewedu']),
  w('nf-3', 'naija_food', 'Ewa Agoyin', 'Soft mashed beans topped with dark caramelized pepper sauce', 'Beans and Plantain', ['ewa aganyin', 'agoyin']),
  w('nf-4', 'naija_food', 'Suya', 'Nighttime skewered spiced meat wrapped in old newspaper', 'Kilishi', ['beef suya']),
  w('nf-5', 'naija_food', 'Ofada Rice', 'Aromatic local short-grain rice served inside green leaves', 'Jollof Rice', ['ofada']),
  w('nf-6', 'naija_food', 'Akara', 'Golden deep-fried bean balls bought hot on Saturday mornings', 'Moi Moi', ['bean cake']),
  w('nf-7', 'naija_food', 'Moi Moi', 'Steamed savory bean pudding cooked in leaves or foil', 'Akara', ['moimoi', 'moin moin']),
  w('nf-8', 'naija_food', 'Boli', 'Charcoal-roasted plantain eaten roadside with groundnuts or fish', 'Roasted Corn', ['bole', 'roasted plantain']),
  w('nf-9', 'naija_food', 'Abacha', 'Tangy shredded cassava salad dressed with palm oil and ugba', 'Ugba', ['african salad']),
  w('nf-10', 'naija_food', 'Kilishi', 'Thin sun-dried spiced beef jerky spiced with groundnut paste', 'Suya'),
  w('nf-11', 'naija_food', 'Egusi Soup', 'Rich melon-seed soup loaded with leafy greens and assorted meat', 'Ogbono Soup', ['egusi']),
  w('nf-12', 'naija_food', 'Efo Riro', 'Vibrant Yoruba spinach stew rich with iru and smoked fish', 'Edikang Ikong', ['efo']),
  w('nf-13', 'naija_food', 'Pepper Soup', 'Steaming aromatic spicy broth served to warm the chest', 'Nkwobi', ['peppersoup']),
  w('nf-14', 'naija_food', 'Agege Bread', 'Soft, stretchy, pillowy white loaf sold in traffic and bakeries', 'Meat Pie', ['agege']),
  w('nf-15', 'naija_food', 'Puff Puff', 'Warm, round, sweet fried dough balls on every party tray', 'Buns', ['puff-puff', 'puffpuff']),
  w('nf-16', 'naija_food', 'Chin Chin', 'Crunchy bite-sized fried pastry cubes kept in jars for guests', 'Plantain Chips', ['chinchin']),
  w('nf-17', 'naija_food', 'Tuwo Shinkafa', 'Smooth northern rice swallow paired with rich traditional soups', 'Pounded Yam', ['tuwo']),
  w('nf-18', 'naija_food', 'Pounded Yam', 'Smooth, stretchy festive king of swallows pounded with mortar', 'Semovita', ['iyan']),
  w('nf-19', 'naija_food', 'Edikang Ikong', 'Nutrient-packed Cross River vegetable soup heavy on meats', 'Afang Soup', ['edikaikong']),
  w('nf-20', 'naija_food', 'Afang Soup', 'Earthy South-South green soup thickened with wild okazi leaves', 'Edikang Ikong', ['afang']),

  // B. MUSIC & AFROBEATS (18)
  w('mu-1', 'music', 'Burna Boy', 'Grammy-winning Afro-fusion giant famous for stadium anthems', 'Wizkid', ['burna', 'odogwu']),
  w('mu-2', 'music', 'Wizkid', 'Smooth Starboy hitmaker whose breakout came from Surulere', 'Davido', ['big wiz', 'machala', 'starboy']),
  w('mu-3', 'music', 'Davido', 'High-energy stadium star leading the 30BG movement', 'Wizkid', ['obo', '30bg']),
  w('mu-4', 'music', 'Asake', 'Choir-backed street-pop hitmaker rocking oversized fits', 'Seyi Vibez', ['mr money']),
  w('mu-5', 'music', 'Olamide', 'YBNL street-rap legend who launched a wave of superstars', 'Phyno', ['baddo']),
  w('mu-6', 'music', 'Ayra Starr', 'Gen-Z Mavin star famous for fearless fashion and hit hooks', 'Tems', ['sabi girl']),
  w('mu-7', 'music', 'Rema', 'Calm Down hitmaker blending Afrobeats with dark edgy visuals', 'Fireboy DML', ['heis']),
  w('mu-8', 'music', 'Tiwa Savage', 'Long-reigning Afrobeats queen with silky R&B vocals', 'Yemi Alade', ['tiwa']),
  w('mu-9', 'music', 'Shallipopi', 'Benin street-hop sensation chanting Pluto catchphrases', 'Odumodublvck', ['pluto presido']),
  w('mu-10', 'music', 'Flavour', 'Shirtless highlife showstopper blending Igbo rhythms and dance', 'Phyno', ['flavour nabania']),
  w('mu-11', 'music', 'Phyno', 'Coal City indigenous rapper spitting sharp Igbo bars', 'Olamide'),
  w('mu-12', 'music', 'P-Square', 'Identical twin superstars behind classic wedding dance hits', 'Bracket', ['psquare']),
  w('mu-13', 'music', '2Baba', 'Timeless African Queen crooner and Afropop trailblazer', 'Dbanj', ['2face', 'tuface']),
  w('mu-14', 'music', 'Fela Kuti', 'Kalakuta Shrine rebel who invented brass-heavy political music', 'Lagbaja', ['fela', 'abami eda']),
  w('mu-15', 'music', 'Simi', 'Sweet-voiced Duduke singer known for witty storytelling songs', 'Tems'),
  w('mu-16', 'music', 'Tems', 'Deep-voiced Grammy-winning vocalist from Alté to global hooks', 'Ayra Starr'),
  w('mu-17', 'music', 'Seyi Vibez', 'Emotional Ikorodu street-hop voice mixing prayer and melody', 'Asake'),
  w('mu-18', 'music', 'Odumodublvck', 'Abuja drill-rapper rocking his signature okpu-agu cap', 'Shallipopi', ['odumodu']),

  // C. SLANGS & PIDGIN (16)
  w('sp-1', 'slangs_pidgin', 'Wahala', 'Everyday word shouted whenever stress or drama starts', 'Gbege'),
  w('sp-2', 'slangs_pidgin', 'Sapa', 'Humorous state of empty pockets before payday arrives', 'Broke', ['sapa season']),
  w('sp-3', 'slangs_pidgin', 'Japa', 'Packing bags and leaving the country for greener pastures', 'Relocate'),
  w('sp-4', 'slangs_pidgin', 'E Choke', 'Phrase dropped when something leaves everyone stunned', 'Omo'),
  w('sp-5', 'slangs_pidgin', 'Omo', 'Universal one-word sigh for shock, awe, or tiredness', 'Chai'),
  w('sp-6', 'slangs_pidgin', 'E Don Cast', 'Phrase yelled the moment a hidden secret leaks out', 'You Don Cast'),
  w('sp-7', 'slangs_pidgin', 'Gbas Gbos', 'Back-and-forth exchange of insults or chaotic blows', 'Vawulence'),
  w('sp-8', 'slangs_pidgin', 'No Gree For Anybody', 'Defiant New Year resolution motto against intimidation', 'Stand Your Ground'),
  w('sp-9', 'slangs_pidgin', 'Shege', 'Seeing intense hardship or unbelievable stress up close', 'Wahala', ['shege banza']),
  w('sp-10', 'slangs_pidgin', 'Abi', 'Quick tag word added at the end to seek agreement', 'Shey'),
  w('sp-11', 'slangs_pidgin', 'Kpatakpata', 'Pidgin emphasis meaning completely or at the absolute worst', 'Finish'),
  w('sp-12', 'slangs_pidgin', 'Las Las', 'Phrase reminding everyone what happens in the final outcome', 'At the end', ['laslas']),
  w('sp-13', 'slangs_pidgin', 'Dey Play', 'Sarcastic warning to someone not taking a serious moment seriously', 'Just dey play'),
  w('sp-14', 'slangs_pidgin', 'Na So', 'Nodding confirmation when someone states an obvious fact', 'True talk'),
  w('sp-15', 'slangs_pidgin', 'Wetin Dey Happen', 'Classic street check-in asking for the latest gist', 'How far'),
  w('sp-16', 'slangs_pidgin', 'You Go Explain Tire', 'Teasing someone caught red-handed with zero alibi', 'No Evidence'),

  // FAMILY WAHALA (18)
  w('fw-1', 'family_wahala', 'Strict Nigerian Parents', 'Curfews, silence at the table, and zero backtalk at home', 'Boarding School'),
  w('fw-2', 'family_wahala', 'Family WhatsApp Group', 'Daily good-morning stickers and unverified voice-note forwards', 'Broadcast Message', ['family whatsapp']),
  w('fw-3', 'family_wahala', 'African Aunties', 'Sharp-eyed relatives commenting on your weight and relationship', 'Big Mummy', ['aunties']),
  w('fw-4', 'family_wahala', 'Christmas Rice', 'December 25th feast cooked in huge pots for the whole street', 'Sunday Rice'),
  w('fw-5', 'family_wahala', 'Traditional Wedding', 'Colorful cultural marriage with family banter and dancing', 'Introduction Ceremony', ['trad wedding']),
  w('fw-6', 'family_wahala', 'Family Meeting', 'Tense living-room summit where elders summon everyone', 'Village Meeting'),
  w('fw-7', 'family_wahala', 'Last Born Privilege', 'Youngest sibling dodging chores and getting extra pocket money', 'First Born Pressure'),
  w('fw-8', 'family_wahala', 'Ice Cream Container Stew', 'Opening the freezer hoping for dessert and finding frozen soup', 'Butter Bowl Sewing Kit'),
  w('fw-9', 'family_wahala', 'When Are You Marrying', 'Unavoidable holiday interrogation aimed at single cousins', 'Where Is Your Partner'),
  w('fw-10', 'family_wahala', 'Bring Me The Remote', 'Being called from upstairs just to hand over something inches away', 'Switch Off That Light'),
  w('fw-11', 'family_wahala', 'Uncle From Abroad', 'Returning diaspora relative bringing suitcases of chocolate and perfume', 'Gift Sharing Day', ['ijgb uncle']),
  w('fw-12', 'family_wahala', 'First Daughter Duties', 'Eldest sister acting as second mother for cooking and chores', 'Kitchen Duty'),
  w('fw-13', 'family_wahala', 'Do I Look Like Your Mate', 'Instant parental shutdown when a joke crosses the respect line', 'Go And Meet Your Father'),
  w('fw-14', 'family_wahala', 'Aso Ebi Drama', 'Paying hefty sums for matching party lace and headtie disputes', 'Owambe Souvenir'),
  w('fw-15', 'family_wahala', 'Washing Plate Mountain', 'Towering sink of greasy party pots waiting after guests leave', 'Sweeping Compound'),
  w('fw-16', 'family_wahala', 'Village People', 'Playful scapegoat blamed whenever inexplicable bad luck strikes', 'Home Trouble'),
  w('fw-17', 'family_wahala', 'Morning Devotion', '6 AM living-room hymns and prayers before leaving for school', 'Night Vigil'),
  w('fw-18', 'family_wahala', 'Neighbour Child Comparison', 'Being asked why the boy next door always tops his class', 'Report Card Day'),

  // D. NIGERIAN INFLUENCERS & CREATORS (18)
  w('in-1', 'influencers', 'Enioluwa', 'Soft-spoken food-loving fashion creator famous for glossy lips', 'Tunde Ednut', ['lipgloss boy']),
  w('in-2', 'influencers', 'Ola of Lagos', 'Hyper-enthusiastic luxury car and mansion tour creator', 'E-Money'),
  w('in-3', 'influencers', 'Tunde Ednut', 'Former singer running Nigeria most-followed Instagram gist hub', 'Instablog9ja'),
  w('in-4', 'influencers', 'Peller', 'Chaotic young TikTok live streamer shouting viral catchphrases', 'Carter Efe'),
  w('in-5', 'influencers', 'Carter Efe', 'Energetic Machala creator turned loud livestream entertainer', 'Peller'),
  w('in-6', 'influencers', 'Sabinus', 'Oversized blue-shirt skitmaker ending every hustle in tears', 'Broda Shaggi', ['mr funny']),
  w('in-7', 'influencers', 'Broda Shaggi', 'Torn-jeans agbero-style comic always yelling oya hit me', 'Sabinus', ['shaggi']),
  w('in-8', 'influencers', 'Brain Jotter', 'Deadpan comic creator behind the viral Gentleman Mike dance', 'Taaooma'),
  w('in-9', 'influencers', 'Taaooma', 'One-woman cast playing an entire strict Nigerian household', 'Kiekie'),
  w('in-10', 'influencers', 'Kiekie', 'Expressive fashionista host and loud comedy skit star', 'Taaooma'),
  w('in-11', 'influencers', 'Mr Macaroni', 'Agbada-wearing sugar daddy comic famous for doing too much', 'Lasisi Elenu', ['daddy wa']),
  w('in-12', 'influencers', 'Nasboi', 'Low-budget Davido impersonator turned comedy skit singer', 'Shank Comics'),
  w('in-13', 'influencers', 'Shank Comics', 'Lit gang creator blending wild skits with live gaming streams', 'Nasboi', ['shank']),
  w('in-14', 'influencers', 'Sydney Talker', 'Facial-expression towel-guy skit pioneer and record exec', 'Nasty Blaq'),
  w('in-15', 'influencers', 'Lasisi Elenu', 'Wide-mouth Snapchat-filter ranter yelling sinzu money', 'Mr Macaroni'),
  w('in-16', 'influencers', 'Sisi Yemmie', 'Warm Lagos food vlogger sharing family life and home recipes', 'Hilda Baci'),
  w('in-17', 'influencers', 'Veekee James', 'Award-winning Lagos fashion designer behind viral bridal gowns', 'Enioluwa'),
  w('in-18', 'influencers', 'Ashmusy', 'Skit actress and beauty entrepreneur known for flashy giveaways', 'Nons Miraj'),

  // E. NIGERIAN CELEBRITIES & ICONS (16)
  w('ce-1', 'celebrities', 'Don Jazzy', 'Walking-stick Mavin boss who beats tables and signs stars', 'Olamide'),
  w('ce-2', 'celebrities', 'Basketmouth', 'Dreadlocked stand-up comedy king behind Two Things Involved', 'Bovi'),
  w('ce-3', 'celebrities', 'Funke Akindele', 'Box-office filmmaking queen famous for hilarious street comedies', 'Toyin Abraham', ['jenifa']),
  w('ce-4', 'celebrities', 'Hilda Baci', 'Akwa Ibom chef who cooked nonstop for days to break a record', 'Chef Dammy'),
  w('ce-5', 'celebrities', 'Odunlade Adekola', 'Expressive Yoruba film star whose face powers endless memes', 'Femi Adebayo'),
  w('ce-6', 'celebrities', 'Nengi', 'Stylish former beauty queen and BBNaija Lockdown finalist', 'Mercy Eke'),
  w('ce-7', 'celebrities', 'Bovi', 'Sharp-witted comedian famous for Akpos skits and stand-up specials', 'Basketmouth'),
  w('ce-8', 'celebrities', 'Genevieve Nnaji', 'Timeless Lionheart screen goddess of classic and modern film', 'Omotola Jalade'),
  w('ce-9', 'celebrities', 'Omotola Jalade', 'Beloved screen legend famous as Real Omosexy since the 90s', 'Genevieve Nnaji', ['omosexy']),
  w('ce-10', 'celebrities', 'Richard Mofe-Damijo', 'Silver-haired silver-screen gentleman and style icon', 'Ramsey Nouah', ['rmd']),
  w('ce-11', 'celebrities', 'Mercy Johnson', 'Expressive Nollywood powerhouse jumping effortlessly between roles', 'Toyin Abraham'),
  w('ce-12', 'celebrities', 'Falz', 'Lawyer-turned-rapper blending Yoruba-accent satire and activism', 'Vector', ['falz the bahd guy']),
  w('ce-13', 'celebrities', 'Toyin Abraham', 'Hilarious Alakada actress and major cinema producer', 'Funke Akindele'),
  w('ce-14', 'celebrities', 'Ebuka Obi-Uchendu', 'Sharp-suited Sunday eviction host who always steals the fashion show', 'IK Osakioduwa', ['ebuka']),
  w('ce-15', 'celebrities', 'Linda Ikeji', 'Pioneering Nigerian celebrity blogger who turned gossip into an empire', 'Tunde Ednut'),
  w('ce-16', 'celebrities', 'Chimamanda Adichie', 'World-famous Purple Hibiscus and Half of a Yellow Sun novelist', 'Wole Soyinka', ['chimamanda']),

  // F. NIGERIAN BRANDS & BUSINESSES (20)
  w('br-1', 'brands', 'MTN', 'Bright yellow telecom giant heard everywhere you go', 'Airtel', ['mtn nigeria']),
  w('br-2', 'brands', 'Airtel', 'Red telecom network famous for catchy family commercials', 'Glo'),
  w('br-3', 'brands', 'Glo', 'Lime-green homegrown network flexing affordable data plans', 'MTN', ['globacom']),
  w('br-4', 'brands', 'Indomie', 'Midnight-rescue instant noodles cooked by students and families', 'Golden Penny'),
  w('br-5', 'brands', 'Peak Milk', 'Classic blue-and-white evaporated milk tin on breakfast tables', 'Three Crowns', ['peak']),
  w('br-6', 'brands', 'Dangote', 'Logo stamped on cement trucks, sugar packs, and salt across Nigeria', 'BUA Group'),
  w('br-7', 'brands', 'OPay', 'Green mobile wallet loved for instant transfers when banks hang', 'PalmPay'),
  w('br-8', 'brands', 'PalmPay', 'Purple-accented fintech app offering cashback on airtime and bills', 'OPay'),
  w('br-9', 'brands', 'GTBank', 'Bright orange bank building recognizable across major cities', 'Zenith Bank', ['gtco']),
  w('br-10', 'brands', 'Zenith Bank', 'White-and-red corporate banking powerhouse across Victoria Island', 'Access Bank'),
  w('br-11', 'brands', 'Kuda', 'Purple app-only bank with no physical branches and free transfers', 'Moniepoint', ['kuda bank']),
  w('br-12', 'brands', 'Moniepoint', 'Blue POS terminal spotted on nearly every street corner kiosk', 'OPay'),
  w('br-13', 'brands', 'Paystack', 'Stripe-acquired Lagos startup powering online checkout buttons', 'Flutterwave'),
  w('br-14', 'brands', 'Flutterwave', 'Butterfly-logo African payment unicorn processing cross-border cash', 'Paystack'),
  w('br-15', 'brands', 'Innoson', 'Nnewi automaker assembling rugged SUVs and buses locally', 'Nord', ['ivm']),
  w('br-16', 'brands', 'Air Peace', 'Green-tail Nigerian carrier flying domestic and London routes', 'Ibom Air'),
  w('br-17', 'brands', 'Chicken Republic', 'Red fast-food chain famous for budget Refuel rice meals', 'Kilimanjaro'),
  w('br-18', 'brands', 'Mr Biggs', 'Nostalgic red-and-yellow eatery for childhood meat pies and ice cream', 'Tantalizers'),
  w('br-19', 'brands', 'Gala', 'Foil-wrapped beef sausage roll sold beside traffic bottles', 'Beefie'),
  w('br-20', 'brands', 'Maltina', 'Rich amber non-alcoholic malt drink served cold at family dinners', 'Amstel Malta'),

  // G. NIGERIAN POLITICIANS & PUBLIC FIGURES (16)
  w('po-1', 'politics', 'Bola Tinubu', 'Former Lagos governor wearing the signature broken-shackle cap', 'Atiku Abubakar', ['tinubu', 'jagaban', 'bat']),
  w('po-2', 'politics', 'Peter Obi', 'Black-shirted former Anambra governor known for statistics quotes', 'Atiku Abubakar', ['obi', 'obidient']),
  w('po-3', 'politics', 'Atiku Abubakar', 'Perennial Adamawa presidential contender and former Vice President', 'Bola Tinubu', ['atiku']),
  w('po-4', 'politics', 'Goodluck Jonathan', 'Fedora-hatted former president from Bayelsa who once had no shoes', 'Olusegun Obasanjo', ['gej', 'jonathan']),
  w('po-5', 'politics', 'Olusegun Obasanjo', 'Abeokuta elder statesman famous for sharp open letters', 'Goodluck Jonathan', ['obj', 'obasanjo']),
  w('po-6', 'politics', 'Nyesom Wike', 'Outspoken former Rivers governor now bulldozing FCT roads', 'Godswill Akpabio', ['wike']),
  w('po-7', 'politics', 'Babajide Sanwo-Olu', 'Lagos State governor presiding over rail launches and traffic', 'Akinwumi Ambode', ['sanwo olu', 'sanwo-olu']),
  w('po-8', 'politics', 'Babatunde Fashola', 'Two-term Lagos governor and former works and power minister', 'Babajide Sanwo-Olu', ['fashola']),
  w('po-9', 'politics', 'Seyi Makinde', 'Engineer-turned-governor leading Oyo State from Ibadan', 'Babajide Sanwo-Olu', ['makinde']),
  w('po-10', 'politics', 'Alex Otti', 'Banker-turned-governor leading Abia State infrastructure push', 'Peter Obi', ['otti']),
  w('po-11', 'politics', 'Dino Melaye', 'Flashy Kogi senator known for singing viral mocking songs', 'Adams Oshiomhole', ['dino']),
  w('po-12', 'politics', 'Ngozi Okonjo-Iweala', 'Ankara-wearing economist heading the World Trade Organization', 'Amina Mohammed', ['noi']),
  w('po-13', 'politics', 'Yemi Osinbajo', 'Law professor and pastor who served two terms as Vice President', 'Goodluck Jonathan', ['osinbajo']),
  w('po-14', 'politics', 'Rabiu Kwankwaso', 'Red-cap political leader commanding massive Kano grassroots loyalty', 'Atiku Abubakar', ['kwankwaso']),
  w('po-15', 'politics', 'Aso Rock', 'Fortified hillside presidential villa overlooking Abuja', 'National Assembly', ['aso villa']),
  w('po-16', 'politics', 'INEC', 'Umpire announcing election results from Collation Centers', 'BVAS'),

  // H. NIGERIAN FESTIVALS & CARNIVALS (15)
  w('fe-1', 'festivals', 'Calabar Carnival', 'Month-long Cross River street parade hailed as Africa biggest party', 'Abuja Carnival', ['carnival calabar']),
  w('fe-2', 'festivals', 'Ojude Oba', 'Dazzling post-Sallah horseback and tailored attire parade in Ijebu-Ode', 'Eyo Festival'),
  w('fe-3', 'festivals', 'Eyo Festival', 'All-white flowing robes and tall hats parading Lagos Island streets', 'Ojude Oba', ['eyo']),
  w('fe-4', 'festivals', 'Durbar Festival', 'Thundering northern cavalry parade honoring Emirs in royal regalia', 'Argungu Festival', ['durbar']),
  w('fe-5', 'festivals', 'Argungu Fishing Festival', 'Hundreds leaping into a Kebbi river with bare hands and gourds', 'Durbar Festival', ['argungu']),
  w('fe-6', 'festivals', 'New Yam Festival', 'Joyful Igbo harvest thanksgiving before tasting fresh yam', 'Ofala Festival', ['iri ji']),
  w('fe-7', 'festivals', 'Osun-Osogbo Festival', 'Sacred river procession led by the Arugba carrying a calabash', 'Ojude Oba', ['osun osogbo']),
  w('fe-8', 'festivals', 'Felabration', 'Week-long New Afrika Shrine live music tribute every October', 'Flytime Fest'),
  w('fe-9', 'festivals', 'Ofala Festival', 'Annual Igbo monarch royal outing with cannon shots and dancing', 'New Yam Festival', ['ofala']),
  w('fe-10', 'festivals', 'Detty December', 'Nonstop end-of-year season of concerts, beach raves, and IJGBs', 'Calabar Carnival'),
  w('fe-11', 'festivals', 'Flytime Fest', 'Star-studded multi-night December concert series at Eko Convention Centre', 'Felabration'),
  w('fe-12', 'festivals', 'Igogo Festival', 'Owo royal ceremony where the Olowo wears braided hair and coral', 'Osun-Osogbo Festival'),
  w('fe-13', 'festivals', 'Sango Festival', 'Oyo thunder heritage celebration featuring dramatic fire performers', 'Eyo Festival'),
  w('fe-14', 'festivals', 'Carniriv', 'Rivers State colorful garden-city street floats and regatta week', 'Calabar Carnival'),
  w('fe-15', 'festivals', 'Abuja Carnival', 'National parade bringing masquerades and floats from 36 states to FCT', 'Calabar Carnival'),

  // I. CITIES & PLACES (17)
  w('cp-1', 'cities_places', 'Lagos', 'Sleepless coastal megacity of bridges, yellow buses, and hustle', 'Abuja', ['eko']),
  w('cp-2', 'cities_places', 'Ibadan', 'Sprawling ancient brown-roof city stretched across seven hills', 'Abeokuta'),
  w('cp-3', 'cities_places', 'Abuja', 'Planned capital city of wide smooth highways and iconic rocks', 'Lagos', ['fct']),
  w('cp-4', 'cities_places', 'Benin City', 'Ancient royal kingdom famed for bronze casting and Ring Road', 'Warri', ['benin']),
  w('cp-5', 'cities_places', 'Port Harcourt', 'Garden City oil hub where bole and roasted fish reign supreme', 'Calabar', ['ph', 'phc']),
  w('cp-6', 'cities_places', 'Enugu', 'Hilly Coal City in the East known for calm streets and coal history', 'Owerri', ['coal city']),
  w('cp-7', 'cities_places', 'Kano', 'Ancient walled northern trade city famous for dye pits and emirate gates', 'Kaduna'),
  w('cp-8', 'cities_places', 'Calabar', 'Spotless coastal hospitality city famous for edikang ikong and carnival', 'Uyo'),
  w('cp-9', 'cities_places', 'Jos', 'Chilly rocky plateau city where sweaters and strawberries thrive', 'Abuja', ['j-town']),
  w('cp-10', 'cities_places', 'Abeokuta', 'Historic Ogun capital built beneath towering granite caves and adire stalls', 'Ibadan'),
  w('cp-11', 'cities_places', 'Akure', 'Peaceful Ondo capital surrounded by cocoa farms and Idanre hills', 'Ado Ekiti'),
  w('cp-12', 'cities_places', 'Warri', 'No-nonsense Delta oil town legendary for Pidgin comedy and sharp wit', 'Benin City', ['waffi']),
  w('cp-13', 'cities_places', 'Lekki', 'Fast-growing Lagos peninsula known for beaches, estates, and nightlife', 'Ikoyi'),
  w('cp-14', 'cities_places', 'Yaba', 'Bustling Lagos mainland hub bridging tech startups, markets, and campuses', 'Surulere'),
  w('cp-15', 'cities_places', 'Ojuelegba', 'Famous Lagos mainland crossroads immortalized in classic Afrobeats songs', 'Oshodi'),
  w('cp-16', 'cities_places', 'Computer Village', 'Packed Ikeja street maze where every phone and laptop gets fixed or sold', 'Alaba Market'),
  w('cp-17', 'cities_places', 'Balogun Market', 'Tightly packed Lagos Island streets overflowing with lace, shoes, and bags', 'Idumota'),

  // J. NOLLYWOOD (14)
  w('nl-1', 'nollywood', 'Jenifa', 'Village girl turned Lagos slaying comic icon with broken English', 'Osuofia', ['jenifas diary']),
  w('nl-2', 'nollywood', 'Aki and Pawpaw', 'Mischievous pint-sized comedy duo haunting grownups in classic films', 'Mr Ibu'),
  w('nl-3', 'nollywood', 'King of Boys', 'Gritty political underworld epic led by feared matriarch Eniola Salami', 'Gangs of Lagos', ['enny', 'ennyola salami']),
  w('nl-4', 'nollywood', 'Osuofia in London', 'Village hunter inheriting wealth and causing chaos across Britain', 'Aki and Pawpaw', ['osuofia']),
  w('nl-5', 'nollywood', 'Anikulapo', 'Kunle Afolayan mystical Yoruba tale of a cloth weaver and a resurrection bird', 'Jagun Jagun'),
  w('nl-6', 'nollywood', 'Jagun Jagun', 'Fierce Yoruba warlord academy battle epic led by Ogundiji', 'Anikulapo'),
  w('nl-7', 'nollywood', 'Blood Sisters', 'Two best friends hiding a wealthy groom body across Lagos', 'Shanty Town'),
  w('nl-8', 'nollywood', 'Living in Bondage', '1992 Igbo home-video milestone that sparked the entire Nollywood boom', 'Glamour Girls'),
  w('nl-9', 'nollywood', 'Pete Edochie', 'Deep-voiced Igbo elder who delivers solemn proverbs before dramatic twists', 'Kanayo O Kanayo'),
  w('nl-10', 'nollywood', 'Patience Ozokwor', 'Iconic Mama G villainess glaring over wicked family inheritance plots', 'Sola Sobowale', ['mama g']),
  w('nl-11', 'nollywood', 'Ramsey Nouah', 'Smooth-talking romantic leading man of 2000s Lagos cinema classics', 'Richard Mofe-Damijo'),
  w('nl-12', 'nollywood', 'The Wedding Party', 'Chaotic high-society Yoruba-Igbo Lagos wedding crashing onto cinema screens', 'Chief Daddy'),
  w('nl-13', 'nollywood', 'Gangs of Lagos', 'Gritty Isale Eko street brotherhood thriller set around Eyo masquerades', 'King of Boys'),
  w('nl-14', 'nollywood', 'Mr Ibu', 'Bug-eyed slapstick comic legend who turned simple scenes into gold', 'Osuofia'),

  // K. POP & INTERNET CULTURE (14)
  w('pc-1', 'pop_culture', 'BBNaija', 'Ninety-day reality house sparking endless Sunday night Twitter wars', 'Nigerian Idol', ['big brother naija']),
  w('pc-2', 'pop_culture', 'Gwo Gwo Gwo Ngwo', 'Highlife elephant-and-tortoise chorus turned nationwide viral dance', 'Unavailable Challenge'),
  w('pc-3', 'pop_culture', 'Ojapiano', 'Ogene flute meets South African log drums in a viral street anthem', 'Kese'),
  w('pc-4', 'pop_culture', 'Black Twitter NG', 'Ruthless meme courtroom dissecting Nigerian news before breakfast', 'Naija TikTok', ['nigerian twitter']),
  w('pc-5', 'pop_culture', 'Instablog9ja', 'Breaking celebrity scandal gossip page people pretend not to read', 'Linda Ikeji', ['instablog']),
  w('pc-6', 'pop_culture', 'Headies Award', 'Annual Nigerian music night where Next Rated wins spark stage drama', 'AMVCA', ['the headies']),
  w('pc-7', 'pop_culture', 'AMVCA', 'Red-carpet spectacle celebrating African film stars and wild outfits', 'Headies Award'),
  w('pc-8', 'pop_culture', 'Tacha', 'Fearless BBNaija contestant who popularized No Leave No Transfer', 'Mercy Eke'),
  w('pc-9', 'pop_culture', 'VeryDarkMan', 'Shirtless ring-light activist calling out celebs and fake products online', 'GehGeh', ['vdm']),
  w('pc-10', 'pop_culture', 'Mummy Calm Down', 'Viral toddler begging his angry mom with polite negotiation tactics', 'Omo x100'),
  w('pc-11', 'pop_culture', '30BG', 'Loyal orange-hearted online army defending Davido nonstop', 'Wizkid FC'),
  w('pc-12', 'pop_culture', 'Wizkid FC', 'Vocal bird-app fanbase ready to clash over streaming numbers', '30BG', ['fc']),
  w('pc-13', 'pop_culture', 'Outsiders', 'Dedicated Burna Boy fans rallying behind the African Giant', '30BG'),
  w('pc-14', 'pop_culture', 'Buju BNXN', 'Afro-fusion hook specialist famous for silky guest choruses', 'Ruger', ['bnxn']),

  // L. UNIVERSITIES & CAMPUS LIFE (14)
  w('cl-1', 'campus_life', 'UNILAG', 'Akoka lagoon-front university famous for fashion, vibes, and Cab', 'OAU', ['akoka']),
  w('cl-2', 'campus_life', 'OAU', 'Iconic Ile-Ife campus proud of Great Ife chants and white architecture', 'UI', ['great ife']),
  w('cl-3', 'campus_life', 'University of Ibadan', 'Nigeria oldest university founded in 1948 with quiet tree-lined roads', 'UNILAG', ['ui']),
  w('cl-4', 'campus_life', 'UNN', 'Historic Lion-crest Eastern university nestled in Nsukka hills', 'UNIZIK', ['nsukka']),
  w('cl-5', 'campus_life', 'ABU Zaria', 'Massive northern federal campus boasting Samaru and Kongo grounds', 'BUK', ['abu']),
  w('cl-6', 'campus_life', 'Covenant University', 'Strict Ota private campus with formal dress codes and roll call', 'Babcock University', ['cu']),
  w('cl-7', 'campus_life', 'ASUU Strike', 'Sudden months-long lecture shutdown turning four-year degrees into six', 'Carry Over', ['asuu']),
  w('cl-8', 'campus_life', 'JAMB', 'Make-or-break computer-based entrance hurdle every teenager dreads', 'WAEC', ['utme']),
  w('cl-9', 'campus_life', 'NYSC', 'Mandatory one-year khaki and white-on-white national service', 'PPA', ['corpers', 'alawee']),
  w('cl-10', 'campus_life', 'Garri Soaking', 'Emergency hostel survival bowl chilled with sugar, milk, and groundnuts', 'Indomie', ['drinking garri']),
  w('cl-11', 'campus_life', 'Night Class', 'Packing books into empty lecture halls from 10 PM till dawn', 'TDB', ['till daybreak']),
  w('cl-12', 'campus_life', 'Sign Out Shirt', 'White polo covered in marker signatures on final exam day', 'FYB Week'),
  w('cl-13', 'campus_life', 'Hostel Life', 'Bunk beds, bucket queues, and shouting up NEPA down the corridor', 'Off-Campus', ['hostel']),
  w('cl-14', 'campus_life', 'Carry Over', 'Dreaded failed course forcing seniors back into 100-level halls', 'Extra Year', ['carryover']),

  // M. SPORTS (14)
  w('sr-1', 'sports', 'Super Eagles', 'Green-and-white men national squad carrying 200 million heartbeats', 'Super Falcons'),
  w('sr-2', 'sports', 'Victor Osimhen', 'Masked Nigerian goal machine famed for fearless aerial headers', 'Ademola Lookman', ['osimhen']),
  w('sr-3', 'sports', 'Jay-Jay Okocha', 'So-good-they-named-him-twice dribbler dancing past defenders', 'Kanu Nwankwo', ['okocha']),
  w('sr-4', 'sports', 'Asisat Oshoala', 'Six-time African Women Player of the Year nicknamed Agba Baller', 'Rasheedat Ajibade', ['oshoala']),
  w('sr-5', 'sports', 'Enyimba FC', 'Aba People Elephant squad and two-time African club champions', 'Remo Stars', ['enyimba']),
  w('sr-6', 'sports', 'Ademola Lookman', 'Europa League final hat-trick hero and dynamic Eagles forward', 'Victor Osimhen', ['lookman']),
  w('sr-7', 'sports', 'Tobi Amusan', 'Lightning-fast world-record 100m hurdler from Ogun State', 'Ese Brume', ['amusan']),
  w('sr-8', 'sports', 'Kanu Nwankwo', 'Tall, lanky Atlanta 96 hero celebrated for slick backheels', 'Rashidi Yekini', ['papilo']),
  w('sr-9', 'sports', 'AFCON', 'Biennial continental football drama packed with vuvuzelas and penalties', 'World Cup'),
  w('sr-10', 'sports', 'Super Falcons', 'Perennial African women champions dominating continental football', 'Super Eagles'),
  w('sr-11', 'sports', 'D-Tigress', 'Dominant Nigerian women basketball queens sweeping AfroBasket titles', 'D-Tigers', ['dtigress']),
  w('sr-12', 'sports', 'Vincent Enyeama', 'Heroic goalkeeper who stood toe-to-toe with Messi at the World Cup', 'Stanley Nwabali', ['enyeama']),
  w('sr-13', 'sports', 'Israel Adesanya', 'Stylebender UFC middleweight champ blending anime moves with strikes', 'Kamaru Usman', ['stylebender']),
  w('sr-14', 'sports', 'Viewing Center', 'Crowded neighborhood wooden-bench hall screaming over weekend football', 'Sports Bar', ['viewing centre']),

  // N. TRADITION & CULTURE (12)
  w('tc-1', 'tradition_culture', 'Aso Ebi', 'Coordinated wedding guest fabric showing which side of the family you back', 'Agbada', ['asoebi']),
  w('tc-2', 'tradition_culture', 'Agbada', 'Grand three-piece flowing embroidered robe hoisted over the shoulders', 'Isiagu'),
  w('tc-3', 'tradition_culture', 'Gele', 'Sculptural folded women headtie tied high like a crown', 'Fila'),
  w('tc-4', 'tradition_culture', 'Talking Drum', 'Hourglass leather drum squeezed under the arm to mimic Yoruba speech', 'Ogene', ['gangan']),
  w('tc-5', 'tradition_culture', 'Isiagu', 'Velvet Igbo chieftaincy shirt stamped with golden lion heads', 'Agbada'),
  w('tc-6', 'tradition_culture', 'Kola Nut', 'Split crimson seed offered with prayers to welcome respected visitors', 'Palm Wine', ['kolanut']),
  w('tc-7', 'tradition_culture', 'Bride Price List', 'Long playful marriage checklist sparking theatrical family bargaining', 'Introduction Ceremony', ['bride price']),
  w('tc-8', 'tradition_culture', 'Owambe', 'Loud weekend Yoruba party overflowing with live music, lace, and jollof', 'Traditional Wedding'),
  w('tc-9', 'tradition_culture', 'Zobo', 'Deep ruby chilled hibiscus drink spiced with ginger and pineapple', 'Kunu', ['zobo drink']),
  w('tc-10', 'tradition_culture', 'Adire', 'Hand-dyed indigo Abeokuta cloth patterned with cassava paste and wax', 'Ankara'),
  w('tc-11', 'tradition_culture', 'Ankara', 'Bold, colorful wax-print fabric tailored into everything from gowns to suits', 'Lace'),
  w('tc-12', 'tradition_culture', 'Palm Wine', 'Milky sweet tapped tree sap poured fresh from a calabash gourd', 'Zobo', ['emu']),

  // O. EVERYDAY NAIJA EXPERIENCES (14)
  w('en-1', 'everyday_naija', 'NEPA', 'Collective shout heard across estates the second bulbs flicker on', 'I Better Pass My Neighbor', ['phcn', 'up nepa']),
  w('en-2', 'everyday_naija', 'Danfo', 'Iconic yellow Lagos commercial minibus weaving wildly through lanes', 'BRT', ['yellow bus']),
  w('en-3', 'everyday_naija', 'Keke Napep', 'Zippy yellow-or-green three-wheeler squeezing down narrow side streets', 'Okada', ['keke']),
  w('en-4', 'everyday_naija', 'Okada', 'Two-wheeled passenger bike dodging gridlock with wind in your face', 'Keke Napep'),
  w('en-5', 'everyday_naija', 'Pure Water', '50cl chilled plastic sachet bitten open at the corner in the sun', 'Bottled Water', ['sachet water']),
  w('en-6', 'everyday_naija', 'POS', 'Umbrella roadside kiosk handing out cash for a small service charge', 'ATM', ['pos agent']),
  w('en-7', 'everyday_naija', 'Ajo', 'Trusted circle of friends or traders pooling fixed money monthly by turns', 'Cooperative', ['esusu', 'adashe']),
  w('en-8', 'everyday_naija', 'Sunday Rice', 'Post-church afternoon family feast served alongside fried plantain and chicken', 'Small Chops'),
  w('en-9', 'everyday_naija', 'Generator', 'Backyard backup engine humming louder than the TV during blackouts', 'Inverter', ['gen', 'lister']),
  w('en-10', 'everyday_naija', 'Third Mainland Traffic', 'Bumper-to-bumper lagoon standstill stretching from Island to Mainland', 'Go Slow', ['lagos traffic', 'traffic']),
  w('en-11', 'everyday_naija', 'Market Bargaining', 'Dramatic walk-away bluff until the trader calls you back at half price', 'Last Price', ['pricing']),
  w('en-12', 'everyday_naija', 'Nylon Bag', 'Thin black crinkly carrier tied in knots around everything bought outside', 'Ghana Must Go', ['black nylon']),
  w('en-13', 'everyday_naija', 'Ghana Must Go', 'Oversized red-and-blue plaid zippered sack stuffed for road trips', 'Luggage Box'),
  w('en-14', 'everyday_naija', 'Small Chops', 'Paper plate of samosa, spring roll, puff puff, and peppered meat', 'Suya'),
  ...EXTRA_WORDS_PART_1,
  ...EXTRA_WORDS_PART_2,
];

export function normalizeWordGuess(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’`\-_.,!?]/g, ' ')
    .replace(/\s+/g, ' ');
}

export function isWordGuessMatch(guess: string, entry: WordEntry): boolean {
  const normGuess = normalizeWordGuess(guess);
  if (!normGuess) return false;
  const targets = [entry.word, ...(entry.alternativeSpellings || [])].map(normalizeWordGuess);
  return targets.some((target) => {
    if (target === normGuess) return true;
    if (target.replace(/^the /, '') === normGuess.replace(/^the /, '')) return true;
    return false;
  });
}

export function getCategoryName(
  categoryId: CategoryId,
  customCategories: CategoryMeta[] = []
): string {
  return (
    CATEGORIES.find((c) => c.id === categoryId)?.name ||
    customCategories.find((c) => c.id === categoryId)?.name ||
    'Naija Mix'
  );
}
