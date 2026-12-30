import { expandPatterns, makeMcq, finalizeBank } from './helpers.mjs';

const PLACE_ADV = [
  { loc: 'här', dir: 'hit', from: 'härifrån', en: 'here' },
  { loc: 'där', dir: 'dit', from: 'därifrån', en: 'there' },
  { loc: 'hemma', dir: 'hem', from: 'hemifrån', en: 'home' },
  { loc: 'inne', dir: 'in', from: 'inifrån', en: 'inside' },
  { loc: 'ute', dir: 'ut', from: 'utifrån', en: 'outside' },
  { loc: 'uppe', dir: 'upp', from: 'uppifrån', en: 'up' },
  { loc: 'nere', dir: 'ner', from: 'nerifrån', en: 'down' },
  { loc: 'var', dir: 'vart', from: 'varifrån', en: 'where?' },
];

const ADV_ADJ_PAIRS = [
  { adj: 'snabb', adv: 'snabbt', noun: 'en bil', verb: 'springer', en: 'fast/quickly' },
  { adj: 'vacker', adv: 'vackert', noun: 'en sång', verb: 'sjunger', en: 'beautiful/beautifully' },
  { adj: 'tydlig', adv: 'tydligt', noun: 'en röst', verb: 'talar', en: 'clear/clearly' },
  { adj: 'lugn', adv: 'lugnt', noun: 'en kväll', verb: 'andas', en: 'calm/calmly' },
  { adj: 'glad', adv: 'glatt', noun: 'en hund', verb: 'leker', en: 'happy/happily' },
  { adj: 'försiktig', adv: 'försiktigt', noun: 'en förare', verb: 'kör', en: 'careful/carefully' },
  { adj: 'tyst', adv: 'tyst', noun: 'ett rum', verb: 'pratar', en: 'quiet/quietly' },
  { adj: 'noga', adv: 'noga', noun: 'en plan', verb: 'lyssnar', en: 'careful/carefully' },
  { adj: 'långsam', adv: 'långsamt', noun: 'en buss', verb: 'går', en: 'slow/slowly' },
  { adj: 'enkel', adv: 'enkelt', noun: 'en fråga', verb: 'förklarar', en: 'simple/simply' },
  { adj: 'svår', adv: 'svårt', noun: 'en text', verb: 'sover', en: 'hard/heavily' },
  { adj: 'bra', adv: 'bra', noun: 'en idé', verb: 'spelar', en: 'good/well' },
  { adj: 'dålig', adv: 'dåligt', noun: 'en film', verb: 'mår', en: 'bad/badly' },
  { adj: 'hög', adv: 'högt', noun: 'en musik', verb: 'skrattar', en: 'loud/loudly' },
  { adj: 'mjuk', adv: 'mjukt', noun: 'en kudde', verb: 'landar', en: 'soft/softly' },
  { adj: 'hård', adv: 'hårt', noun: 'ett bord', verb: 'jobbar', en: 'hard' },
  { adj: 'fri', adv: 'fritt', noun: 'en dag', verb: 'tänker', en: 'free/freely' },
];

const COMMON_ADVS = [
  { w: 'alltid', en: 'always', sent: 'Hon kommer ___ i tid.' },
  { w: 'aldrig', en: 'never', sent: 'Han dricker ___ kaffe.' },
  { w: 'ofta', en: 'often', sent: 'Vi cyklar ___ till jobbet.' },
  { w: 'sällan', en: 'rarely', sent: 'De går ___ på bio.' },
  { w: 'ibland', en: 'sometimes', sent: 'Jag äter ___ ute.' },
  { w: 'redan', en: 'already', sent: 'Vi har ___ sett filmen.' },
  { w: 'fortfarande', en: 'still (continuing)', sent: 'Regnar det ___?' },
  { w: 'än', en: 'yet (in questions/negatives)', sent: 'Jag är inte klar ___.' },
  { w: 'gärna', en: 'gladly / would love to', sent: 'Jag tar ___ en kopp te.' },
  { w: 'ju', en: 'as we both know', sent: 'Det är ___ fredag i dag!' },
  { w: 'nog', en: 'probably / I think', sent: 'Vi hinner ___ med bussen.' },
  { w: 'väl', en: 'surely / right?', sent: 'Du kommer ___ i kväll?' },
  { w: 'kanske', en: 'maybe', sent: 'Hon är ___ hemma nu.' },
  { w: 'tyvärr', en: 'unfortunately', sent: 'Jag kan ___ inte komma.' },
  { w: 'nyss', en: 'just now', sent: 'Hon ringde ___.' },
  { w: 'snart', en: 'soon', sent: 'Tåget kommer ___.' },
  { w: 'ganska', en: 'quite / fairly', sent: 'Det var ___ kallt i morse.' },
];

const SATSADV_SENTENCES = [
  { v: 'dricker', adv: 'inte', rest: 'kaffe', subj: 'hon' },
  { v: 'kommer', adv: 'alltid', rest: 'i tid', subj: 'han' },
  { v: 'äter', adv: 'aldrig', rest: 'kött', subj: 'de' },
  { v: 'cyklar', adv: 'ofta', rest: 'hem', subj: 'vi' },
  { v: 'läser', adv: 'sällan', rest: 'tidningen', subj: 'jag' },
  { v: 'har', adv: 'redan', rest: 'ätit lunch', subj: 'hon' },
  { v: 'kan', adv: 'tyvärr', rest: 'komma', subj: 'jag' },
  { v: 'vet', adv: 'nog', rest: 'svaret', subj: 'du' },
  { v: 'vill', adv: 'inte', rest: 'stanna', subj: 'vi' },
  { v: 'jobbar', adv: 'gärna', rest: 'hemma', subj: 'han' },
  { v: 'sover', adv: 'alltid', rest: 'länge', subj: 'de' },
  { v: 'glömmer', adv: 'aldrig', rest: 'nyckeln', subj: 'hon' },
  { v: 'talar', adv: 'inte', rest: 'tyska', subj: 'jag' },
  { v: 'tränar', adv: 'ofta', rest: 'på morgonen', subj: 'vi' },
  { v: 'hinner', adv: 'nog', rest: 'i tid', subj: 'ni' },
  { v: 'bor', adv: 'inte', rest: 'i Malmö', subj: 'han' },
  { v: 'gillar', adv: 'inte', rest: 'regn', subj: 'hon' },
];

const PREP_TIME_ITEMS = [
  { p: 'Vi ses ___ fredag!', a: 'på', d: ['i', 'om', 'under'], e: 'Weekdays take "på".' },
  { p: 'Jag sov ___ åtta timmar.', a: 'i', d: ['på', 'om', 'för'], e: 'Duration takes "i".' },
  { p: 'Bussen går ___ tio minuter. (from now)', a: 'om', d: ['i', 'på', 'efter'], e: 'Future time from now uses "om".' },
  { p: 'Hon sprang 5 km ___ 25 minuter. (speed)', a: 'på', d: ['i', 'om', 'under'], e: 'Time taken to finish a task uses "på".' },
  { p: 'De flyttade hit ___ två år sedan.', a: 'för', d: ['i', 'på', 'om'], e: '"ago" = "för ... sedan".' },
  { p: 'Jag reser ___ juli. (month)', a: 'i', d: ['på', 'om', 'vid'], e: 'Months take "i".' },
  { p: 'Han läser ___ kvällarna. (habit)', a: 'på', d: ['i', 'om', 'för'], e: 'Recurring habits use "på" + plural definite.' },
  { p: 'Det var tyst ___ mötet. (during)', a: 'under', d: ['på', 'om', 'före'], e: '"under" means "during".' },
  { p: 'Vi ses ___ jobbet. (after)', a: 'efter', d: ['före', 'om', 'i'], e: '"efter" = after.' },
  { p: 'Tvätta händerna ___ maten. (before)', a: 'före', d: ['efter', 'om', 'under'], e: '"före" before a noun = before.' },
  { p: 'Jag ska vila ___ en stund. (duration)', a: 'i', d: ['om', 'på', 'sedan'], e: 'Duration takes "i".' },
  { p: 'Filmen börjar ___ fem minuter. (from now)', a: 'om', d: ['i', 'på', 'för'], e: 'Future from now takes "om".' },
  { p: 'Hon föddes ___ april.', a: 'i', d: ['på', 'om', 'vid'], e: 'Months take "i".' },
  { p: 'För två veckor ___ var det varmt.', a: 'sedan', d: ['om', 'på', 'efter'], e: '"för ... sedan" = ago.' },
  { p: 'Han dricker kaffe ___ måndagar.', a: 'på', d: ['i', 'om', 'under'], e: 'Weekdays take "på".' },
  { p: 'Vi städade lägenheten ___ en timme. (completion)', a: 'på', d: ['i', 'om', 'sedan'], e: 'Completion time takes "på".' },
  { p: 'Jag bodde i Lund ___ tre år.', a: 'i', d: ['på', 'om', 'för'], e: 'Duration takes "i".' },
];

