import { expandPatterns, makeMcq, finalizeBank } from './helpers.mjs';

const PROFESSIONS = [
  { word: 'lärare', en: 'teacher', adj: 'bra' },
  { word: 'läkare', en: 'doctor', adj: 'duktig' },
  { word: 'ingenjör', en: 'engineer', adj: 'erfaren' },
  { word: 'arkitekt', en: 'architect', adj: 'kreativ' },
  { word: 'student', en: 'student', adj: 'flitig' },
  { word: 'journalist', en: 'journalist', adj: 'nyfiken' },
  { word: 'musiker', en: 'musician', adj: 'talangfull' },
  { word: 'kock', en: 'cook/chef', adj: 'snabb' },
  { word: 'sjuksköterska', en: 'nurse', adj: 'snäll' },
  { word: 'författare', en: 'author', adj: 'känd' },
];

const DET_DEMO = [
  { sg: 'bok', def: 'boken', pl: 'böcker', plDef: 'böckerna', g: 'en', en: 'book' },
  { sg: 'bil', def: 'bilen', pl: 'bilar', plDef: 'bilarna', g: 'en', en: 'car' },
  { sg: 'väska', def: 'väskan', pl: 'väskor', plDef: 'väskorna', g: 'en', en: 'bag' },
  { sg: 'stol', def: 'stolen', pl: 'stolar', plDef: 'stolarna', g: 'en', en: 'chair' },
  { sg: 'hus', def: 'huset', pl: 'hus', plDef: 'husen', g: 'ett', en: 'house' },
  { sg: 'bord', def: 'bordet', pl: 'bord', plDef: 'borden', g: 'ett', en: 'table' },
  { sg: 'problem', def: 'problemet', pl: 'problem', plDef: 'problemen', g: 'ett', en: 'problem' },
  { sg: 'beslut', def: 'beslutet', pl: 'beslut', plDef: 'besluten', g: 'ett', en: 'decision' },
  { sg: 'äpple', def: 'äpplet', pl: 'äpplen', plDef: 'äpplena', g: 'ett', en: 'apple' },
  { sg: 'jacka', def: 'jackan', pl: 'jackor', plDef: 'jackorna', g: 'en', en: 'jacket' },
];

const QUANT_ITEMS = [
  { p: 'Vi behöver ___ äpplen. (more, countable)', a: 'fler', d: ['mer', 'mycket', 'lite'], e: 'Countable plural "more" = "fler".' },
  { p: 'Kan jag få lite ___ kaffe? (more, uncountable)', a: 'mer', d: ['fler', 'många', 'få'], e: 'Uncountable "more" = "mer".' },
  { p: '___ svenskar pratar engelska. (Most, countable)', a: 'De flesta', d: ['Det mesta', 'Mycket', 'Flera'], e: 'Countable plural "most" = "De flesta".' },
  { p: '___ av vattnet rann ut. (Most, uncountable)', a: 'Det mesta', d: ['De flesta', 'Många', 'Flera'], e: 'Uncountable "most" = "Det mesta".' },
  { p: 'Vi läste ___ boken på en dag. (the whole)', a: 'hela', d: ['varje', 'alla', 'flera'], e: '"hela" takes a definite noun: "hela boken".' },
  { p: 'Han tränar ___ morgon. (every)', a: 'varje', d: ['hela', 'alla', 'många'], e: '"varje" takes an indefinite singular noun.' },
  { p: 'Jag har ___ idéer. (several)', a: 'flera', d: ['mer', 'mycket', 'lite'], e: '"flera" = several.' },
  { p: 'Det kom ___ gäster i går. (few)', a: 'få', d: ['lite', 'mycket', 'mer'], e: 'Countable "few" = "få".' },
  { p: 'Har du ___ tid? (a little)', a: 'lite', d: ['få', 'många', 'fler'], e: 'Uncountable "a little" = "lite".' },
  { p: 'Hon har ___ vänner i Stockholm. (many)', a: 'många', d: ['mycket', 'mer', 'lite'], e: 'Countable "many" = "många".' },
  { p: 'Vi har ___ arbete kvar. (much)', a: 'mycket', d: ['många', 'få', 'fler'], e: 'Uncountable "much" = "mycket".' },
  { p: '___ barn gillar glass. (All)', a: 'Alla', d: ['Allt', 'Hela', 'Varje'], e: 'Plural "all" = "Alla".' },
  { p: 'Hon sov ___ natten. (the whole)', a: 'hela', d: ['varje', 'alla', 'flera'], e: 'Definite "natten" pairs with "hela".' },
  { p: 'De reser ___ sommar. (every)', a: 'varje', d: ['hela', 'alla', 'de flesta'], e: 'Indefinite singular "sommar" pairs with "varje".' },
  { p: 'Vi har ___ böcker men ___ tid. (more / less)', a: 'fler / mindre', d: ['mer / mindre', 'fler / få', 'många / färre'], e: '"fler" for countable; "mindre" for uncountable.' },
  { p: 'Det fanns ___ frågor kvar. (a few / some)', a: 'några', d: ['något', 'lite', 'mycket'], e: 'Plural "some/a few" = "några".' },
  { p: 'Vill du ha ___ vatten? (some, uncountable)', a: 'något', d: ['några', 'många', 'fler'], e: 'Uncountable/ett-word "some" = "något" (or "lite").' },
];

