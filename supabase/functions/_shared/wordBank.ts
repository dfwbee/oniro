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
  w('nf-1', 'naija_food', 'Jollof Rice', 'Nigerian food', 'Fried Rice', ['jollof', 'party jollof']),
  w('nf-2', 'naija_food', 'Amala', 'Nigerian food', 'Eba', ['amala and ewedu']),
  w('nf-3', 'naija_food', 'Ewa Agoyin', 'Nigerian food', 'Beans and Plantain', ['ewa aganyin', 'agoyin']),
  w('nf-4', 'naija_food', 'Suya', 'Nigerian street food', 'Kilishi', ['beef suya']),
  w('nf-5', 'naija_food', 'Ofada Rice', 'Nigerian food', 'Jollof Rice', ['ofada']),
  w('nf-6', 'naija_food', 'Akara', 'Nigerian breakfast food', 'Moi Moi', ['bean cake']),
  w('nf-7', 'naija_food', 'Moi Moi', 'Nigerian food', 'Akara', ['moimoi', 'moin moin']),
  w('nf-8', 'naija_food', 'Boli', 'Nigerian street food', 'Roasted Corn', ['bole', 'roasted plantain']),
  w('nf-9', 'naija_food', 'Abacha', 'Eastern Nigerian food', 'Ugba', ['african salad']),
  w('nf-10', 'naija_food', 'Kilishi', 'Northern Nigerian snack', 'Suya'),
  w('nf-11', 'naija_food', 'Egusi Soup', 'Nigerian soup', 'Ogbono Soup', ['egusi']),
  w('nf-12', 'naija_food', 'Efo Riro', 'Nigerian vegetable soup', 'Edikang Ikong', ['efo']),
  w('nf-13', 'naija_food', 'Pepper Soup', 'Nigerian spicy dish', 'Nkwobi', ['peppersoup']),
  w('nf-14', 'naija_food', 'Agege Bread', 'Nigerian bakery food', 'Meat Pie', ['agege']),
  w('nf-15', 'naija_food', 'Puff Puff', 'Nigerian party snack', 'Buns', ['puff-puff', 'puffpuff']),
  w('nf-16', 'naija_food', 'Chin Chin', 'Nigerian crunchy snack', 'Plantain Chips', ['chinchin']),
  w('nf-17', 'naija_food', 'Tuwo Shinkafa', 'Northern Nigerian food', 'Pounded Yam', ['tuwo']),
  w('nf-18', 'naija_food', 'Pounded Yam', 'Nigerian swallow', 'Semovita', ['iyan']),
  w('nf-19', 'naija_food', 'Edikang Ikong', 'Nigerian vegetable soup', 'Afang Soup', ['edikaikong']),
  w('nf-20', 'naija_food', 'Afang Soup', 'South-South Nigerian soup', 'Edikang Ikong', ['afang']),

  // B. MUSIC & AFROBEATS (18)
  w('mu-1', 'music', 'Burna Boy', 'Nigerian musician', 'Wizkid', ['burna', 'odogwu']),
  w('mu-2', 'music', 'Wizkid', 'Nigerian musician', 'Davido', ['big wiz', 'machala', 'starboy']),
  w('mu-3', 'music', 'Davido', 'Nigerian musician', 'Wizkid', ['obo', '30bg']),
  w('mu-4', 'music', 'Asake', 'Nigerian musician', 'Seyi Vibez', ['mr money']),
  w('mu-5', 'music', 'Olamide', 'Nigerian rapper and label boss', 'Phyno', ['baddo']),
  w('mu-6', 'music', 'Ayra Starr', 'Nigerian female singer', 'Tems', ['sabi girl']),
  w('mu-7', 'music', 'Rema', 'Nigerian musician', 'Fireboy DML', ['heis']),
  w('mu-8', 'music', 'Tiwa Savage', 'Nigerian female singer', 'Yemi Alade', ['tiwa']),
  w('mu-9', 'music', 'Shallipopi', 'Nigerian street-pop artist', 'Odumodublvck', ['pluto presido']),
  w('mu-10', 'music', 'Flavour', 'Nigerian highlife musician', 'Phyno', ['flavour nabania']),
  w('mu-11', 'music', 'Phyno', 'Nigerian indigenous rapper', 'Olamide'),
  w('mu-12', 'music', 'P-Square', 'Nigerian music duo', 'Bracket', ['psquare']),
  w('mu-13', 'music', '2Baba', 'Nigerian music legend', 'Dbanj', ['2face', 'tuface']),
  w('mu-14', 'music', 'Fela Kuti', 'Afrobeat pioneer', 'Lagbaja', ['fela', 'abami eda']),
  w('mu-15', 'music', 'Simi', 'Nigerian singer', 'Tems'),
  w('mu-16', 'music', 'Tems', 'Nigerian Grammy-winning singer', 'Ayra Starr'),
  w('mu-17', 'music', 'Seyi Vibez', 'Nigerian street-hop singer', 'Asake'),
  w('mu-18', 'music', 'Odumodublvck', 'Nigerian rapper', 'Shallipopi', ['odumodu']),

  // C. SLANGS & PIDGIN (16)
  w('sp-1', 'slangs_pidgin', 'Wahala', 'Nigerian slang for trouble', 'Gbege'),
  w('sp-2', 'slangs_pidgin', 'Sapa', 'Nigerian slang for being broke', 'Broke', ['sapa season']),
  w('sp-3', 'slangs_pidgin', 'Japa', 'Nigerian slang for relocating abroad', 'Relocate'),
  w('sp-4', 'slangs_pidgin', 'E Choke', 'Nigerian expression of shock', 'Omo'),
  w('sp-5', 'slangs_pidgin', 'Omo', 'Popular Nigerian exclamation', 'Chai'),
  w('sp-6', 'slangs_pidgin', 'E Don Cast', 'Nigerian slang when a secret leaks', 'You Don Cast'),
  w('sp-7', 'slangs_pidgin', 'Gbas Gbos', 'Nigerian slang for heated back-and-forth', 'Vawulence'),
  w('sp-8', 'slangs_pidgin', 'No Gree For Anybody', 'Viral Nigerian slogan', 'Stand Your Ground'),
  w('sp-9', 'slangs_pidgin', 'Shege', 'Nigerian slang for hardship', 'Wahala', ['shege banza']),
  w('sp-10', 'slangs_pidgin', 'Abi', 'Nigerian conversational word', 'Shey'),
  w('sp-11', 'slangs_pidgin', 'Kpatakpata', 'Nigerian Pidgin word for completely', 'Finish'),
  w('sp-12', 'slangs_pidgin', 'Las Las', 'Nigerian Pidgin phrase for eventually', 'At the end', ['laslas']),
  w('sp-13', 'slangs_pidgin', 'Dey Play', 'Playful Nigerian catchphrase', 'Just dey play'),
  w('sp-14', 'slangs_pidgin', 'Na So', 'Nigerian Pidgin confirmation phrase', 'True talk'),
  w('sp-15', 'slangs_pidgin', 'Wetin Dey Happen', 'Nigerian Pidgin greeting', 'How far'),
  w('sp-16', 'slangs_pidgin', 'You Go Explain Tire', 'Nigerian meme phrase', 'No Evidence'),

  // FAMILY WAHALA (18)
  w('fw-1', 'family_wahala', 'Strict Nigerian Parents', 'Household authority', 'Boarding School'),
  w('fw-2', 'family_wahala', 'Family WhatsApp Group', 'Relatives group chat', 'Broadcast Message', ['family whatsapp']),
  w('fw-3', 'family_wahala', 'African Aunties', 'Outspoken relatives', 'Big Mummy', ['aunties']),
  w('fw-4', 'family_wahala', 'Christmas Rice', 'Festive family meal', 'Sunday Rice'),
  w('fw-5', 'family_wahala', 'Traditional Wedding', 'Nigerian marriage ceremony', 'Introduction Ceremony', ['trad wedding']),
  w('fw-6', 'family_wahala', 'Family Meeting', 'Serious household gathering', 'Village Meeting'),
  w('fw-7', 'family_wahala', 'Last Born Privilege', 'Family birth order perk', 'First Born Pressure'),
  w('fw-8', 'family_wahala', 'Ice Cream Container Stew', 'Nigerian kitchen trick', 'Butter Bowl Sewing Kit'),
  w('fw-9', 'family_wahala', 'When Are You Marrying', 'Classic Nigerian relative question', 'Where Is Your Partner'),
  w('fw-10', 'family_wahala', 'Bring Me The Remote', 'Nigerian parent errand', 'Switch Off That Light'),
  w('fw-11', 'family_wahala', 'Uncle From Abroad', 'Returning diaspora relative', 'Gift Sharing Day', ['ijgb uncle']),
  w('fw-12', 'family_wahala', 'First Daughter Duties', 'Household responsibility', 'Kitchen Duty'),
  w('fw-13', 'family_wahala', 'Do I Look Like Your Mate', 'Classic Nigerian parent line', 'Go And Meet Your Father'),
  w('fw-14', 'family_wahala', 'Aso Ebi Drama', 'Family party fabric politics', 'Owambe Souvenir'),
  w('fw-15', 'family_wahala', 'Washing Plate Mountain', 'Post-party kitchen chore', 'Sweeping Compound'),
  w('fw-16', 'family_wahala', 'Village People', 'Humorous Nigerian blame phrase', 'Home Trouble'),
  w('fw-17', 'family_wahala', 'Morning Devotion', 'Early household routine', 'Night Vigil'),
  w('fw-18', 'family_wahala', 'Neighbour Child Comparison', 'Nigerian parent lecture', 'Report Card Day'),

  // D. NIGERIAN INFLUENCERS & CREATORS (18)
  w('in-1', 'influencers', 'Enioluwa', 'Nigerian lifestyle influencer', 'Tunde Ednut', ['lipgloss boy']),
  w('in-2', 'influencers', 'Ola of Lagos', 'Nigerian luxury car influencer', 'E-Money'),
  w('in-3', 'influencers', 'Tunde Ednut', 'Nigerian social media influencer', 'Instablog9ja'),
  w('in-4', 'influencers', 'Peller', 'Nigerian TikTok livestreamer', 'Carter Efe'),
  w('in-5', 'influencers', 'Carter Efe', 'Nigerian streamer and creator', 'Peller'),
  w('in-6', 'influencers', 'Sabinus', 'Nigerian comedy skitmaker', 'Broda Shaggi', ['mr funny']),
  w('in-7', 'influencers', 'Broda Shaggi', 'Nigerian comedian and creator', 'Sabinus', ['shaggi']),
  w('in-8', 'influencers', 'Brain Jotter', 'Nigerian skitmaker', 'Taaooma'),
  w('in-9', 'influencers', 'Taaooma', 'Nigerian female skitmaker', 'Kiekie'),
  w('in-10', 'influencers', 'Kiekie', 'Nigerian creator and host', 'Taaooma'),
  w('in-11', 'influencers', 'Mr Macaroni', 'Nigerian comedy creator', 'Lasisi Elenu', ['daddy wa']),
  w('in-12', 'influencers', 'Nasboi', 'Nigerian skitmaker and singer', 'Shank Comics'),
  w('in-13', 'influencers', 'Shank Comics', 'Nigerian creator and streamer', 'Nasboi', ['shank']),
  w('in-14', 'influencers', 'Sydney Talker', 'Nigerian comedy skitmaker', 'Nasty Blaq'),
  w('in-15', 'influencers', 'Lasisi Elenu', 'Nigerian comic creator', 'Mr Macaroni'),
  w('in-16', 'influencers', 'Sisi Yemmie', 'Nigerian food YouTuber', 'Hilda Baci'),
  w('in-17', 'influencers', 'Veekee James', 'Nigerian fashion creator', 'Enioluwa'),
  w('in-18', 'influencers', 'Ashmusy', 'Nigerian Instagram influencer', 'Nons Miraj'),

  // E. NIGERIAN CELEBRITIES & ICONS (16)
  w('ce-1', 'celebrities', 'Don Jazzy', 'Nigerian music producer and exec', 'Olamide'),
  w('ce-2', 'celebrities', 'Basketmouth', 'Nigerian stand-up comedian', 'Bovi'),
  w('ce-3', 'celebrities', 'Funke Akindele', 'Nigerian actress and filmmaker', 'Toyin Abraham', ['jenifa']),
  w('ce-4', 'celebrities', 'Hilda Baci', 'Nigerian chef and record holder', 'Chef Dammy'),
  w('ce-5', 'celebrities', 'Odunlade Adekola', 'Popular Nigerian actor', 'Femi Adebayo'),
  w('ce-6', 'celebrities', 'Nengi', 'Nigerian reality TV star', 'Mercy Eke'),
  w('ce-7', 'celebrities', 'Bovi', 'Nigerian stand-up comedian', 'Basketmouth'),
  w('ce-8', 'celebrities', 'Genevieve Nnaji', 'Nigerian screen icon', 'Omotola Jalade'),
  w('ce-9', 'celebrities', 'Omotola Jalade', 'Nigerian veteran actress', 'Genevieve Nnaji', ['omosexy']),
  w('ce-10', 'celebrities', 'Richard Mofe-Damijo', 'Nigerian veteran actor', 'Ramsey Nouah', ['rmd']),
  w('ce-11', 'celebrities', 'Mercy Johnson', 'Popular Nigerian actress', 'Toyin Abraham'),
  w('ce-12', 'celebrities', 'Falz', 'Nigerian rapper and actor', 'Vector', ['falz the bahd guy']),
  w('ce-13', 'celebrities', 'Toyin Abraham', 'Nigerian actress and producer', 'Funke Akindele'),
  w('ce-14', 'celebrities', 'Ebuka Obi-Uchendu', 'Nigerian TV host and style icon', 'IK Osakioduwa', ['ebuka']),
  w('ce-15', 'celebrities', 'Linda Ikeji', 'Nigerian media entrepreneur', 'Tunde Ednut'),
  w('ce-16', 'celebrities', 'Chimamanda Adichie', 'Acclaimed Nigerian author', 'Wole Soyinka', ['chimamanda']),

  // F. NIGERIAN BRANDS & BUSINESSES (20)
  w('br-1', 'brands', 'MTN', 'Nigerian telecom company', 'Airtel', ['mtn nigeria']),
  w('br-2', 'brands', 'Airtel', 'Nigerian telecom company', 'Glo'),
  w('br-3', 'brands', 'Glo', 'Nigerian telecom network', 'MTN', ['globacom']),
  w('br-4', 'brands', 'Indomie', 'Popular noodle brand in Nigeria', 'Golden Penny'),
  w('br-5', 'brands', 'Peak Milk', 'Popular dairy brand in Nigeria', 'Three Crowns', ['peak']),
  w('br-6', 'brands', 'Dangote', 'Major Nigerian conglomerate', 'BUA Group'),
  w('br-7', 'brands', 'OPay', 'Nigerian fintech app', 'PalmPay'),
  w('br-8', 'brands', 'PalmPay', 'Nigerian mobile payment app', 'OPay'),
  w('br-9', 'brands', 'GTBank', 'Major Nigerian bank', 'Zenith Bank', ['gtco']),
  w('br-10', 'brands', 'Zenith Bank', 'Major Nigerian bank', 'Access Bank'),
  w('br-11', 'brands', 'Kuda', 'Nigerian digital bank', 'Moniepoint', ['kuda bank']),
  w('br-12', 'brands', 'Moniepoint', 'Nigerian fintech and POS brand', 'OPay'),
  w('br-13', 'brands', 'Paystack', 'Nigerian payments company', 'Flutterwave'),
  w('br-14', 'brands', 'Flutterwave', 'Nigerian fintech company', 'Paystack'),
  w('br-15', 'brands', 'Innoson', 'Nigerian vehicle manufacturer', 'Nord', ['ivm']),
  w('br-16', 'brands', 'Air Peace', 'Major Nigerian airline', 'Ibom Air'),
  w('br-17', 'brands', 'Chicken Republic', 'Nigerian fast food chain', 'Kilimanjaro'),
  w('br-18', 'brands', 'Mr Biggs', 'Classic Nigerian fast food brand', 'Tantalizers'),
  w('br-19', 'brands', 'Gala', 'Famous Nigerian sausage roll', 'Beefie'),
  w('br-20', 'brands', 'Maltina', 'Popular Nigerian malt drink', 'Amstel Malta'),

  // G. NIGERIAN POLITICIANS & PUBLIC FIGURES (16)
  w('po-1', 'politics', 'Bola Tinubu', 'Nigerian president and politician', 'Atiku Abubakar', ['tinubu', 'jagaban', 'bat']),
  w('po-2', 'politics', 'Peter Obi', 'Nigerian politician and former governor', 'Atiku Abubakar', ['obi', 'obidient']),
  w('po-3', 'politics', 'Atiku Abubakar', 'Nigerian politician and former VP', 'Bola Tinubu', ['atiku']),
  w('po-4', 'politics', 'Goodluck Jonathan', 'Former Nigerian president', 'Olusegun Obasanjo', ['gej', 'jonathan']),
  w('po-5', 'politics', 'Olusegun Obasanjo', 'Former Nigerian president', 'Goodluck Jonathan', ['obj', 'obasanjo']),
  w('po-6', 'politics', 'Nyesom Wike', 'Nigerian politician and minister', 'Godswill Akpabio', ['wike']),
  w('po-7', 'politics', 'Babajide Sanwo-Olu', 'Lagos State governor', 'Akinwumi Ambode', ['sanwo olu', 'sanwo-olu']),
  w('po-8', 'politics', 'Babatunde Fashola', 'Former Lagos governor and minister', 'Babajide Sanwo-Olu', ['fashola']),
  w('po-9', 'politics', 'Seyi Makinde', 'Oyo State governor', 'Babajide Sanwo-Olu', ['makinde']),
  w('po-10', 'politics', 'Alex Otti', 'Abia State governor', 'Peter Obi', ['otti']),
  w('po-11', 'politics', 'Dino Melaye', 'Flamboyant Nigerian senator', 'Adams Oshiomhole', ['dino']),
  w('po-12', 'politics', 'Ngozi Okonjo-Iweala', 'Nigerian economist and WTO chief', 'Amina Mohammed', ['noi']),
  w('po-13', 'politics', 'Yemi Osinbajo', 'Former Nigerian vice president', 'Goodluck Jonathan', ['osinbajo']),
  w('po-14', 'politics', 'Rabiu Kwankwaso', 'Northern Nigerian political leader', 'Atiku Abubakar', ['kwankwaso']),
  w('po-15', 'politics', 'Aso Rock', 'Nigerian seat of government', 'National Assembly', ['aso villa']),
  w('po-16', 'politics', 'INEC', 'Nigerian electoral body', 'BVAS'),

  // H. NIGERIAN FESTIVALS & CARNIVALS (15)
  w('fe-1', 'festivals', 'Calabar Carnival', 'Famous Nigerian street carnival', 'Abuja Carnival', ['carnival calabar']),
  w('fe-2', 'festivals', 'Ojude Oba', 'Annual royal festival in Ijebu-Ode', 'Eyo Festival'),
  w('fe-3', 'festivals', 'Eyo Festival', 'Iconic Lagos masquerade festival', 'Ojude Oba', ['eyo']),
  w('fe-4', 'festivals', 'Durbar Festival', 'Northern Nigerian horse parade', 'Argungu Festival', ['durbar']),
  w('fe-5', 'festivals', 'Argungu Fishing Festival', 'Historic Kebbi fishing festival', 'Durbar Festival', ['argungu']),
  w('fe-6', 'festivals', 'New Yam Festival', 'Traditional Igbo harvest festival', 'Ofala Festival', ['iri ji']),
  w('fe-7', 'festivals', 'Osun-Osogbo Festival', 'Sacred Yoruba river festival', 'Ojude Oba', ['osun osogbo']),
  w('fe-8', 'festivals', 'Felabration', 'Annual Lagos music festival', 'Flytime Fest'),
  w('fe-9', 'festivals', 'Ofala Festival', 'Igbo royal celebration', 'New Yam Festival', ['ofala']),
  w('fe-10', 'festivals', 'Detty December', 'Nigerian end-of-year party season', 'Calabar Carnival'),
  w('fe-11', 'festivals', 'Flytime Fest', 'Major December concert series in Lagos', 'Felabration'),
  w('fe-12', 'festivals', 'Igogo Festival', 'Traditional Owo cultural festival', 'Osun-Osogbo Festival'),
  w('fe-13', 'festivals', 'Sango Festival', 'Oyo cultural heritage festival', 'Eyo Festival'),
  w('fe-14', 'festivals', 'Carniriv', 'Port Harcourt annual carnival', 'Calabar Carnival'),
  w('fe-15', 'festivals', 'Abuja Carnival', 'National cultural carnival in FCT', 'Calabar Carnival'),

  // I. CITIES & PLACES (17)
  w('cp-1', 'cities_places', 'Lagos', 'Nigerian city', 'Abuja', ['eko']),
  w('cp-2', 'cities_places', 'Ibadan', 'City in Southwest Nigeria', 'Abeokuta'),
  w('cp-3', 'cities_places', 'Abuja', 'Nigerian capital city', 'Lagos', ['fct']),
  w('cp-4', 'cities_places', 'Benin City', 'Historic Nigerian city', 'Warri', ['benin']),
  w('cp-5', 'cities_places', 'Port Harcourt', 'Oil-rich Nigerian city', 'Calabar', ['ph', 'phc']),
  w('cp-6', 'cities_places', 'Enugu', 'Eastern Nigerian city', 'Owerri', ['coal city']),
  w('cp-7', 'cities_places', 'Kano', 'Major Northern Nigerian city', 'Kaduna'),
  w('cp-8', 'cities_places', 'Calabar', 'Cross River tourist city', 'Uyo'),
  w('cp-9', 'cities_places', 'Jos', 'Cool plateau city in Nigeria', 'Abuja', ['j-town']),
  w('cp-10', 'cities_places', 'Abeokuta', 'City famous for Olumo Rock', 'Ibadan'),
  w('cp-11', 'cities_places', 'Akure', 'Capital of Ondo State', 'Ado Ekiti'),
  w('cp-12', 'cities_places', 'Warri', 'Delta State city', 'Benin City', ['waffi']),
  w('cp-13', 'cities_places', 'Lekki', 'Upscale area in Lagos', 'Ikoyi'),
  w('cp-14', 'cities_places', 'Yaba', 'Bustling Lagos mainland hub', 'Surulere'),
  w('cp-15', 'cities_places', 'Ojuelegba', 'Famous place in Lagos', 'Oshodi'),
  w('cp-16', 'cities_places', 'Computer Village', 'Tech market in Lagos', 'Alaba Market'),
  w('cp-17', 'cities_places', 'Balogun Market', 'Famous Lagos Island market', 'Idumota'),

  // J. NOLLYWOOD (14)
  w('nl-1', 'nollywood', 'Jenifa', 'Iconic Nollywood character', 'Osuofia', ['jenifas diary']),
  w('nl-2', 'nollywood', 'Aki and Pawpaw', 'Famous Nollywood comedy duo', 'Mr Ibu'),
  w('nl-3', 'nollywood', 'King of Boys', 'Hit Nigerian crime drama movie', 'Gangs of Lagos', ['enny', 'ennyola salami']),
  w('nl-4', 'nollywood', 'Osuofia in London', 'Classic Nollywood comedy film', 'Aki and Pawpaw', ['osuofia']),
  w('nl-5', 'nollywood', 'Anikulapo', 'Nigerian epic film', 'Jagun Jagun'),
  w('nl-6', 'nollywood', 'Jagun Jagun', 'Yoruba action epic movie', 'Anikulapo'),
  w('nl-7', 'nollywood', 'Blood Sisters', 'Nigerian thriller series', 'Shanty Town'),
  w('nl-8', 'nollywood', 'Living in Bondage', 'Classic Nollywood movie', 'Glamour Girls'),
  w('nl-9', 'nollywood', 'Pete Edochie', 'Legendary Nollywood actor', 'Kanayo O Kanayo'),
  w('nl-10', 'nollywood', 'Patience Ozokwor', 'Iconic Nollywood actress', 'Sola Sobowale', ['mama g']),
  w('nl-11', 'nollywood', 'Ramsey Nouah', 'Veteran Nollywood actor', 'Richard Mofe-Damijo'),
  w('nl-12', 'nollywood', 'The Wedding Party', 'Nigerian romantic comedy movie', 'Chief Daddy'),
  w('nl-13', 'nollywood', 'Gangs of Lagos', 'Nigerian crime action movie', 'King of Boys'),
  w('nl-14', 'nollywood', 'Mr Ibu', 'Beloved Nollywood comic actor', 'Osuofia'),

  // K. POP & INTERNET CULTURE (14)
  w('pc-1', 'pop_culture', 'BBNaija', 'Nigerian reality TV show', 'Nigerian Idol', ['big brother naija']),
  w('pc-2', 'pop_culture', 'Gwo Gwo Gwo Ngwo', 'Viral Nigerian dance challenge', 'Unavailable Challenge'),
  w('pc-3', 'pop_culture', 'Ojapiano', 'Viral Nigerian dance song', 'Kese'),
  w('pc-4', 'pop_culture', 'Black Twitter NG', 'Nigerian online community', 'Naija TikTok', ['nigerian twitter']),
  w('pc-5', 'pop_culture', 'Instablog9ja', 'Nigerian gossip blog', 'Linda Ikeji', ['instablog']),
  w('pc-6', 'pop_culture', 'Headies Award', 'Nigerian music awards show', 'AMVCA', ['the headies']),
  w('pc-7', 'pop_culture', 'AMVCA', 'Nigerian film and TV awards', 'Headies Award'),
  w('pc-8', 'pop_culture', 'Tacha', 'Famous BBNaija contestant', 'Mercy Eke'),
  w('pc-9', 'pop_culture', 'VeryDarkMan', 'Viral Nigerian internet commentator', 'GehGeh', ['vdm']),
  w('pc-10', 'pop_culture', 'Mummy Calm Down', 'Viral Nigerian kid meme', 'Omo x100'),
  w('pc-11', 'pop_culture', '30BG', 'Nigerian music fanbase', 'Wizkid FC'),
  w('pc-12', 'pop_culture', 'Wizkid FC', 'Nigerian music fanbase', '30BG', ['fc']),
  w('pc-13', 'pop_culture', 'Outsiders', 'Burna Boy fanbase name', '30BG'),
  w('pc-14', 'pop_culture', 'Buju BNXN', 'Nigerian Afro-fusion artist', 'Ruger', ['bnxn']),

  // L. UNIVERSITIES & CAMPUS LIFE (14)
  w('cl-1', 'campus_life', 'UNILAG', 'Nigerian university in Lagos', 'OAU', ['akoka']),
  w('cl-2', 'campus_life', 'OAU', 'University in Ile-Ife', 'UI', ['great ife']),
  w('cl-3', 'campus_life', 'University of Ibadan', 'Nigeria premier university', 'UNILAG', ['ui']),
  w('cl-4', 'campus_life', 'UNN', 'University in Nsukka', 'UNIZIK', ['nsukka']),
  w('cl-5', 'campus_life', 'ABU Zaria', 'Major Northern Nigerian university', 'BUK', ['abu']),
  w('cl-6', 'campus_life', 'Covenant University', 'Private Nigerian university', 'Babcock University', ['cu']),
  w('cl-7', 'campus_life', 'ASUU Strike', 'Nigerian university disruption', 'Carry Over', ['asuu']),
  w('cl-8', 'campus_life', 'JAMB', 'Nigerian university entrance exam', 'WAEC', ['utme']),
  w('cl-9', 'campus_life', 'NYSC', 'Nigerian post-graduation service year', 'PPA', ['corpers', 'alawee']),
  w('cl-10', 'campus_life', 'Garri Soaking', 'Classic Nigerian student meal', 'Indomie', ['drinking garri']),
  w('cl-11', 'campus_life', 'Night Class', 'University exam reading culture', 'TDB', ['till daybreak']),
  w('cl-12', 'campus_life', 'Sign Out Shirt', 'Nigerian final year tradition', 'FYB Week'),
  w('cl-13', 'campus_life', 'Hostel Life', 'Nigerian student accommodation', 'Off-Campus', ['hostel']),
  w('cl-14', 'campus_life', 'Carry Over', 'University academic setback', 'Extra Year', ['carryover']),

  // M. SPORTS (14)
  w('sr-1', 'sports', 'Super Eagles', 'Nigerian national football team', 'Super Falcons'),
  w('sr-2', 'sports', 'Victor Osimhen', 'Nigerian football striker', 'Ademola Lookman', ['osimhen']),
  w('sr-3', 'sports', 'Jay-Jay Okocha', 'Nigerian football legend', 'Kanu Nwankwo', ['okocha']),
  w('sr-4', 'sports', 'Asisat Oshoala', 'Nigerian female football star', 'Rasheedat Ajibade', ['oshoala']),
  w('sr-5', 'sports', 'Enyimba FC', 'Nigerian football club', 'Remo Stars', ['enyimba']),
  w('sr-6', 'sports', 'Ademola Lookman', 'Nigerian football winger', 'Victor Osimhen', ['lookman']),
  w('sr-7', 'sports', 'Tobi Amusan', 'Nigerian world-record hurdler', 'Ese Brume', ['amusan']),
  w('sr-8', 'sports', 'Kanu Nwankwo', 'Nigerian football legend', 'Rashidi Yekini', ['papilo']),
  w('sr-9', 'sports', 'AFCON', 'African football tournament', 'World Cup'),
  w('sr-10', 'sports', 'Super Falcons', 'Nigerian women national team', 'Super Eagles'),
  w('sr-11', 'sports', 'D-Tigress', 'Nigerian women basketball team', 'D-Tigers', ['dtigress']),
  w('sr-12', 'sports', 'Vincent Enyeama', 'Legendary Nigerian goalkeeper', 'Stanley Nwabali', ['enyeama']),
  w('sr-13', 'sports', 'Israel Adesanya', 'Nigerian-born MMA champion', 'Kamaru Usman', ['stylebender']),
  w('sr-14', 'sports', 'Viewing Center', 'Place to watch football in Nigeria', 'Sports Bar', ['viewing centre']),

  // N. TRADITION & CULTURE (12)
  w('tc-1', 'tradition_culture', 'Aso Ebi', 'Coordinated Nigerian party attire', 'Agbada', ['asoebi']),
  w('tc-2', 'tradition_culture', 'Agbada', 'Traditional Nigerian menswear', 'Isiagu'),
  w('tc-3', 'tradition_culture', 'Gele', 'Traditional Nigerian headwrap', 'Fila'),
  w('tc-4', 'tradition_culture', 'Talking Drum', 'Traditional Yoruba instrument', 'Ogene', ['gangan']),
  w('tc-5', 'tradition_culture', 'Isiagu', 'Traditional Igbo patterned top', 'Agbada'),
  w('tc-6', 'tradition_culture', 'Kola Nut', 'Traditional Nigerian hospitality item', 'Palm Wine', ['kolanut']),
  w('tc-7', 'tradition_culture', 'Bride Price List', 'Traditional Nigerian marriage custom', 'Introduction Ceremony', ['bride price']),
  w('tc-8', 'tradition_culture', 'Owambe', 'Lively Nigerian party culture', 'Traditional Wedding'),
  w('tc-9', 'tradition_culture', 'Zobo', 'Popular Nigerian hibiscus drink', 'Kunu', ['zobo drink']),
  w('tc-10', 'tradition_culture', 'Adire', 'Traditional Yoruba tie-dye fabric', 'Ankara'),
  w('tc-11', 'tradition_culture', 'Ankara', 'Vibrant African print fabric', 'Lace'),
  w('tc-12', 'tradition_culture', 'Palm Wine', 'Traditional Nigerian beverage', 'Zobo', ['emu']),

  // O. EVERYDAY NAIJA EXPERIENCES (16)
  w('en-1', 'everyday_naija', 'NEPA', 'Nigerian electricity supply experience', 'I Better Pass My Neighbor', ['phcn', 'up nepa']),
  w('en-2', 'everyday_naija', 'Danfo', 'Public transportation in Lagos', 'BRT', ['yellow bus']),
  w('en-3', 'everyday_naija', 'Keke Napep', 'Public transportation in Nigeria', 'Okada', ['keke']),
  w('en-4', 'everyday_naija', 'Okada', 'Motorcycle transport in Nigeria', 'Keke Napep'),
  w('en-5', 'everyday_naija', 'Pure Water', 'Everyday Nigerian sachet drink', 'Bottled Water', ['sachet water']),
  w('en-6', 'everyday_naija', 'POS', 'Everyday Nigerian cash withdrawal spot', 'ATM', ['pos agent']),
  w('en-7', 'everyday_naija', 'Ajo', 'Nigerian group savings contribution', 'Cooperative', ['esusu', 'adashe']),
  w('en-8', 'everyday_naija', 'Sunday Rice', 'Classic Nigerian weekend family meal', 'Small Chops'),
  w('en-9', 'everyday_naija', 'Generator', 'Backup power source in Nigeria', 'Inverter', ['gen', 'lister']),
  w('en-10', 'everyday_naija', 'Third Mainland Traffic', 'Lagos commuting experience', 'Go Slow', ['lagos traffic', 'traffic']),
  w('en-11', 'everyday_naija', 'Market Bargaining', 'Nigerian shopping negotiation', 'Last Price', ['pricing']),
  w('en-12', 'everyday_naija', 'Nylon Bag', 'Everyday Nigerian market bag', 'Ghana Must Go', ['black nylon']),
  w('en-13', 'everyday_naija', 'Ghana Must Go', 'Iconic checkered Nigerian travel bag', 'Luggage Box'),
  w('en-14', 'everyday_naija', 'Small Chops', 'Nigerian party appetizer platter', 'Suya'),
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