const PREP_PLACE_ITEMS = [
  { p: 'Vi bor ___ Göteborg.', a: 'i', d: ['på', 'vid', 'hos'], e: 'Cities take "i".' },
  { p: 'De semestrade ___ Gotland. (island)', a: 'på', d: ['i', 'hos', 'till'], e: 'Islands take "på".' },
  { p: 'Jag är ___ jobbet nu.', a: 'på', d: ['i', 'hos', 'vid'], e: '"på jobbet" is the fixed Swedish phrase.' },
  { p: 'Vi äter middag ___ Sara i kväll. (at her home)', a: 'hos', d: ['i', 'på', 'vid'], e: 'At a person\'s home/office takes "hos".' },
  { p: 'Boken ligger ___ bordet.', a: 'på', d: ['i', 'hos', 'från'], e: 'Surface takes "på".' },
  { p: 'Jag sitter ___ bussen.', a: 'på', d: ['i', 'hos', 'vid'], e: 'Public transport takes "på".' },
  { p: 'Hon är ___ skolan i dag.', a: 'i', d: ['på', 'hos', 'vid'], e: '"i skolan" uses "i".' },
  { p: 'Vi väntar ___ stationen. (right by)', a: 'vid', d: ['hos', 'från', 'i'], e: 'Proximity ("right next to") uses "vid".' },
  { p: 'Tåget åker ___ Malmö.', a: 'till', d: ['från', 'hos', 'i'], e: 'Movement toward a place uses "till".' },
  { p: 'Han kommer ___ Norge.', a: 'från', d: ['till', 'på', 'hos'], e: 'Origin uses "från".' },
  { p: 'Jag ska ___ tandläkaren.', a: 'till', d: ['på', 'i', 'vid'], e: 'Going to a person/place uses "till".' },
  { p: 'Jag sitter ___ tandläkaren nu.', a: 'hos', d: ['i', 'på', 'vid'], e: 'Being at a person/profession uses "hos".' },
  { p: 'Vi gick ___ bio i går.', a: 'på', d: ['i', 'hos', 'vid'], e: 'Public entertainment venues take "på".' },
  { p: 'Hon bor ___ Sverige.', a: 'i', d: ['på', 'vid', 'hos'], e: 'Countries take "i".' },
  { p: 'Nycklarna ligger ___ väskan.', a: 'i', d: ['på', 'hos', 'vid'], e: 'Inside an enclosed space takes "i".' },
  { p: 'Stugan ligger ___ havet. (by the sea)', a: 'vid', d: ['i', 'hos', 'från'], e: '"vid havet" = by the sea.' },
  { p: 'Vi äter ___ restaurang.', a: 'på', d: ['i', 'hos', 'vid'], e: 'Restaurants/cafés take "på".' },
];

const PREP_COMMON_ITEMS = [
  { p: 'Jag läser en bok ___ svensk historia. (about)', a: 'om', d: ['av', 'för', 'med'], e: 'Topic ("about") = "om".' },
  { p: 'Bordet är gjort ___ trä. (of material)', a: 'av', d: ['om', 'från', 'med'], e: 'Material ("made of") = "av".' },
  { p: 'Vill du ha kaffe ___ socker? (without)', a: 'utan', d: ['med', 'mot', 'av'], e: '"utan" = without.' },
  { p: 'Det här är ___ kallt. (too cold)', a: 'för', d: ['om', 'av', 'med'], e: '"för" before an adjective means "too".' },
  { p: 'Hunden sprang ___ parken. (through)', a: 'genom', d: ['mellan', 'utan', 'av'], e: '"genom" = through.' },
  { p: 'Banken ligger ___ bageriet och apoteket. (between)', a: 'mellan', d: ['genom', 'mot', 'om'], e: '"mellan" = between.' },
  { p: 'Boken skrevs ___ Selma Lagerlöf. (by)', a: 'av', d: ['för', 'med', 'om'], e: 'Passive agent = "av".' },
  { p: 'Var snäll ___ honom! (toward)', a: 'mot', d: ['om', 'av', 'utan'], e: '"snäll mot" = kind to/toward.' },
  { p: 'Jag kom ___ honom. (with him)', a: 'med', d: ['utan', 'av', 'genom'], e: '"med" = with.' },
  { p: 'En present ___ dig. (for)', a: 'för', d: ['av', 'om', 'genom'], e: '"för" / "till" can mark recipient/purpose.' },
  { p: 'Jag gick ut ___ jacka. (without)', a: 'utan', d: ['med', 'för', 'mot'], e: '"utan" = without.' },
  { p: 'Vi pratade ___ vädret. (about)', a: 'om', d: ['av', 'med', 'genom'], e: '"prata om" = talk about.' },
  { p: 'Vi åkte ___ tåg till Oslo. (by)', a: 'med', d: ['av', 'utan', 'mot'], e: '"åka med tåg" = go by train.' },
  { p: 'En ring ___ guld. (made of)', a: 'av', d: ['om', 'för', 'genom'], e: 'Material uses "av".' },
  { p: 'De promenerade ___ skogen. (through)', a: 'genom', d: ['mellan', 'utan', 'av'], e: '"genom" = through.' },
  { p: 'Laget spelade ___ Sverige. (against)', a: 'mot', d: ['med', 'av', 'om'], e: '"mot" = against / toward.' },
  { p: 'Butiken är öppen ___ nio och fem. (between)', a: 'mellan', d: ['genom', 'om', 'av'], e: '"mellan" = between two points.' },
];