const NUMBERS = [
  { n: 1, card: 'ett', ord: 'första', abbr: '1:a' },
  { n: 2, card: 'två', ord: 'andra', abbr: '2:a' },
  { n: 3, card: 'tre', ord: 'tredje', abbr: '3:e' },
  { n: 4, card: 'fyra', ord: 'fjärde', abbr: '4:e' },
  { n: 5, card: 'fem', ord: 'femte', abbr: '5:e' },
  { n: 6, card: 'sex', ord: 'sjätte', abbr: '6:e' },
  { n: 7, card: 'sju', ord: 'sjunde', abbr: '7:e' },
  { n: 8, card: 'åtta', ord: 'åttonde', abbr: '8:e' },
  { n: 9, card: 'nio', ord: 'nionde', abbr: '9:e' },
  { n: 10, card: 'tio', ord: 'tionde', abbr: '10:e' },
  { n: 11, card: 'elva', ord: 'elfte', abbr: '11:e' },
  { n: 12, card: 'tolv', ord: 'tolfte', abbr: '12:e' },
  { n: 15, card: 'femton', ord: 'femtonde', abbr: '15:e' },
  { n: 20, card: 'tjugo', ord: 'tjugonde', abbr: '20:e' },
  { n: 21, card: 'tjugoen', ord: 'tjugoförsta', abbr: '21:a' },
  { n: 30, card: 'trettio', ord: 'trettionde', abbr: '30:e' },
  { n: 40, card: 'fyrtio', ord: 'fyrtionde', abbr: '40:e' },
];

const CLOCK_TIMES = [
  { dig: '13:00', sv: 'ett', wrong: ['tretton halv', 'två', 'halv ett'] },
  { dig: '14:15', sv: 'kvart över två', wrong: ['kvart i två', 'halv två', 'kvart över tre'] },
  { dig: '14:25', sv: 'fem i halv tre', wrong: ['fem över halv tre', 'fem i halv två', 'tjugofem i tre'] },
  { dig: '14:30', sv: 'halv tre', wrong: ['halv två', 'tre och trettio', 'halv fyra'] },
  { dig: '14:35', sv: 'fem över halv tre', wrong: ['fem i halv tre', 'fem över halv två', 'fem i tre'] },
  { dig: '14:45', sv: 'kvart i tre', wrong: ['kvart över tre', 'kvart i två', 'halv tre'] },
  { dig: '07:30', sv: 'halv åtta', wrong: ['halv sju', 'halv nio', 'kvart i åtta'] },
  { dig: '08:10', sv: 'tio över åtta', wrong: ['tio i åtta', 'tio över nio', 'halv åtta'] },
  { dig: '09:45', sv: 'kvart i tio', wrong: ['kvart över tio', 'kvart i nio', 'halv tio'] },
  { dig: '10:30', sv: 'halv elva', wrong: ['halv tio', 'halv tolv', 'kvart i elva'] },
  { dig: '11:50', sv: 'tio i tolv', wrong: ['tio över tolv', 'tio i elva', 'fem i tolv'] },
  { dig: '16:30', sv: 'halv fem', wrong: ['halv fyra', 'halv sex', 'kvart över fyra'] },
  { dig: '18:20', sv: 'tjugo över sex', wrong: ['tjugo i sex', 'tio i halv sex', 'halv sju'] },
  { dig: '19:30', sv: 'halv åtta', wrong: ['halv sju', 'kvart i åtta', 'tio över sju'] },
  { dig: '20:15', sv: 'kvart över åtta', wrong: ['kvart i åtta', 'kvart över nio', 'halv nio'] },
  { dig: '21:45', sv: 'kvart i tio', wrong: ['kvart över tio', 'kvart i nio', 'tio i tio'] },
  { dig: '12:30', sv: 'halv ett', wrong: ['halv tolv', 'halv två', 'kvart i ett'] },
];

const PARTICLES = [
  { pv: 'tycka om', pres: 'tycker om', part: 'om', vb: 'tycker', en: 'to like', ppl: 'omtyckt' },
  { pv: 'stänga av', pres: 'stänger av', part: 'av', vb: 'stänger', en: 'to turn off', ppl: 'avstängd' },
  { pv: 'sätta på', pres: 'sätter på', part: 'på', vb: 'sätter', en: 'to turn on', ppl: 'påsatt' },
  { pv: 'ta bort', pres: 'tar bort', part: 'bort', vb: 'tar', en: 'to remove', ppl: 'borttagen' },
  { pv: 'skriva ner', pres: 'skriver ner', part: 'ner', vb: 'skriver', en: 'to write down', ppl: 'nedskriven' },
  { pv: 'komma ihåg', pres: 'kommer ihåg', part: 'ihåg', vb: 'kommer', en: 'to remember', ppl: 'ihågkommen' },
  { pv: 'glömma bort', pres: 'glömmer bort', part: 'bort', vb: 'glömmer', en: 'to forget', ppl: 'bortglömd' },
  { pv: 'känna igen', pres: 'känner igen', part: 'igen', vb: 'känner', en: 'to recognize', ppl: 'igenkänd' },
  { pv: 'göra om', pres: 'gör om', part: 'om', vb: 'gör', en: 'to redo', ppl: 'omgjord' },
  { pv: 'hålla med', pres: 'håller med', part: 'med', vb: 'håller', en: 'to agree', ppl: 'medhållen' },
  { pv: 'ta fram', pres: 'tar fram', part: 'fram', vb: 'tar', en: 'to bring out', ppl: 'framtagen' },
  { pv: 'ge upp', pres: 'ger upp', part: 'upp', vb: 'ger', en: 'to give up', ppl: 'uppgiven' },
  { pv: 'slå på', pres: 'slår på', part: 'på', vb: 'slår', en: 'to switch on', ppl: 'påslagen' },
  { pv: 'skriva om', pres: 'skriver om', part: 'om', vb: 'skriver', en: 'to rewrite', ppl: 'omskriven' },
  { pv: 'läsa upp', pres: 'läser upp', part: 'upp', vb: 'läser', en: 'to read aloud', ppl: 'uppläst' },
  { pv: 'ta av', pres: 'tar av', part: 'av', vb: 'tar', en: 'to take off', ppl: 'avtagen' },
  { pv: 'gå ner', pres: 'går ner', part: 'ner', vb: 'går', en: 'to decrease / go down', ppl: 'nedgången' },
];