const PREP_FIXED_ITEMS = [
  { p: 'Jag lyssnar ___ musik. (listen to)', a: 'på', d: ['i', 'för', 'av'], e: 'Fixed pair: "lyssna på".' },
  { p: 'Vi väntar ___ tåget. (wait for)', a: 'på', d: ['för', 'av', 'om'], e: 'Fixed pair: "vänta på".' },
  { p: 'Hon är intresserad ___ konst. (interested in)', a: 'av', d: ['i', 'på', 'för'], e: 'Fixed pair: "intresserad av".' },
  { p: 'Jag är rädd ___ hundar. (afraid of)', a: 'för', d: ['av', 'på', 'om'], e: 'Fixed pair: "rädd för".' },
  { p: 'Han är bra ___ matematik. (good at)', a: 'på', d: ['i', 'av', 'vid'], e: 'Fixed pair: "bra på".' },
  { p: 'Det beror ___ vädret. (depends on)', a: 'på', d: ['av', 'i', 'för'], e: 'Fixed pair: "bero på".' },
  { p: 'Jag tänker ___ dig. (think of)', a: 'på', d: ['av', 'om', 'för'], e: 'Fixed pair: "tänka på".' },
  { p: 'De tittar ___ teve. (watch TV)', a: 'på', d: ['vid', 'i', 'av'], e: 'Fixed pair: "titta på".' },
  { p: 'Jag är trött ___ regnet. (tired of)', a: 'på', d: ['av', 'för', 'om'], e: 'Fixed pair: "trött på".' },
  { p: 'Hon pratar ___ sin vän. (talks to)', a: 'med', d: ['till', 'av', 'på'], e: 'Fixed pair: "prata med någon".' },
  { p: 'Vi pratade ___ filmen. (talked about)', a: 'om', d: ['av', 'på', 'med'], e: 'Fixed pair: "prata om något".' },
  { p: 'Han är glad ___ presenten. (happy about)', a: 'över', d: ['för', 'på', 'av'], e: 'Fixed pair: "glad över".' },
  { p: 'Jag tror ___ dig. (believe in)', a: 'på', d: ['i', 'för', 'om'], e: 'Fixed pair: "tro på".' },
  { p: 'Hon skrattade ___ skämtet. (laughed at)', a: 'åt', d: ['på', 'vid', 'för'], e: 'Fixed pair: "skratta åt".' },
  { p: 'Vi tackar ___ hjälpen. (thank for)', a: 'för', d: ['om', 'på', 'av'], e: 'Fixed pair: "tacka för".' },
  { p: 'Han längtar ___ sommaren. (longs for)', a: 'efter', d: ['för', 'på', 'om'], e: 'Fixed pair: "längta efter".' },
  { p: 'Hon är gift ___ Erik. (married to)', a: 'med', d: ['till', 'av', 'för'], e: 'Fixed pair: "gift med".' },
];

const COORD_ITEMS = [
  { p: 'Jag läser ___ han lyssnar. (and)', a: 'och', d: ['men', 'eller', 'för'], e: '"och" joins equal elements.' },
  { p: 'Hon är trött, ___ hon jobbar ändå. (but)', a: 'men', d: ['och', 'så', 'eller'], e: '"men" expresses contrast.' },
  { p: 'Tar du kaffe ___ te? (or)', a: 'eller', d: ['och', 'men', 'så'], e: '"eller" offers a choice.' },
  { p: 'Han stannade hemma, ___ han mådde inte bra. (for/because, main-clause order)', a: 'för', d: ['eftersom', 'att', 'om'], e: '"för" keeps main-clause order ("mådde inte").' },
  { p: 'Det var kallt, ___ vi tog bussen. (so)', a: 'så', d: ['men', 'eller', 'för'], e: '"så" expresses result.' },
  { p: 'Hon talar ___ tyska ___ franska. (neither ... nor, first word)', a: 'varken', d: ['inte', 'både', 'antingen'], e: '"varken ... eller" = neither ... nor.' },
  { p: 'Vi äter ___ pasta ___ ris. (either ... or, first word)', a: 'antingen', d: ['varken', 'både', 'inte'], e: '"antingen ... eller" = either ... or.' },
  { p: 'Han pratar ___ svenska ___ engelska. (both ... and, first word)', a: 'både', d: ['varken', 'antingen', 'och'], e: '"både ... och" = both ... and.' },
  { p: 'Hon vill komma, ___ hon har inte tid.', a: 'men', d: ['eftersom', 'att', 'om'], e: 'Coordinating "men" keeps "har inte".' },
  { p: 'Vi köpte bröd ___ ost.', a: 'och', d: ['men', 'så', 'eller'], e: '"och" = and.' },
  { p: 'Det regnade, ___ jag tog paraplyet.', a: 'så', d: ['men', 'eller', 'för'], e: '"så" = so/therefore.' },
  { p: 'Ska vi gå ___ stanna?', a: 'eller', d: ['och', 'men', 'så'], e: '"eller" = or.' },
  { p: 'Jag dricker varken kaffe ___ te.', a: 'eller', d: ['och', 'men', 'så'], e: '"varken" always pairs with "eller".' },
  { p: 'Både Anna ___ Erik kommer.', a: 'och', d: ['eller', 'men', 'så'], e: '"både" always pairs with "och".' },
  { p: 'Antingen tar vi tåget ___ bussen.', a: 'eller', d: ['och', 'men', 'så'], e: '"antingen" always pairs with "eller".' },
  { p: 'Han gick hem, ___ han var inte frisk.', a: 'för', d: ['eftersom', 'fast', 'när'], e: 'Main-clause order "var inte" requires "för".' },
];

const SUBORD_ITEMS = [
  { p: 'Hon sa ___ hon inte kunde komma. (that)', a: 'att', d: ['om', 'för', 'och'], e: 'Statement clause uses "att".' },
  { p: 'Vi stannar hemma ___ det regnar. (because/since)', a: 'eftersom', d: ['för', 'men', 'så'], e: '"eftersom" starts a bisats.' },
  { p: 'Ring mig ___ du kommer hem. (when)', a: 'när', d: ['men', 'för', 'så'], e: '"när" = when (time subjunction).' },
  { p: 'Jag undrar ___ hon vill följa med. (if/whether)', a: 'om', d: ['att', 'för', 'när'], e: 'Indirect yes/no question uses "om".' },
  { p: 'Jag läser ___ jag väntar på bussen. (while)', a: 'medan', d: ['eftersom', 'innan', 'men'], e: '"medan" = while.' },
  { p: 'Tvätta händerna ___ du äter! (before + clause)', a: 'innan', d: ['före', 'efter', 'för'], e: 'Before a clause (S + V), use "innan".' },
  { p: 'Vi går ut ___ om det blåser. (even though)', a: 'även', d: ['trots', 'eftersom', 'innan'], e: '"även om" = even though.' },
  { p: 'Han kom ___ att han var sjuk. (despite the fact that)', a: 'trots', d: ['även', 'eftersom', 'medan'], e: '"trots att" = despite the fact that.' },
  { p: 'Hon log ___ hon inte förstod. (although)', a: 'fast', d: ['men', 'och', 'så'], e: '"fast" / "fastän" = although.' },
  { p: 'Jag väntar ___ bussen kommer. (until)', a: 'tills', d: ['sedan', 'innan', 'medan'], e: '"tills" = until.' },
  { p: 'Vi har bott här ___ vi flyttade från Oslo. (since)', a: 'sedan', d: ['tills', 'innan', 'om'], e: '"sedan" (time) = since.' },
  { p: '___ det inte regnar går vi ut. (Since)', a: 'Eftersom', d: ['För', 'Men', 'Så'], e: 'Use "Eftersom" at the start of a sentence.' },
  { p: 'Hon gick hem ___ att hon var trött. (because)', a: 'därför', d: ['eftersom', 'trots', 'även'], e: '"därför att" = because.' },
  { p: '___ du har tid kan vi fika. (If)', a: 'Om', d: ['Att', 'Fast', 'Men'], e: '"Om" = if (condition).' },
  { p: 'Ta med en jacka ___ det blir kallt. (in case)', a: 'ifall', d: ['trots', 'medan', 'innan'], e: '"ifall" = in case / if.' },
  { p: 'Hon stannade ___ solen gick ner. (until)', a: 'tills', d: ['eftersom', 'för', 'men'], e: '"tills" = until.' },
];