const INDIRECT_ITEMS = [
  { p: 'Report "Jag jobbar inte." → "Han sa ___"', a: 'att han inte jobbade.', d: ['att han jobbade inte.', 'om han inte jobbade.', 'att inte han jobbade.'], e: 'Statement: "att" + BIFF + past shift.' },
  { p: 'Report "Bor du här?" → "Hon frågade ___"', a: 'om jag bodde här.', d: ['att jag bodde här.', 'bodde jag här.', 'om bodde jag här.'], e: 'Yes/No question: "om" + straight order (no inversion).' },
  { p: 'Report "Var bor du?" → "Han frågade ___"', a: 'var jag bodde.', d: ['var bodde jag.', 'om var jag bodde.', 'att var jag bodde.'], e: 'Indirect wh-question: no inversion.' },
  { p: 'Report "Vad hände?" → "Hon undrade ___"', a: 'vad som hände.', d: ['vad hände.', 'vad att hände.', 'om vad hände.'], e: 'Subject question word requires "som".' },
  { p: 'Report "Vem ringde?" → "De frågade ___"', a: 'vem som ringde.', d: ['vem ringde.', 'vem att ringde.', 'var som ringde.'], e: 'Add "som" after subject "vem".' },
  { p: 'Report "Har du tid?" → "Hon frågade ___"', a: 'om jag hade tid.', d: ['hade jag tid.', 'om hade jag tid.', 'att jag har tid.'], e: '"om" + Subject + shifted verb.' },
  { p: 'Report "Jag gillar inte fisk." → "Hon sa ___"', a: 'att hon inte gillade fisk.', d: ['att hon gillade inte fisk.', 'om hon inte gillade fisk.', 'att inte hon gillade fisk.'], e: 'BIFF places "inte" before "gillade".' },
  { p: 'Report "När går tåget?" → "Vi frågade ___"', a: 'när tåget gick.', d: ['när gick tåget.', 'om när tåget gick.', 'när att tåget gick.'], e: 'Straight subordinate order: Subject before Verb.' },
  { p: 'Report "Kommer du?" → "Han undrade ___"', a: 'om jag kom.', d: ['att jag kom.', 'kom jag.', 'om kom jag.'], e: 'Yes/No indirect question uses "om".' },
  { p: 'Report "Jag kommer snart." → "Sara säger ___"', a: 'att hon kommer snart.', d: ['att hon kom snart.', 'om hon kommer snart.', 'att kommer hon snart.'], e: 'Present reporting verb keeps present tense.' },
  { p: 'Report "Vilken buss går först?" → "Han undrade ___"', a: 'vilken buss som gick först.', d: ['vilken buss gick först.', 'vilken buss att gick först.', 'om vilken buss gick först.'], e: 'Subject question phrase takes "som".' },
  { p: 'Report "Vi har inte ätit." → "De sa ___"', a: 'att de inte hade ätit.', d: ['att de hade inte ätit.', 'att de inte har ätit.', 'om de inte hade ätit.'], e: 'BIFF + shift har → hade.' },
  { p: 'Report "Varför är du sen?" → "Hon frågade ___"', a: 'varför jag var sen.', d: ['varför var jag sen.', 'om varför jag var sen.', 'varför jag är sen inte.'], e: 'No inversion in indirect questions.' },
  { p: 'Report "Vem vann?" → "Hon ville veta ___"', a: 'vem som vann.', d: ['vem vann.', 'vem om vann.', 'att vem vann.'], e: '"som" is mandatory after subject "vem".' },
  { p: 'Report "Kan du hjälpa?" → "Han frågade ___"', a: 'om jag kunde hjälpa.', d: ['kunde jag hjälpa.', 'att jag kunde hjälpa.', 'om kunde jag hjälpa.'], e: '"om" + Subject + "kunde".' },
  { p: 'Report "Jag vill vila." → "Hon sa ___"', a: 'att hon ville vila.', d: ['att hon vill inte vila.', 'om hon ville vila.', 'att ville hon vila.'], e: 'Statement with "att" and past shift vill → ville.' },
];

const REL_DEPTH_ITEMS = [
  { p: 'Everyday stranded preposition ("The chair I sit on"):', a: 'Stolen som jag sitter på.', d: ['Stolen på som jag sitter.', 'Stolen som på jag sitter.', 'Stolen där jag sitter på.'], e: 'Never put a preposition directly before "som".' },
  { p: 'Everyday ("The city I live in"):', a: 'Staden som jag bor i.', d: ['Staden i som jag bor.', 'Staden som i jag bor.', 'Staden i vars jag bor.'], e: 'Strand the preposition at the end of a "som"-clause.' },
  { p: 'Formal equivalent of "Staden som jag bor i" (en stad):', a: 'Staden i vilken jag bor.', d: ['Staden i som jag bor.', 'Staden i vilket jag bor.', 'Staden i vars jag bor.'], e: 'Formal: prep + "vilken" for en-words.' },
  { p: 'Formal equivalent of "Rummet som vi möts i" (ett rum):', a: 'Rummet i vilket vi möts.', d: ['Rummet i vilken vi möts.', 'Rummet i som vi möts.', 'Rummet i vilka vi möts.'], e: 'Formal: prep + "vilket" for ett-words.' },
  { p: 'Whole-clause comment: "Han vann, ___ var kul."', a: 'vilket', d: ['som', 'vad', 'vilken'], e: 'Use "vilket" when referring to the entire preceding clause.' },
  { p: 'Non-restrictive relative clause with extra info:', a: 'Min syster, som bor i Oslo, kommer.', d: ['Min syster som bor i Oslo kommer.', 'Min syster, vem bor i Oslo, kommer.', 'Min syster, att bor i Oslo, kommer.'], e: 'Non-restrictive clauses are framed by commas.' },
  { p: 'Everyday ("The friend I talked to"):', a: 'Vännen som jag pratade med.', d: ['Vännen med som jag pratade.', 'Vännen som med jag pratade.', 'Vännen vem jag pratade med.'], e: 'Keep "med" at the end.' },
  { p: 'Everyday ("The book I told you about"):', a: 'Boken som jag berättade om.', d: ['Boken om som jag berättade.', 'Boken som om jag berättade.', 'Boken vad jag berättade om.'], e: 'Strand "om" at the end.' },
  { p: 'Formal plural ("The issues we spoke about"):', a: 'Frågorna om vilka vi talade.', d: ['Frågorna om som vi talade.', 'Frågorna om vilken vi talade.', 'Frågorna om vilket vi talade.'], e: 'Plural formal relative is "vilka".' },
  { p: 'Whole-clause: "Vi missade bussen, ___ var synd."', a: 'vilket', d: ['som', 'vad', 'vars'], e: 'Refers back to the whole idea of missing the bus.' },
  { p: 'Everyday ("The question no one could answer"):', a: 'Frågan som ingen kunde svara på.', d: ['Frågan på som ingen kunde svara.', 'Frågan som på ingen kunde svara.', 'Frågan vem ingen kunde svara på.'], e: 'Keep "på" at the end of the "som"-clause.' },
  { p: 'Formal ("The table on which it lies", ett bord):', a: 'Bordet på vilket den ligger.', d: ['Bordet på som den ligger.', 'Bordet på vilken den ligger.', 'Bordet på vars den ligger.'], e: 'Ett-word takes formal "vilket".' },
  { p: 'Relative possessive: "Staden ___ historia är lång."', a: 'vars', d: ['vems', 'som', 'vilket'], e: '"vars" = whose (invariable).' },
  { p: 'Everyday ("The song I listened to"):', a: 'Låten som jag lyssnade på.', d: ['Låten på som jag lyssnade.', 'Låten som på jag lyssnade.', 'Låten att jag lyssnade på.'], e: 'Never place a preposition before "som".' },
  { p: 'Whole-clause: "Det slutade regna, ___ gjorde oss glada."', a: 'vilket', d: ['som', 'där', 'dit'], e: 'Use "vilket" for an entire clause.' },
  { p: 'Formal ("The country to which we travel", ett land):', a: 'Landet till vilket vi reser.', d: ['Landet till som vi reser.', 'Landet till vilken vi reser.', 'Landet till vilka vi reser.'], e: 'Ett-word → "till vilket".' },
];

const EMPH_ITEMS = [
  { p: 'Cleft sentence emphasizing "Anna":', a: 'Det var Anna som bakade kakan.', d: ['Det var Anna att bakade kakan.', 'Det var Anna vem bakade kakan.', 'Det var Anna bakade kakan.'], e: 'Cleft frame: "Det är/var [FOCUS] som ...".' },
  { p: 'Cleft sentence emphasizing "i går":', a: 'Det var i går som vi sågs.', d: ['Det var i går att vi sågs.', 'I går var det att vi sågs.', 'Det var i går vi sågs inte.'], e: 'Always use "som" in Swedish clefts.' },
  { p: 'Cleft question ("What is happening?"):', a: 'Vad är det som händer?', d: ['Vad är det att händer?', 'Vad är det händer?', 'Vad är som det händer?'], e: 'Very natural spoken cleft question.' },
  { p: 'Topicalize "den boken" with V2:', a: 'Den boken läste jag i går.', d: ['Den boken jag läste i går.', 'I går den boken läste jag.', 'Läste jag den boken i går.'], e: 'Object in slot 1 triggers V2 inversion.' },
  { p: 'Topicalize "henne" with V2:', a: 'Henne har jag aldrig träffat.', d: ['Henne jag har aldrig träffat.', 'Henne aldrig har jag träffat.', 'Henne har aldrig jag träffat.'], e: 'Verb "har" stays in slot 2.' },
  { p: 'Negated cleft ("It wasn\'t me!"):', a: 'Det var inte jag som gjorde det.', d: ['Det var inte jag att gjorde det.', 'Det var jag inte vem gjorde det.', 'Det var inte jag gjorde det.'], e: 'Keep "som" after the focused pronoun.' },
  { p: 'Cleft emphasizing "på fredag":', a: 'Det är på fredag som vi åker.', d: ['Det är på fredag att vi åker.', 'Det är på fredag när vi åker.', 'På fredag är det att vi åker.'], e: 'Use "som" in clefts even for time.' },
  { p: 'Cleft question ("Who was it that called?"):', a: 'Vem var det som ringde?', d: ['Vem var det att ringde?', 'Vem var det ringde?', 'Vem var som det ringde?'], e: 'Soft, idiomatic Swedish question.' },
  { p: 'Topicalize "kaffe" with V2:', a: 'Kaffe gillar jag verkligen.', d: ['Kaffe jag gillar verkligen.', 'Kaffe verkligen gillar jag.', 'Gillar kaffe jag verkligen.'], e: 'V2 puts "gillar" right after "Kaffe".' },
  { p: 'Topicalize adjective "trött":', a: 'Trött är jag, men jag går ändå.', d: ['Trött jag är, men jag går ändå.', 'Trött är inte jag, men jag går.', 'Är trött jag, men jag går ändå.'], e: 'Even adjectives can be topicalized with V2.' },
  { p: 'Cleft emphasizing "Erik":', a: 'Det är Erik som leder mötet.', d: ['Det är Erik vem leder mötet.', 'Det är Erik att leder mötet.', 'Det är Erik leder mötet.'], e: 'Always use "som".' },
  { p: 'Topicalize "den filmen":', a: 'Den filmen såg vi i fredags.', d: ['Den filmen vi såg i fredags.', 'I fredags den filmen såg vi.', 'Den filmen vi i fredags såg.'], e: 'Fronted object requires V2 inversion.' },
  { p: 'Cleft emphasizing "i Stockholm":', a: 'Det var i Stockholm som vi bodde.', d: ['Det var i Stockholm att vi bodde.', 'Det var i Stockholm var vi bodde.', 'I Stockholm var det att vi bodde.'], e: 'Use "som" in cleft sentences.' },
  { p: 'Topicalize "te":', a: 'Te dricker hon aldrig.', d: ['Te hon dricker aldrig.', 'Te aldrig dricker hon.', 'Hon te dricker aldrig.'], e: 'Slot 1 = "Te", Slot 2 = "dricker".' },
  { p: 'Cleft question ("Which one is it you want?"):', a: 'Vilken är det som du vill ha?', d: ['Vilken är det att du vill ha?', 'Vilken är som du vill ha?', 'Vilken du vill ha är det?'], e: 'Cleft frames keep "som".' },
  { p: 'Topicalize "den där låten":', a: 'Den där låten älskar vi.', d: ['Den där låten vi älskar.', 'Vi den där låten älskar.', 'Älskar vi den där låten.'], e: 'Object in slot 1 swaps verb and subject.' },
];