const V2_FRONTS = [
  { f: 'I dag', v: 'jobbar', s: 'jag', rest: 'hemma' },
  { f: 'I morgon', v: 'reser', s: 'vi', rest: 'till Lund' },
  { f: 'På fredag', v: 'har', s: 'hon', rest: 'ett möte' },
  { f: 'Nästa vecka', v: 'börjar', s: 'kursen', rest: 'klockan nio' },
  { f: 'På vintern', v: 'är', s: 'det', rest: 'mörkt' },
  { f: 'I går', v: 'köpte', s: 'han', rest: 'en ny bil' },
  { f: 'Hemma', v: 'dricker', s: 'jag', rest: 'gärna te' },
  { f: 'I Sverige', v: 'talar', s: 'man', rest: 'svenska' },
  { f: 'Den boken', v: 'gillar', s: 'jag', rest: 'verkligen' },
  { f: 'Klockan fem', v: 'stänger', s: 'butiken', rest: 'dörren' },
  { f: 'Om det regnar', v: 'stannar', s: 'vi', rest: 'inne' },
  { f: 'När han kommer', v: 'äter', s: 'vi', rest: 'middag' },
  { f: 'För två år sedan', v: 'bodde', s: 'hon', rest: 'i Malmö' },
  { f: 'Efter jobbet', v: 'tränar', s: 'jag', rest: 'på gym' },
  { f: 'På sommaren', v: 'badar', s: 'barnen', rest: 'i sjön' },
  { f: 'Nu', v: 'börjar', s: 'filmen', rest: 'snart' },
  { f: 'Tyvärr', v: 'kan', s: 'jag', rest: 'inte komma' },
];