const FIXED_EXPR = [
  { sv: 'det spelar ingen roll', en: 'it doesn\'t matter' },
  { sv: 'i alla fall', en: 'anyway / at least' },
  { sv: 'på grund av', en: 'because of (+ noun)' },
  { sv: 'tack vare', en: 'thanks to (+ noun)' },
  { sv: 'för det mesta', en: 'mostly / usually' },
  { sv: 'så klart', en: 'of course' },
  { sv: 'däremot', en: 'however / on the other hand' },
  { sv: 'dessutom', en: 'moreover / besides' },
  { sv: 'det beror på', en: 'it depends' },
  { sv: 'trots allt', en: 'despite everything' },
  { sv: 'till slut', en: 'in the end / finally' },
  { sv: 'i stället', en: 'instead' },
  { sv: 'på väg', en: 'on the way' },
  { sv: 'i tid', en: 'on time' },
  { sv: 'omöjligt att säga', en: 'impossible to say' },
  { sv: 'för övrigt', en: 'by the way / otherwise' },
  { sv: 'i synnerhet', en: 'in particular' },
];

const STYLE_PAIRS = [
  { written: 'de / dem', spoken: 'dom', en: 'they / them' },
  { written: 'mig', spoken: 'mej', en: 'me' },
  { written: 'dig', spoken: 'dej', en: 'you (obj.)' },
  { written: 'sig', spoken: 'sej', en: 'self (3rd)' },
  { written: 'någon', spoken: 'nån', en: 'some / any (en)' },
  { written: 'något', spoken: 'nåt', en: 'something (ett)' },
  { written: 'några', spoken: 'nåra', en: 'some / a few (pl.)' },
  { written: 'sådan', spoken: 'sån', en: 'such (en)' },
  { written: 'sådant', spoken: 'sånt', en: 'such (ett)' },
  { written: 'sådana', spoken: 'såna', en: 'such (pl.)' },
  { written: 'sedan', spoken: 'sen', en: 'then / later' },
  { written: 'sade', spoken: 'sa', en: 'said' },
  { written: 'lade', spoken: 'la', en: 'put / laid' },
  { written: 'denna bok', spoken: 'den här boken', en: 'this book' },
  { written: 'dock', spoken: 'men', en: 'however / but' },
  { written: 'samtliga', spoken: 'alla', en: 'all' },
  { written: 'för att', spoken: 'för å', en: 'in order to' },
];