export function buildGroup2() {
  const topics = {};
  const moduleExams = {};

  // ── 5. ADVERBS ──────────────────────────────────────────────────────────
  topics['adv-types'] = expandPatterns('adv-types', PLACE_ADV, [
    (p) => ({
      prompt: `Choose the directional (movement TO) form of "${p.en}" ("${p.loc}"):`,
      correct: p.dir,
      distractors: [p.loc, p.from, 'där'].filter((x) => x !== p.dir),
      explanation: `Static: "${p.loc}" · Movement TO: "${p.dir}" · Movement FROM: "${p.from}".`,
    }),
    (p) => ({
      prompt: `Choose the origin (movement FROM) form of "${p.en}":`,
      correct: p.from,
      distractors: [p.loc, p.dir, 'här'].filter((x) => x !== p.from),
      explanation: `The "-ifrån" suffix expresses origin: "${p.from}".`,
    }),
    (p) => ({
      prompt: `Choose the static location form (NO movement) for "${p.en}":`,
      correct: p.loc,
      distractors: [p.dir, p.from, 'dit'].filter((x) => x !== p.loc),
      explanation: `Static location uses "${p.loc}".`,
    }),
    (p) => ({
      prompt: `Complete with movement verb "gå": "Vi ska gå ___ nu." (${p.en})`,
      correct: p.dir,
      distractors: [p.loc, p.from, 'var'].filter((x) => x !== p.dir),
      explanation: `Motion verbs take the directional form "${p.dir}".`,
    }),
    (p) => ({
      prompt: `Complete with static verb "är": "Hon är ___ just nu." (${p.en})`,
      correct: p.loc,
      distractors: [p.dir, p.from, 'vart'].filter((x) => x !== p.loc),
      explanation: `Static "är" requires "${p.loc}".`,
    }),
    (p) => ({
      prompt: `Complete with origin: "Han åker ___ klockan åtta." (from ${p.en})`,
      correct: p.from,
      distractors: [p.dir, p.loc, 'hit'].filter((x) => x !== p.from),
      explanation: `Use "${p.from}" for "from ${p.en}".`,
    }),
    (p) => ({
      prompt: `Pick the right triple (static / TO / FROM) for "${p.en}":`,
      correct: `${p.loc} / ${p.dir} / ${p.from}`,
      distractors: [`${p.dir} / ${p.loc} / ${p.from}`, `${p.loc} / ${p.from} / ${p.dir}`, `${p.from} / ${p.dir} / ${p.loc}`],
      explanation: `Remember the triad: ${p.loc} (at) · ${p.dir} (to) · ${p.from} (from).`,
    }),
  ], 50);

  topics['adv-vs-adj'] = expandPatterns('adv-vs-adj', ADV_ADJ_PAIRS, [
    (x) => ({
      prompt: `Choose the ADVERB form to describe the verb: "De ${x.verb} ___." (${x.en})`,
      correct: x.adv,
      distractors: [`${x.adj}a`, x.adj === x.adv ? `${x.adj}t` : x.adj, `${x.adv}a`, `${x.adj}en`].filter((d) => d !== x.adv),
      explanation: `Manner adverbs modify the verb and take the invariable "-t" form: "${x.adv}".`,
    }),
    (x) => ({
      prompt: `Adverb or adjective? In "Hon ${x.verb} ${x.adv}", what does "${x.adv}" modify?`,
      correct: `The verb "${x.verb}" (manner adverb)`,
      distractors: ['The subject "Hon" (adjective)', 'A plural noun', 'A preposition'],
      explanation: `Because it explains HOW she performs "${x.verb}", it is an adverb.`,
    }),
    (x) => ({
      prompt: `Pick the correct sentence with plural subject "Barnen":`,
      correct: `Barnen ${x.verb} ${x.adv}.`,
      distractors: [`Barnen ${x.verb} ${x.adj}a.`, `Barnen ${x.verb} ${x.adj}en.`, `Barnen ${x.verb} ${x.adv}a.`],
      explanation: `Never pluralize an adverb to match a plural subject.`,
    }),
  ], 50);

  topics['adv-common'] = expandPatterns('adv-common', COMMON_ADVS, [
    (x) => ({
      prompt: `Complete with the adverb meaning "${x.en}": "${x.sent}"`,
      correct: x.w,
      distractors: COMMON_ADVS.map((o) => o.w).filter((w) => w !== x.w),
      explanation: `"${x.w}" means "${x.en}".`,
    }),
    (x) => ({
      prompt: `What does the Swedish adverb "${x.w}" mean?`,
      correct: x.en,
      distractors: COMMON_ADVS.map((o) => o.en).filter((e) => e !== x.en),
      explanation: `"${x.w}" = ${x.en}.`,
    }),
    (x) => ({
      prompt: `Which sentence correctly uses "${x.w}" (${x.en})?`,
      correct: x.sent.replace('___', x.w),
      distractors: [
        x.sent.replace('___', x.w === 'aldrig' ? 'alltid' : 'aldrig'),
        `${x.w} ${x.sent.replace('___ ', '').toLowerCase()}`,
        x.sent.replace('___', ''),
      ],
      explanation: `Natural sentence: "${x.sent.replace('___', x.w)}"`,
    }),
  ], 50);

  topics['adv-sentence'] = expandPatterns('adv-sentence', SATSADV_SENTENCES, [
    (x) => ({
      prompt: `Choose the correct MAIN CLAUSE order (${x.subj}, ${x.v}, ${x.adv}):`,
      correct: `${x.subj[0].toUpperCase()}${x.subj.slice(1)} ${x.v} ${x.adv} ${x.rest}.`,
      distractors: [
        `${x.subj[0].toUpperCase()}${x.subj.slice(1)} ${x.adv} ${x.v} ${x.rest}.`,
        `${x.adv[0].toUpperCase()}${x.adv.slice(1)} ${x.subj} ${x.v} ${x.rest}.`,
        `${x.subj[0].toUpperCase()}${x.subj.slice(1)} ${x.v} ${x.rest} ${x.adv}.`,
      ],
      explanation: `In a main clause, sentence adverb "${x.adv}" goes right AFTER the finite verb "${x.v}".`,
    }),
    (x) => ({
      prompt: `Choose the correct SUBORDINATE CLAUSE (BIFF) order: "Jag vet att ___."`,
      correct: `${x.subj} ${x.adv} ${x.v} ${x.rest}`,
      distractors: [
        `${x.subj} ${x.v} ${x.adv} ${x.rest}`,
        `${x.adv} ${x.subj} ${x.v} ${x.rest}`,
        `${x.v} ${x.subj} ${x.adv} ${x.rest}`,
      ],
      explanation: `BIFF rule: in a bisats, "${x.adv}" comes BEFORE the finite verb "${x.v}".`,
    }),
    (x) => ({
      prompt: `In "...eftersom ${x.subj} ___ ${x.rest}", place "${x.adv}" and "${x.v}":`,
      correct: `${x.adv} ${x.v}`,
      distractors: [`${x.v} ${x.adv}`, `${x.v} inte`, `${x.adv} inte`].filter((d) => d !== `${x.adv} ${x.v}`),
      explanation: `Inside a bisats, sentence adverbs precede the finite verb.`,
    }),
    (x) => ({
      prompt: `Complete the inverted main clause starting with "I dag" (${x.subj}, ${x.v}, ${x.adv}):`,
      correct: `I dag ${x.v} ${x.subj} ${x.adv} ${x.rest}.`,
      distractors: [
        `I dag ${x.subj} ${x.v} ${x.adv} ${x.rest}.`,
        `I dag ${x.v} ${x.adv} ${x.subj} ${x.rest}.`,
        `I dag ${x.adv} ${x.v} ${x.subj} ${x.rest}.`,
      ],
      explanation: `In an inverted main clause, place "${x.adv}" after the subject.`,
    }),
  ], 50);

  moduleExams['cat-adverbs'] = finalizeBank([
    ...PLACE_ADV.slice(0, 8).map((p) => makeMcq({ topicId: 'adv-types', prompt: `Choose the directional form for "${p.en}": "Kom ___!"`, correct: p.dir, distractors: [p.loc, p.from, 'var'], explanation: `Motion verbs use "${p.dir}", static uses "${p.loc}".` })),
    ...ADV_ADJ_PAIRS.slice(0, 8).map((x) => makeMcq({ topicId: 'adv-vs-adj', prompt: `Correct adverb form: "Barnen ${x.verb} ___." (${x.en})`, correct: x.adv, distractors: [`${x.adj}a`, x.adj === x.adv ? `${x.adj}t` : x.adj, `${x.adv}a`].filter((d) => d !== x.adv), explanation: `Adverbs never pluralize: "${x.adv}".` })),
    ...SATSADV_SENTENCES.slice(0, 8).map((x) => makeMcq({ topicId: 'adv-sentence', prompt: `BIFF order: "Hon sa att ${x.subj} ___ ${x.rest}." (${x.adv} / ${x.v})`, correct: `${x.adv} ${x.v}`, distractors: [`${x.v} ${x.adv}`, `inte ${x.subj}`, `${x.v} inte ${x.adv}`], explanation: `In a bisats, sentence adverb "${x.adv}" precedes "${x.v}".` })),
    makeMcq({ topicId: 'adv-common', prompt: 'Which word means "as we both know"?', correct: 'ju', distractors: ['nog', 'väl', 'gärna'], explanation: '"ju" appeals to shared knowledge.' }),
    makeMcq({ topicId: 'adv-common', prompt: 'Which word politely means "gladly / would love to"?', correct: 'gärna', distractors: ['sällan', 'tyvärr', 'nyss'], explanation: '"Ja, gärna!" is the warm Swedish acceptance.' }),
    makeMcq({ topicId: 'adv-common', prompt: 'Contrast "still" vs "yet": "Jag är inte klar ___."', correct: 'än', distractors: ['fortfarande', 'redan', 'alltid'], explanation: 'Use "än/ännu" in negative sentences for "yet".' }),
    makeMcq({ topicId: 'adv-common', prompt: 'Contrast "still" vs "yet": "Hon bor ___ i Lund."', correct: 'fortfarande', distractors: ['än', 'nyss', 'sällan'], explanation: '"fortfarande" = still (continuing state).' }),
    makeMcq({ topicId: 'adv-vs-adj', prompt: 'How do you say "She speaks Swedish well"?', correct: 'Hon talar svenska bra.', distractors: ['Hon talar svenska brat.', 'Hon talar svenska gott.', 'Hon talar svenska god.'], explanation: '"bra" is both adjective (good) and adverb (well).' }),
    makeMcq({ topicId: 'adv-types', prompt: 'Which question asks "Where are you going (TO)?"', correct: 'Vart ska du gå?', distractors: ['Var ska du gå?', 'Varifrån ska du gå?', 'Där ska du gå?'], explanation: 'Use "vart" with motion verbs.' }),
    makeMcq({ topicId: 'adv-common', prompt: 'What does "nog" usually add in "Det blir nog bra"?', correct: 'probably / I suppose', distractors: ['never', 'already', 'always'], explanation: '"nog" softens a statement into a gentle guess.' }),
    makeMcq({ topicId: 'adv-types', prompt: 'Static vs direction: "Jag är ___ nu." (at home)', correct: 'hemma', distractors: ['hem', 'hemifrån', 'hit'], explanation: 'Static "är" pairs with "hemma".' }),
    makeMcq({ topicId: 'adv-sentence', prompt: 'Where does "ofta" sit in "Hon går på gym"?', correct: 'Right after "går"', distractors: ['Before "Hon"', 'At the very end', 'After "gym"'], explanation: 'Main-clause sentence adverbs sit right after the finite verb.' }),
  ], { prefix: 'cat-adverbs-exam', topicId: 'cat-adverbs', targetCount: 30 });

  // ── 6. PREPOSITIONS ─────────────────────────────────────────────────────
  topics['prep-time'] = expandPatterns('prep-time', PREP_TIME_ITEMS, [
    (x) => ({ prompt: `Choose the right time preposition: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the time expression: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which preposition fits accurately? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['prep-place'] = expandPatterns('prep-place', PREP_PLACE_ITEMS, [
    (x) => ({ prompt: `Choose the right place preposition: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the location phrase: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the natural Swedish preposition: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['prep-common'] = expandPatterns('prep-common', PREP_COMMON_ITEMS, [
    (x) => ({ prompt: `Choose the right preposition: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the phrase: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the accurate Swedish preposition: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['prep-fixed'] = expandPatterns('prep-fixed', PREP_FIXED_ITEMS, [
    (x) => ({ prompt: `Complete the fixed combination: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which preposition belongs to this verb/adjective? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the natural Swedish pairing: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  moduleExams['cat-prepositions'] = finalizeBank([
    ...PREP_TIME_ITEMS.slice(0, 8).map((x) => makeMcq({ topicId: 'prep-time', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...PREP_PLACE_ITEMS.slice(0, 8).map((x) => makeMcq({ topicId: 'prep-place', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...PREP_COMMON_ITEMS.slice(0, 7).map((x) => makeMcq({ topicId: 'prep-common', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...PREP_FIXED_ITEMS.slice(0, 7).map((x) => makeMcq({ topicId: 'prep-fixed', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
  ], { prefix: 'cat-prepositions-exam', topicId: 'cat-prepositions', targetCount: 30 });

  // ── 7. CONJUNCTIONS ─────────────────────────────────────────────────────
  topics['conj-coordinating'] = expandPatterns('conj-coordinating', COORD_ITEMS, [
    (x) => ({ prompt: `Choose the coordinating conjunction: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the sentence: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which word connects these equal parts? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the right Swedish connector: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['conj-subordinating'] = expandPatterns('conj-subordinating', SUBORD_ITEMS, [
    (x) => ({ prompt: `Choose the subordinating conjunction: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the subordinate clause: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which subjunction fits best? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the right word to start this bisats: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  const CLAUSE_PAIRS = [
    { sub: 'eftersom', s: 'hon', adv: 'inte', v: 'mår', rest: 'bra' },
    { sub: 'att', s: 'han', adv: 'alltid', v: 'kommer', rest: 'sent' },
    { sub: 'om', s: 'du', adv: 'inte', v: 'har', rest: 'tid' },
    { sub: 'när', s: 'vi', adv: 'ofta', v: 'cyklar', rest: 'hem' },
    { sub: 'fast', s: 'de', adv: 'inte', v: 'förstod', rest: 'allt' },
    { sub: 'medan', s: 'jag', adv: 'aldrig', v: 'tittar', rest: 'på teve' },
    { sub: 'att', s: 'vi', adv: 'redan', v: 'har', rest: 'ätit' },
    { sub: 'eftersom', s: 'bussen', adv: 'inte', v: 'kom', rest: 'i tid' },
    { sub: 'som', s: 'jag', adv: 'verkligen', v: 'gillar', rest: 'mycket' },
    { sub: 'att', s: 'hon', adv: 'sällan', v: 'dricker', rest: 'kaffe' },
  ];
  topics['conj-bisats-huvudsats'] = expandPatterns('conj-bisats-huvudsats', CLAUSE_PAIRS, [
    (x) => ({
      prompt: `Which clause correctly follows BISATS (BIFF) order?`,
      correct: `${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}`,
      distractors: [
        `${x.sub} ${x.s} ${x.v} ${x.adv} ${x.rest}`,
        `${x.sub} ${x.v} ${x.s} ${x.adv} ${x.rest}`,
        `${x.sub} ${x.adv} ${x.s} ${x.v} ${x.rest}`,
      ],
      explanation: `Subordinate clauses (after "${x.sub}") put "${x.adv}" BEFORE the finite verb "${x.v}".`,
    }),
    (x) => ({
      prompt: `Which clause is a valid HUVUDSATS (main clause)?`,
      correct: `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.adv} ${x.rest}.`,
      distractors: [
        `${x.sub[0].toUpperCase()}${x.sub.slice(1)} ${x.s} ${x.adv} ${x.v} ${x.rest}.`,
        `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.adv} ${x.v} ${x.rest}.`,
        `${x.adv[0].toUpperCase()}${x.adv.slice(1)} ${x.s} ${x.v} ${x.rest}.`,
      ],
      explanation: `A main clause stands alone and puts "${x.adv}" AFTER the finite verb "${x.v}".`,
    }),
    (x) => ({
      prompt: `Is "${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}" a huvudsats or a bisats?`,
      correct: 'Bisats (dependent subordinate clause)',
      distractors: ['Huvudsats (independent main clause)', 'Imperative command', 'Coordinated phrase'],
      explanation: `Introduced by "${x.sub}", it cannot stand alone and follows BIFF.`,
    }),
    (x) => ({
      prompt: `Spot the right word order inside the "${x.sub}"-clause:`,
      correct: `${x.s} ${x.adv} ${x.v}`,
      distractors: [`${x.s} ${x.v} ${x.adv}`, `${x.v} ${x.s} ${x.adv}`, `${x.adv} ${x.v} ${x.s}`],
      explanation: `BIFF: Subject → Sentence adverb → Finite verb.`,
    }),
    (x) => ({
      prompt: `What happens if you put "${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}" FIRST in a sentence?`,
      correct: 'The main clause after the comma inverts (Verb before Subject).',
      distractors: ['The bisats switches to V2.', 'Nothing changes.', 'You must drop the comma and subject.'],
      explanation: `A fronted bisats occupies slot 1, triggering V2 inversion in the main clause.`,
    }),
  ], 50);

  moduleExams['cat-conjunctions'] = finalizeBank([
    ...COORD_ITEMS.slice(0, 10).map((x) => makeMcq({ topicId: 'conj-coordinating', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...SUBORD_ITEMS.slice(0, 10).map((x) => makeMcq({ topicId: 'conj-subordinating', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...CLAUSE_PAIRS.slice(0, 10).map((x) => makeMcq({ topicId: 'conj-bisats-huvudsats', prompt: `Choose the right word order after "${x.sub}":`, correct: `${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}`, distractors: [`${x.sub} ${x.s} ${x.v} ${x.adv} ${x.rest}`, `${x.sub} ${x.v} ${x.s} ${x.adv} ${x.rest}`, `${x.sub} ${x.adv} ${x.v} ${x.s} ${x.rest}`], explanation: `Subjunction "${x.sub}" triggers BIFF order.` })),
  ], { prefix: 'cat-conjunctions-exam', topicId: 'cat-conjunctions', targetCount: 30 });

  // ── 8. WORD ORDER ───────────────────────────────────────────────────────
  topics['wo-v2'] = expandPatterns('wo-v2', V2_FRONTS, [
    (x) => ({
      prompt: `Which sentence obeys the Swedish V2 rule starting with "${x.f}"?`,
      correct: `${x.f} ${x.v} ${x.s} ${x.rest}.`,
      distractors: [
        `${x.f} ${x.s} ${x.v} ${x.rest}.`,
        `${x.f} ${x.s} ${x.rest} ${x.v}.`,
        `${x.v} ${x.f} ${x.s} ${x.rest}.`,
      ],
      explanation: `Slot 1 = "${x.f}", Slot 2 = finite verb "${x.v}", Slot 3 = subject "${x.s}".`,
    }),
    (x) => ({
      prompt: `Fill in slots 2 and 3 after "${x.f}": "${x.f} ___ ${x.rest}."`,
      correct: `${x.v} ${x.s}`,
      distractors: [`${x.s} ${x.v}`, `${x.v} inte`, `${x.s} inte`].filter((d) => d !== `${x.v} ${x.s}`),
      explanation: `V2 keeps the finite verb "${x.v}" in slot 2 before subject "${x.s}".`,
    }),
    (x) => ({
      prompt: `What fills slot 1 (Fundament) in "${x.f} ${x.v} ${x.s} ${x.rest}."?`,
      correct: x.f,
      distractors: [x.v, x.s, x.rest],
      explanation: `Slot 1 can be a multi-word phrase or an entire subordinate clause.`,
    }),
  ], 50);

  topics['wo-subordinate'] = expandPatterns('wo-subordinate', CLAUSE_PAIRS, [
    (x) => ({
      prompt: `Pick the correct BIFF order inside "${x.sub} ...":`,
      correct: `${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}`,
      distractors: [
        `${x.sub} ${x.s} ${x.v} ${x.adv} ${x.rest}`,
        `${x.sub} ${x.v} ${x.s} ${x.adv} ${x.rest}`,
        `${x.sub} ${x.adv} ${x.s} ${x.v} ${x.rest}`,
      ],
      explanation: `BIFF: i Bisats kommer Inte/satsadverbial Före Finita verbet.`,
    }),
    (x) => ({
      prompt: `Reorder inside the bisats "${x.sub} ${x.s} [${x.v} / ${x.adv}] ${x.rest}":`,
      correct: `${x.adv} ${x.v}`,
      distractors: [`${x.v} ${x.adv}`, `${x.adv} ${x.s}`, `${x.v} ${x.s}`],
      explanation: `Sentence adverb "${x.adv}" goes before "${x.v}".`,
    }),
    (x) => ({
      prompt: `Complete the sentence: "Jag vet ${x.sub} ${x.s} ___ ${x.rest}."`,
      correct: `${x.adv} ${x.v}`,
      distractors: [`${x.v} ${x.adv}`, `inte ${x.s}`, `${x.s} ${x.v}`],
      explanation: `Apply BIFF in every embedded "${x.sub}"-clause.`,
    }),
    (x) => ({
      prompt: `Which word comes immediately before "${x.v}" in "${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}"?`,
      correct: x.adv,
      distractors: [x.sub, x.rest, 'och'],
      explanation: `Sentence adverbs sit directly before the finite verb in a bisats.`,
    }),
    (x) => ({
      prompt: `Spot the grammatical mistake if someone writes "${x.sub} ${x.s} ${x.v} ${x.adv} ${x.rest}":`,
      correct: `"${x.adv}" should be placed BEFORE "${x.v}".`,
      distractors: [`"${x.s}" should be after "${x.v}".`, `"${x.sub}" should be dropped.`, `"${x.rest}" must come first.`],
      explanation: `Subordinate clauses follow BIFF, not main-clause V2 order.`,
    }),
  ], 50);

  const INTE_ITEMS = [
    { s: 'jag', v: 'förstår', o: '' }, { s: 'hon', v: 'dricker', o: 'mjölk' },
    { s: 'han', v: 'äter', o: 'fisk' }, { s: 'vi', v: 'kommer', o: 'i dag' },
    { s: 'de', v: 'vill', o: 'stanna' }, { s: 'du', v: 'har', o: 'tid' },
    { s: 'jag', v: 'vet', o: 'svaret' }, { s: 'hon', v: 'sover', o: 'bra' },
    { s: 'han', v: 'jobbar', o: 'i kväll' }, { s: 'vi', v: 'hinner', o: 'nu' },
  ];
  topics['wo-inte'] = expandPatterns('wo-inte', INTE_ITEMS, [
    (x) => ({
      prompt: `Straight main clause with "inte" (${x.s}, ${x.v}):`,
      correct: `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} inte${x.o ? ` ${x.o}` : ''}.`,
      distractors: [
        `${x.s[0].toUpperCase()}${x.s.slice(1)} inte ${x.v}${x.o ? ` ${x.o}` : ''}.`,
        `${x.s[0].toUpperCase()}${x.s.slice(1)} gör inte ${x.v}${x.o ? ` ${x.o}` : ''}.`,
        `Inte ${x.s} ${x.v}${x.o ? ` ${x.o}` : ''}.`,
      ],
      explanation: `Straight main clause: Subject + Verb + inte.`,
    }),
    (x) => ({
      prompt: `Yes/No negative question (${x.s}, ${x.v}):`,
      correct: `${x.v[0].toUpperCase()}${x.v.slice(1)} ${x.s} inte${x.o ? ` ${x.o}` : ''}?`,
      distractors: [
        `${x.v[0].toUpperCase()}${x.v.slice(1)} inte ${x.s}${x.o ? ` ${x.o}` : ''}?`,
        `Inte ${x.v} ${x.s}${x.o ? ` ${x.o}` : ''}?`,
        `${x.s[0].toUpperCase()}${x.s.slice(1)} inte ${x.v}${x.o ? ` ${x.o}` : ''}?`,
      ],
      explanation: `Yes/No question: Verb + Subject + inte.`,
    }),
    (x) => ({
      prompt: `Inverted main clause starting with "I dag" (${x.s}, ${x.v}):`,
      correct: `I dag ${x.v} ${x.s} inte${x.o ? ` ${x.o}` : ''}.`,
      distractors: [
        `I dag ${x.s} ${x.v} inte${x.o ? ` ${x.o}` : ''}.`,
        `I dag ${x.v} inte ${x.s}${x.o ? ` ${x.o}` : ''}.`,
        `I dag inte ${x.v} ${x.s}${x.o ? ` ${x.o}` : ''}.`,
      ],
      explanation: `Inverted main clause: Slot 1 + Verb + Subject + inte.`,
    }),
    (x) => ({
      prompt: `Subordinate clause with "att" (${x.s}, ${x.v}):`,
      correct: `att ${x.s} inte ${x.v}${x.o ? ` ${x.o}` : ''}`,
      distractors: [
        `att ${x.s} ${x.v} inte${x.o ? ` ${x.o}` : ''}`,
        `att inte ${x.s} ${x.v}${x.o ? ` ${x.o}` : ''}`,
        `att ${x.v} ${x.s} inte${x.o ? ` ${x.o}` : ''}`,
      ],
      explanation: `BIFF: "inte" goes before the finite verb "${x.v}".`,
    }),
    (x) => ({
      prompt: `With object shift ("den"): "Jag gillar ___."`,
      correct: 'den inte',
      distractors: ['inte den', 'gillar den', 'inte det'],
      explanation: `Unstressed object pronouns in simple-tense main clauses shift before "inte": "Jag gillar den inte".`,
    }),
    (x) => ({
      prompt: `Choose the right negative main clause starting with "På måndag" (${x.s}, ${x.v}):`,
      correct: `På måndag ${x.v} ${x.s} inte${x.o ? ` ${x.o}` : ''}.`,
      distractors: [
        `På måndag ${x.s} ${x.v} inte${x.o ? ` ${x.o}` : ''}.`,
        `På måndag ${x.v} inte ${x.s}${x.o ? ` ${x.o}` : ''}.`,
        `På måndag inte ${x.v} ${x.s}${x.o ? ` ${x.o}` : ''}.`,
      ],
      explanation: `After a fronted time expression, place "inte" right after subject "${x.s}".`,
    }),
    (x) => ({
      prompt: `Choose the right "eftersom"-clause with "inte" (${x.s}, ${x.v}):`,
      correct: `eftersom ${x.s} inte ${x.v}${x.o ? ` ${x.o}` : ''}`,
      distractors: [
        `eftersom ${x.s} ${x.v} inte${x.o ? ` ${x.o}` : ''}`,
        `eftersom inte ${x.s} ${x.v}${x.o ? ` ${x.o}` : ''}`,
        `eftersom ${x.v} ${x.s} inte${x.o ? ` ${x.o}` : ''}`,
      ],
      explanation: `Inside an "eftersom"-bisats, "inte" precedes the finite verb "${x.v}".`,
    }),
  ], 50);

  const PT_ITEMS = [
    { sv: 'Vi åt middag', place: 'på ett kafé', time: 'i går' },
    { sv: 'Hon jobbar', place: 'hemma', time: 'på fredagar' },
    { sv: 'Han springer', place: 'i parken', time: 'varje morgon' },
    { sv: 'De bodde', place: 'i Uppsala', time: 'förra året' },
    { sv: 'Vi träffades', place: 'vid stationen', time: 'klockan fem' },
    { sv: 'Barnen leker', place: 'ute', time: 'på eftermiddagen' },
    { sv: 'Jag pluggar', place: 'på biblioteket', time: 'i kväll' },
    { sv: 'Hon simmar', place: 'i havet', time: 'på sommaren' },
    { sv: 'Vi fikar', place: 'i stan', time: 'på lördagar' },
    { sv: 'Han sover', place: 'på soffan', time: 'i natt' },
  ];
  topics['wo-adverbs'] = expandPatterns('wo-adverbs', PT_ITEMS, [
    (x) => ({
      prompt: `Choose the natural Place → Time end order:`,
      correct: `${x.sv} ${x.place} ${x.time}.`,
      distractors: [
        `${x.sv} ${x.time} ${x.place}.`,
        `${x.time} ${x.sv} ${x.place}.`,
        `${x.place} ${x.sv} ${x.time}.`,
      ],
      explanation: `At the end of a clause, Swedish prefers Place ("${x.place}") before Time ("${x.time}").`,
    }),
    (x) => ({
      prompt: `Spot the right sentence when fronting Time ("${x.time}"):`,
      correct: `${x.time[0].toUpperCase()}${x.time.slice(1)} ${x.sv.split(' ')[1]} ${x.sv.split(' ')[0].toLowerCase()} ${x.sv.split(' ').slice(2).join(' ')} ${x.place}.`.replace(/\s+/g, ' ').replace(' .', '.'),
      distractors: [
        `${x.time[0].toUpperCase()}${x.time.slice(1)} ${x.sv} ${x.place}.`,
        `${x.sv} ${x.time} ${x.place}.`,
        `${x.place[0].toUpperCase()}${x.place.slice(1)} ${x.sv} ${x.time}.`,
      ],
      explanation: `Fronting time triggers V2 inversion (verb before subject).`,
    }),
    (x) => ({
      prompt: `Where should "${x.place}" go relative to "${x.time}" at the end of a clause?`,
      correct: `Before "${x.time}" (Place → Time)`,
      distractors: [`After "${x.time}" (Time → Place)`, 'Before the finite verb', 'Inside the subject'],
      explanation: `Standard end-zone order is Manner → Place → Time.`,
    }),
    (x) => ({
      prompt: `Where do short sentence adverbs like "ofta / alltid" belong in "${x.sv} ${x.place} ${x.time}"?`,
      correct: `Right after "${x.sv.split(' ')[1]}" (middle slot 4)`,
      distractors: [`Right after "${x.time}"`, `Before "${x.sv.split(' ')[0]}"`, `Between "${x.place}" and "${x.time}"`],
      explanation: `Sentence adverbs sit in slot 4, right after the finite verb.`,
    }),
    (x) => ({
      prompt: `Which end-zone order is most natural?`,
      correct: `${x.place} ${x.time}`,
      distractors: [`${x.time} ${x.place}`, `inte ${x.time}`, `${x.time} inte`],
      explanation: `Place before Time sounds natural in Swedish.`,
    }),
  ], 50);

  const INV_ITEMS = [
    { q: 'Bor du i Uppsala?', s: 'du', v: 'bor', rest: 'i Uppsala' },
    { q: 'Gillar hon kaffe?', s: 'hon', v: 'gillar', rest: 'kaffe' },
    { q: 'Kommer de i kväll?', s: 'de', v: 'kommer', rest: 'i kväll' },
    { q: 'Pratar ni svenska?', s: 'ni', v: 'pratar', rest: 'svenska' },
    { q: 'Har han tid?', s: 'han', v: 'har', rest: 'tid' },
    { q: 'Läser du boken?', s: 'du', v: 'läser', rest: 'boken' },
    { q: 'Tycker vi om den?', s: 'vi', v: 'tycker', rest: 'om den' },
    { q: 'Åker bussen snart?', s: 'bussen', v: 'åker', rest: 'snart' },
    { q: 'Sover barnet nu?', s: 'barnet', v: 'sover', rest: 'nu' },
    { q: 'Jobbar Sara hemma?', s: 'Sara', v: 'jobbar', rest: 'hemma' },
  ];
  topics['wo-inversion'] = expandPatterns('wo-inversion', INV_ITEMS, [
    (x) => ({
      prompt: `Turn "${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.rest}." into a yes/no question:`,
      correct: x.q,
      distractors: [
        `Gör ${x.s} ${x.v} ${x.rest}?`,
        `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.rest}?`,
        `Om ${x.s} ${x.v} ${x.rest}?`,
      ],
      explanation: `Swedish yes/no questions invert Verb before Subject with no "do"-support.`,
    }),
    (x) => ({
      prompt: `Choose the right direct wh-question order with "Varför":`,
      correct: `Varför ${x.v} ${x.s} ${x.rest}?`,
      distractors: [
        `Varför ${x.s} ${x.v} ${x.rest}?`,
        `Varför gör ${x.s} ${x.v} ${x.rest}?`,
        `${x.v[0].toUpperCase()}${x.v.slice(1)} varför ${x.s} ${x.rest}?`,
      ],
      explanation: `Direct wh-questions follow V2: Question word + Verb + Subject.`,
    }),
    (x) => ({
      prompt: `Choose the right INDIRECT question order ("Jag undrar om ..."):`,
      correct: `Jag undrar om ${x.s} ${x.v} ${x.rest}.`,
      distractors: [
        `Jag undrar om ${x.v} ${x.s} ${x.rest}.`,
        `Jag undrar ${x.v} ${x.s} ${x.rest}.`,
        `Jag undrar att ${x.v} ${x.s} ${x.rest}.`,
      ],
      explanation: `Indirect questions are subordinate clauses — NO inversion.`,
    }),
    (x) => ({
      prompt: `Which verb-first conditional replaces "Om ${x.s} ${x.v} ${x.rest}"?`,
      correct: `${x.v[0].toUpperCase()}${x.v.slice(1)} ${x.s} ${x.rest}`,
      distractors: [
        `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.rest}`,
        `Att ${x.s} ${x.v} ${x.rest}`,
        `Gör ${x.s} ${x.v} ${x.rest}`,
      ],
      explanation: `Inversion can drop "om" to form a conditional clause.`,
    }),
    (x) => ({
      prompt: `Invert after "Nu": "Nu ___ ${x.rest}."`,
      correct: `${x.v} ${x.s}`,
      distractors: [`${x.s} ${x.v}`, `inte ${x.v}`, `${x.s} inte`],
      explanation: `Non-subject slot 1 ("Nu") swaps Verb and Subject.`,
    }),
  ], 50);

  moduleExams['cat-word-order'] = finalizeBank([
    ...V2_FRONTS.slice(0, 8).map((x) => makeMcq({ topicId: 'wo-v2', prompt: `Choose V2 order starting with "${x.f}":`, correct: `${x.f} ${x.v} ${x.s} ${x.rest}.`, distractors: [`${x.f} ${x.s} ${x.v} ${x.rest}.`, `${x.f} ${x.s} ${x.rest} ${x.v}.`, `${x.v} ${x.f} ${x.s} ${x.rest}.`], explanation: `Finite verb "${x.v}" must sit in slot 2.` })),
    ...CLAUSE_PAIRS.slice(0, 8).map((x) => makeMcq({ topicId: 'wo-subordinate', prompt: `Choose BIFF order after "${x.sub}":`, correct: `${x.sub} ${x.s} ${x.adv} ${x.v} ${x.rest}`, distractors: [`${x.sub} ${x.s} ${x.v} ${x.adv} ${x.rest}`, `${x.sub} ${x.v} ${x.s} ${x.adv} ${x.rest}`, `${x.sub} ${x.adv} ${x.s} ${x.v} ${x.rest}`], explanation: `BIFF: "${x.adv}" goes before "${x.v}".` })),
    ...PT_ITEMS.slice(0, 7).map((x) => makeMcq({ topicId: 'wo-adverbs', prompt: `Natural Place → Time order:`, correct: `${x.sv} ${x.place} ${x.time}.`, distractors: [`${x.sv} ${x.time} ${x.place}.`, `${x.time} ${x.sv} ${x.place}.`, `${x.place} ${x.sv} ${x.time}.`], explanation: `End zone prefers Place before Time.` })),
    ...INV_ITEMS.slice(0, 7).map((x) => makeMcq({ topicId: 'wo-inversion', prompt: `Turn into a yes/no question: "${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.rest}."`, correct: x.q, distractors: [`Gör ${x.s} ${x.v} ${x.rest}?`, `${x.s[0].toUpperCase()}${x.s.slice(1)} ${x.v} ${x.rest}?`, `Att ${x.s} ${x.v} ${x.rest}?`], explanation: `Start directly with the verb: "${x.q}"` })),
  ], { prefix: 'cat-word-order-exam', topicId: 'cat-word-order', targetCount: 30 });

  return { topics, moduleExams };
}