export function buildGroup3() {
  const topics = {};
  const moduleExams = {};

  // ── 9. DETERMINERS ──────────────────────────────────────────────────────
  topics['det-articles'] = expandPatterns('det-articles', PROFESSIONS, [
    (x) => ({
      prompt: `How do you say "She is a ${x.en}" (NO adjective)?`,
      correct: `Hon är ${x.word}.`,
      distractors: [`Hon är en ${x.word}.`, `Hon är ${x.word}n.`, `Hon är ett ${x.word}.`],
      explanation: `Swedish omits "en/ett" before unmodified professions after "är/blir".`,
    }),
    (x) => ({
      prompt: `How do you say "She is a ${x.adj} ${x.en}" (WITH adjective)?`,
      correct: `Hon är en ${x.adj} ${x.word}.`,
      distractors: [`Hon är ${x.adj} ${x.word}.`, `Hon är den ${x.adj} ${x.word}.`, `Hon är ett ${x.adj} ${x.word}.`],
      explanation: `When an adjective modifies the profession, restore the indefinite article "en".`,
    }),
    (x) => ({
      prompt: `How do you say "He became a ${x.en}"?`,
      correct: `Han blev ${x.word}.`,
      distractors: [`Han blev en ${x.word}.`, `Han blev den ${x.word}.`, `Han blev ett ${x.word}.`],
      explanation: `Drop "en" after "bli" too when no adjective is present.`,
    }),
    (x) => ({
      prompt: `Pick the right definite phrase for "the ${x.adj} ${x.en}":`,
      correct: `den ${x.adj === 'bra' ? 'bra' : `${x.adj}a`} ${x.word.endsWith('e') || x.word.endsWith('a') ? `${x.word}n` : `${x.word}en`}`,
      distractors: [`den ${x.adj} ${x.word}`, `en ${x.adj} ${x.word}n`, `det ${x.adj} ${x.word}`],
      explanation: `Double definiteness uses front "den" + definite adjective + definite noun.`,
    }),
    (x) => ({
      prompt: `Which sentence drops "en" correctly?`,
      correct: `Jag vill bli ${x.word}.`,
      distractors: [`Jag vill bli en ${x.word}.`, `Jag vill bli en ${x.adj} ${x.word}n.`, `Jag vill bli ett ${x.word}.`],
      explanation: `Omit "en" before unmodified professions.`,
    }),
  ], 50);

  topics['det-demonstratives'] = expandPatterns('det-demonstratives', DET_DEMO, [
    (x) => {
      const f = x.g === 'en' ? 'denna' : 'detta';
      return {
        prompt: `Pick the correct FORMAL phrase for "this ${x.en}":`,
        correct: `${f} ${x.sg}`,
        distractors: [`${f} ${x.def}`, `${x.g === 'en' ? 'detta' : 'denna'} ${x.sg}`, `${f} ${x.pl}`],
        explanation: `Formal "${f}" always keeps the noun indefinite.`,
      };
    },
    (x) => {
      const s = x.g === 'en' ? 'sådan' : 'sådant';
      return {
        prompt: `How do you say "such a ${x.en}"?`,
        correct: `${x.g} ${s} ${x.sg}`,
        distractors: [`${x.g} ${s === 'sådan' ? 'sådant' : 'sådan'} ${x.sg}`, `${x.g} ${s} ${x.def}`, `sådana ${x.sg}`],
        explanation: `"sådan" agrees with gender: en sådan / ett sådant / sådana.`,
      };
    },
    (x) => ({
      prompt: `How do you say "such ${x.en}s" (plural)?`,
      correct: `sådana ${x.pl}`,
      distractors: [`sådan ${x.pl}`, `sådant ${x.pl}`, `sådana ${x.plDef}`],
      explanation: `Plural "such" is "sådana" + indefinite plural.`,
    }),
    (x) => {
      const d = x.g === 'en' ? 'den här' : 'det här';
      return {
        prompt: `How do you say "this ${x.en}" in everyday speech?`,
        correct: `${d} ${x.def}`,
        distractors: [`${d} ${x.sg}`, `${x.g === 'en' ? 'det här' : 'den här'} ${x.def}`, `${x.g === 'en' ? 'denna' : 'detta'} ${x.def}`],
        explanation: `Everyday "${d}" pairs with definite "${x.def}".`,
      };
    },
    (x) => ({
      prompt: `How do you say "these ${x.en}s" (formal)?`,
      correct: `dessa ${x.pl}`,
      distractors: [`dessa ${x.plDef}`, `detta ${x.pl}`, `denna ${x.pl}`],
      explanation: `Formal plural "dessa" keeps the noun indefinite.`,
    }),
    (x) => {
      const d = x.g === 'en' ? 'den där' : 'det där';
      return {
        prompt: `How do you say "that ${x.en}" in everyday speech?`,
        correct: `${d} ${x.def}`,
        distractors: [`${d} ${x.sg}`, `${x.g === 'en' ? 'det där' : 'den där'} ${x.def}`, `${x.g === 'en' ? 'denna' : 'detta'} ${x.def}`],
        explanation: `Everyday "${d}" pairs with definite "${x.def}".`,
      };
    },
  ], 50);

  topics['det-quantifiers'] = expandPatterns('det-quantifiers', QUANT_ITEMS, [
    (x) => ({ prompt: `Choose the right quantifier: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the quantity expression: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the accurate Swedish quantifier: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  moduleExams['cat-determiners'] = finalizeBank([
    ...PROFESSIONS.slice(0, 10).map((x) => makeMcq({ topicId: 'det-articles', prompt: `Translate "He is a ${x.en}":`, correct: `Han är ${x.word}.`, distractors: [`Han är en ${x.word}.`, `Han är ett ${x.word}.`, `Han är den ${x.word}.`], explanation: 'Drop "en" before unmodified professions.' })),
    ...DET_DEMO.slice(0, 10).map((x) => makeMcq({ topicId: 'det-demonstratives', prompt: `Translate "such a ${x.en}":`, correct: `${x.g} ${x.g === 'en' ? 'sådan' : 'sådant'} ${x.sg}`, distractors: [`${x.g} ${x.g === 'en' ? 'sådant' : 'sådan'} ${x.sg}`, `sådana ${x.sg}`, `${x.g} ${x.g === 'en' ? 'sådan' : 'sådant'} ${x.def}`], explanation: '"sådan" agrees with en/ett/plural.' })),
    ...QUANT_ITEMS.slice(0, 10).map((x) => makeMcq({ topicId: 'det-quantifiers', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
  ], { prefix: 'cat-determiners-exam', topicId: 'cat-determiners', targetCount: 30 });

  // ── 10. NUMERALS ────────────────────────────────────────────────────────
  topics['num-cardinal-ordinal'] = expandPatterns('num-cardinal-ordinal', NUMBERS, [
    (x) => ({
      prompt: `What is the Swedish ordinal number for ${x.n} (${x.abbr})?`,
      correct: x.ord,
      distractors: [x.card, `${x.card}de`, `${x.card}te`, `${x.card}a`].filter((d) => d !== x.ord),
      explanation: `${x.n}: cardinal "${x.card}", ordinal "${x.ord}" (${x.abbr}).`,
    }),
    (x) => ({
      prompt: `What is the Swedish cardinal number for ${x.n}?`,
      correct: x.card,
      distractors: NUMBERS.map((o) => o.card).filter((c) => c !== x.card),
      explanation: `${x.n} = "${x.card}".`,
    }),
    (x) => ({
      prompt: `Which abbreviation corresponds to "${x.ord}"?`,
      correct: x.abbr,
      distractors: [x.abbr.endsWith(':a') ? `${x.n}:e` : `${x.n}:a`, `${x.n}th`, `${x.n}.`],
      explanation: `Swedish ordinals abbreviate with a colon: ${x.ord} → ${x.abbr}.`,
    }),
  ], 50);

  topics['num-dates-times-ages'] = expandPatterns('num-dates-times-ages', CLOCK_TIMES, [
    (x) => ({
      prompt: `How do you say ${x.dig} in spoken Swedish?`,
      correct: x.sv,
      distractors: x.wrong,
      explanation: `Remember "halv X" means 30 minutes BEFORE X: ${x.dig} = "${x.sv}".`,
    }),
    (x) => ({
      prompt: `What digital time corresponds to "${x.sv}"?`,
      correct: x.dig,
      distractors: CLOCK_TIMES.map((o) => o.dig).filter((d) => d !== x.dig),
      explanation: `"${x.sv}" = ${x.dig}.`,
    }),
    (x) => ({
      prompt: `Complete: "Mötet börjar ___." (${x.dig})`,
      correct: x.sv,
      distractors: x.wrong,
      explanation: `${x.dig} is spoken as "${x.sv}".`,
    }),
  ], 50);

  moduleExams['cat-numerals'] = finalizeBank([
    ...NUMBERS.slice(0, 12).map((x) => makeMcq({ topicId: 'num-cardinal-ordinal', prompt: `Ordinal number for ${x.n}:`, correct: x.ord, distractors: [x.card, `${x.card}a`, `${x.card}te`].filter((d) => d !== x.ord), explanation: `${x.n} → ${x.ord} (${x.abbr}).` })),
    ...CLOCK_TIMES.slice(0, 12).map((x) => makeMcq({ topicId: 'num-dates-times-ages', prompt: `Spoken Swedish for ${x.dig}:`, correct: x.sv, distractors: x.wrong, explanation: `${x.dig} = "${x.sv}".` })),
    makeMcq({ topicId: 'num-cardinal-ordinal', prompt: 'Swedish formatting for "10,500.25":', correct: '10 500,25', distractors: ['10,500.25', '10.500,25', '10500.25'], explanation: 'Space for thousands, comma for decimals.' }),
    makeMcq({ topicId: 'num-dates-times-ages', prompt: 'Correct capitalization for "on Monday in May":', correct: 'på måndag i maj', distractors: ['på Måndag i Maj', 'på måndag i Maj', 'på Måndag i maj'], explanation: 'Weekdays and months are lowercase in Swedish.' }),
    makeMcq({ topicId: 'num-dates-times-ages', prompt: 'How do you say "I am 30 years old"?', correct: 'Jag är trettio år.', distractors: ['Jag har trettio år.', 'Jag blir trettio gammal.', 'Jag är trettio åren.'], explanation: 'Swedish uses "vara" (är), never "ha".' }),
    makeMcq({ topicId: 'num-dates-times-ages', prompt: 'What does "Hon fyller fyrtio" mean?', correct: 'She turns forty.', distractors: ['She fills forty.', 'She is forty minutes late.', 'She has forty.'], explanation: '"fylla år" = turn an age / have a birthday.' }),
    makeMcq({ topicId: 'num-cardinal-ordinal', prompt: 'Write "23" in Swedish:', correct: 'tjugotre', distractors: ['tre och tjugo', 'tjugo och tre', 'tvåtre'], explanation: 'Tens + ones written as one word.' }),
    makeMcq({ topicId: 'num-dates-times-ages', prompt: 'What time is "halv åtta"?', correct: '7:30', distractors: ['8:30', '7:45', '8:15'], explanation: '"halv X" = halfway TO X.' }),
    makeMcq({ topicId: 'num-dates-times-ages', prompt: 'What time is "fem i halv tre"?', correct: '2:25', distractors: ['2:35', '3:25', '2:55'], explanation: 'Five minutes before half-three (2:30) = 2:25.' }),
    makeMcq({ topicId: 'num-cardinal-ordinal', prompt: 'How do you write "5th" in Swedish short ordinal form?', correct: '5:e', distractors: ['5:a', '5th', '5.'], explanation: 'Use ":e" for femte (5:e).' }),
  ], { prefix: 'cat-numerals-exam', topicId: 'cat-numerals', targetCount: 30 });

  // ── 11. PARTICLES ───────────────────────────────────────────────────────
  topics['part-common'] = expandPatterns('part-common', PARTICLES, [
    (x) => ({
      prompt: `What does the particle verb "${x.pv}" mean?`,
      correct: x.en,
      distractors: PARTICLES.map((o) => o.en).filter((e) => e !== x.en),
      explanation: `"${x.pv}" (stress on "${x.part}") means "${x.en}".`,
    }),
    (x) => ({
      prompt: `Complete the particle verb meaning "${x.en}": "${x.vb} ___"`,
      correct: x.part,
      distractors: ['av', 'på', 'om', 'bort', 'upp', 'ner', 'med', 'ihåg', 'igen'].filter((p) => p !== x.part),
      explanation: `"${x.pv}" = ${x.en}.`,
    }),
    (x) => ({
      prompt: `Which Swedish particle verb means "${x.en}"?`,
      correct: x.pv,
      distractors: PARTICLES.map((o) => o.pv).filter((pv) => pv !== x.pv),
      explanation: `"${x.pv}" means "${x.en}".`,
    }),
  ], 50);

  topics['part-word-order'] = expandPatterns('part-word-order', PARTICLES, [
    (x) => ({
      prompt: `Keep the object pronoun "den" in the right place with "${x.pres}":`,
      correct: `${x.vb} ${x.part} den`,
      distractors: [`${x.vb} den ${x.part}`, `${x.part} ${x.vb} den`, `den ${x.vb} ${x.part}`],
      explanation: `In Swedish, objects (including pronouns) ALWAYS follow the particle.`,
    }),
    (x) => ({
      prompt: `Place "inte" in a MAIN CLAUSE with "${x.pres}":`,
      correct: `${x.vb} inte ${x.part}`,
      distractors: [`${x.vb} ${x.part} inte`, `inte ${x.vb} ${x.part}`, `${x.part} inte ${x.vb}`],
      explanation: `Sentence adverbs slip between the verb and particle in main clauses.`,
    }),
    (x) => ({
      prompt: `Choose the glued participle form of "${x.pv}":`,
      correct: x.ppl,
      distractors: [`${x.vb}${x.part}`, `${x.part} ${x.vb}`, `${x.vb} ${x.ppl}`],
      explanation: `In participles, the particle moves to the front as one word: "${x.ppl}".`,
    }),
  ], 50);

  moduleExams['cat-particles'] = finalizeBank([
    ...PARTICLES.slice(0, 10).map((x) => makeMcq({ topicId: 'part-common', prompt: `Meaning of "${x.pv}":`, correct: x.en, distractors: PARTICLES.map((o) => o.en).filter((e) => e !== x.en), explanation: `"${x.pv}" = ${x.en}.` })),
    ...PARTICLES.slice(0, 10).map((x) => makeMcq({ topicId: 'part-word-order', prompt: `Order with pronoun "den" and "${x.pres}":`, correct: `${x.vb} ${x.part} den`, distractors: [`${x.vb} den ${x.part}`, `${x.part} ${x.vb} den`, `den ${x.vb} ${x.part}`], explanation: 'Always put the object pronoun AFTER the particle.' })),
    ...PARTICLES.slice(0, 10).map((x) => makeMcq({ topicId: 'part-word-order', prompt: `Main-clause negation with "${x.pres}":`, correct: `${x.vb} inte ${x.part}`, distractors: [`${x.vb} ${x.part} inte`, `inte ${x.vb} ${x.part}`, `${x.part} inte ${x.vb}`], explanation: 'Place "inte" between the verb and particle.' })),
  ], { prefix: 'cat-particles-exam', topicId: 'cat-particles', targetCount: 30 });

  // ── 12. ADVANCED ────────────────────────────────────────────────────────
  topics['adv-indirect-speech'] = expandPatterns('adv-indirect-speech', INDIRECT_ITEMS, [
    (x) => ({ prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Choose the right indirect speech version: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the grammatically accurate report: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `How do you report this accurately? ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['adv-relative-clauses'] = expandPatterns('adv-relative-clauses', REL_DEPTH_ITEMS, [
    (x) => ({ prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Choose the correct relative clause: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the right Swedish wording: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Select the accurate form: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['adv-emphasis-focus'] = expandPatterns('adv-emphasis-focus', EMPH_ITEMS, [
    (x) => ({ prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Choose the natural emphasis structure: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the right Swedish sentence: ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which phrasing highlights the focus properly? ${x.p}`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['adv-fixed-expressions'] = expandPatterns('adv-fixed-expressions', FIXED_EXPR, [
    (x) => ({
      prompt: `What does "${x.sv}" mean in English?`,
      correct: x.en,
      distractors: FIXED_EXPR.map((o) => o.en).filter((e) => e !== x.en),
      explanation: `"${x.sv}" = ${x.en}.`,
    }),
    (x) => ({
      prompt: `Which Swedish expression means "${x.en}"?`,
      correct: x.sv,
      distractors: FIXED_EXPR.map((o) => o.sv).filter((s) => s !== x.sv),
      explanation: `"${x.en}" is naturally expressed as "${x.sv}".`,
    }),
    (x) => ({
      prompt: `Pick the right translation for "${x.sv}":`,
      correct: x.en,
      distractors: FIXED_EXPR.map((o) => o.en).filter((e) => e !== x.en),
      explanation: `Common chunk: "${x.sv}" = ${x.en}.`,
    }),
  ], 50);

  topics['adv-style'] = expandPatterns('adv-style', STYLE_PAIRS, [
    (x) => ({
      prompt: `What standard WRITTEN form corresponds to spoken "${x.spoken}" (${x.en})?`,
      correct: x.written,
      distractors: STYLE_PAIRS.map((o) => o.written).filter((w) => w !== x.written),
      explanation: `Spoken "${x.spoken}" → standard written "${x.written}".`,
    }),
    (x) => ({
      prompt: `What everyday SPOKEN reduction corresponds to written "${x.written}" (${x.en})?`,
      correct: x.spoken,
      distractors: STYLE_PAIRS.map((o) => o.spoken).filter((s) => s !== x.spoken),
      explanation: `Written "${x.written}" is often pronounced/shortened as "${x.spoken}".`,
    }),
    (x) => ({
      prompt: `Choose the best register for a formal email ("${x.en}"):`,
      correct: x.written,
      distractors: [x.spoken, ...STYLE_PAIRS.map((o) => o.spoken).filter((s) => s !== x.spoken)],
      explanation: `Use standard written "${x.written}" in formal writing.`,
    }),
  ], 50);

  moduleExams['cat-advanced'] = finalizeBank([
    ...INDIRECT_ITEMS.slice(0, 7).map((x) => makeMcq({ topicId: 'adv-indirect-speech', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...REL_DEPTH_ITEMS.slice(0, 6).map((x) => makeMcq({ topicId: 'adv-relative-clauses', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...EMPH_ITEMS.slice(0, 6).map((x) => makeMcq({ topicId: 'adv-emphasis-focus', prompt: x.p, correct: x.a, distractors: x.d, explanation: x.e })),
    ...FIXED_EXPR.slice(0, 6).map((x) => makeMcq({ topicId: 'adv-fixed-expressions', prompt: `Meaning of "${x.sv}":`, correct: x.en, distractors: FIXED_EXPR.map((o) => o.en).filter((e) => e !== x.en), explanation: `"${x.sv}" = ${x.en}.` })),
    ...STYLE_PAIRS.slice(0, 5).map((x) => makeMcq({ topicId: 'adv-style', prompt: `Standard written form of spoken "${x.spoken}":`, correct: x.written, distractors: STYLE_PAIRS.map((o) => o.written).filter((w) => w !== x.written), explanation: `Spoken "${x.spoken}" → written "${x.written}".` })),
  ], { prefix: 'cat-advanced-exam', topicId: 'cat-advanced', targetCount: 30 });

  return { topics, moduleExams };
}
