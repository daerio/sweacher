import { expandPatterns, makeMcq, finalizeBank } from './helpers.mjs';

// ── Shared verified Swedish linguistic datasets ─────────────────────────────

const PRONOUN_PERSONAL = [
  { subj: 'jag', obj: 'mig', enSubj: 'I', enObj: 'me', sentObj: 'Lisa ringer ___ i kväll.', sentPrep: 'Han väntar på ___ vid dörren.' },
  { subj: 'du', obj: 'dig', enSubj: 'you (sg.)', enObj: 'you (sg.)', sentObj: 'Jag ser ___ varje dag.', sentPrep: 'Paketet är till ___.' },
  { subj: 'han', obj: 'honom', enSubj: 'he', enObj: 'him', sentObj: 'Hon känner ___ väl.', sentPrep: 'Vi går med ___ till bussen.' },
  { subj: 'hon', obj: 'henne', enSubj: 'she', enObj: 'her', sentObj: 'De hjälpte ___ i går.', sentPrep: 'Jag litar på ___.' },
  { subj: 'hen', obj: 'hen', enSubj: 'they (sg. neutral)', enObj: 'them (sg. neutral)', sentObj: 'Vi bjöd ___ på fika.', sentPrep: 'Det var snällt av ___.' },
  { subj: 'vi', obj: 'oss', enSubj: 'we', enObj: 'us', sentObj: 'Kan du skjutsa ___ hem?', sentPrep: 'Hon pratade med ___.' },
  { subj: 'ni', obj: 'er', enSubj: 'you (pl.)', enObj: 'you (pl.)', sentObj: 'Jag träffar ___ klockan fem.', sentPrep: 'Boken är skriven för ___.' },
  { subj: 'de', obj: 'dem', enSubj: 'they', enObj: 'them', sentObj: 'Vi såg ___ på stationen.', sentPrep: 'Jag köpte fika till ___.' },
];

const PRONOUN_THINGS = [
  { noun: 'en bok', pron: 'den', wrong: 'det', en: 'a book', sent: 'Var är boken? ___ ligger på bordet.' },
  { noun: 'en nyckel', pron: 'den', wrong: 'det', en: 'a key', sent: 'Jag hittar inte nyckeln. Har du sett ___?' },
  { noun: 'ett hus', pron: 'det', wrong: 'den', en: 'a house', sent: 'De köpte ett hus. ___ är gammalt.' },
  { noun: 'ett äpple', pron: 'det', wrong: 'den', en: 'an apple', sent: 'Hon tog ett äpple och åt ___.' },
  { noun: 'en lampa', pron: 'den', wrong: 'det', en: 'a lamp', sent: 'Lampan lyser inte. Vi måste byta ___.' },
  { noun: 'ett bord', pron: 'det', wrong: 'den', en: 'a table', sent: 'Bordet är tungt, så vi flyttar ___ tillsammans.' },
  { noun: 'två bilar', pron: 'dem', wrong: 'den', en: 'two cars (object)', sent: 'Vi tvättade bilarna och parkerade ___ inne.' },
  { noun: 'en telefon', pron: 'den', wrong: 'det', en: 'a phone', sent: 'Telefonen ringer! Kan du ta ___?' },
  { noun: 'ett brev', pron: 'det', wrong: 'den', en: 'a letter', sent: 'Brevet kom i dag. Jag har inte läst ___ än.' },
  { noun: 'en jacka', pron: 'den', wrong: 'det', en: 'a jacket', sent: 'Jackan var dyr men ___ är varm.' },
  { noun: 'ett problem', pron: 'det', wrong: 'den', en: 'a problem', sent: 'Problemet är svårt men vi löser ___.' },
  { noun: 'tre stolar', pron: 'de', wrong: 'det', en: 'three chairs (subject)', sent: 'Stolarna är nya. ___ står i köket.' },
];

const NOUNS = [
  { art: 'en', base: 'bil', def: 'bilen', pl: 'bilar', plDef: 'bilarna', group: '2 (-ar)', en: 'car' },
  { art: 'en', base: 'bok', def: 'boken', pl: 'böcker', plDef: 'böckerna', group: 'irregular (-er + umlaut)', en: 'book' },
  { art: 'en', base: 'flicka', def: 'flickan', pl: 'flickor', plDef: 'flickorna', group: '1 (-or)', en: 'girl' },
  { art: 'en', base: 'blomma', def: 'blomman', pl: 'blommor', plDef: 'blommorna', group: '1 (-or)', en: 'flower' },
  { art: 'en', base: 'lampa', def: 'lampan', pl: 'lampor', plDef: 'lamporna', group: '1 (-or)', en: 'lamp' },
  { art: 'en', base: 'stol', def: 'stolen', pl: 'stolar', plDef: 'stolarna', group: '2 (-ar)', en: 'chair' },
  { art: 'en', base: 'nyckel', def: 'nyckeln', pl: 'nycklar', plDef: 'nycklarna', group: '2 (-ar, drop e)', en: 'key' },
  { art: 'en', base: 'tidning', def: 'tidningen', pl: 'tidningar', plDef: 'tidningarna', group: '2 (-ar)', en: 'newspaper' },
  { art: 'en', base: 'park', def: 'parken', pl: 'parker', plDef: 'parkerna', group: '3 (-er)', en: 'park' },
  { art: 'en', base: 'station', def: 'stationen', pl: 'stationer', plDef: 'stationerna', group: '3 (-er)', en: 'station' },
  { art: 'en', base: 'frihet', def: 'friheten', pl: 'friheter', plDef: 'friheterna', group: '3 (-er)', en: 'freedom' },
  { art: 'en', base: 'lärare', def: 'läraren', pl: 'lärare', plDef: 'lärarna', group: '5 (zero)', en: 'teacher' },
  { art: 'ett', base: 'hus', def: 'huset', pl: 'hus', plDef: 'husen', group: '5 (zero)', en: 'house' },
  { art: 'ett', base: 'bord', def: 'bordet', pl: 'bord', plDef: 'borden', group: '5 (zero)', en: 'table' },
  { art: 'ett', base: 'äpple', def: 'äpplet', pl: 'äpplen', plDef: 'äpplena', group: '4 (-n)', en: 'apple' },
  { art: 'ett', base: 'konto', def: 'kontot', pl: 'konton', plDef: 'kontona', group: '4 (-n)', en: 'account' },
  { art: 'ett', base: 'problem', def: 'problemet', pl: 'problem', plDef: 'problemen', group: '5 (zero)', en: 'problem' },
  { art: 'ett', base: 'barn', def: 'barnet', pl: 'barn', plDef: 'barnen', group: '5 (zero)', en: 'child' },
  { art: 'ett', base: 'bageri', def: 'bageriet', pl: 'bagerier', plDef: 'bagerierna', group: '3 (-er)', en: 'bakery' },
  { art: 'ett', base: 'museum', def: 'museet', pl: 'museer', plDef: 'museerna', group: '3 (-er)', en: 'museum' },
  { art: 'ett', base: 'språk', def: 'språket', pl: 'språk', plDef: 'språken', group: '5 (zero)', en: 'language' },
  { art: 'ett', base: 'dokument', def: 'dokumentet', pl: 'dokument', plDef: 'dokumenten', group: '5 (zero)', en: 'document' },
  { art: 'en', base: 'kvinna', def: 'kvinnan', pl: 'kvinnor', plDef: 'kvinnorna', group: '1 (-or)', en: 'woman' },
  { art: 'en', base: 'gata', def: 'gatan', pl: 'gator', plDef: 'gatorna', group: '1 (-or)', en: 'street' },
  { art: 'en', base: 'syster', def: 'systern', pl: 'systrar', plDef: 'systrarna', group: '2 (-ar, drop e)', en: 'sister' },
  { art: 'en', base: 'soffa', def: 'soffan', pl: 'soffor', plDef: 'sofforna', group: '1 (-or)', en: 'sofa' },
  { art: 'ett', base: 'fönster', def: 'fönstret', pl: 'fönster', plDef: 'fönstren', group: '5 (zero)', en: 'window' },
  { art: 'ett', base: 'rum', def: 'rummet', pl: 'rum', plDef: 'rummen', group: '5 (zero)', en: 'room' },
  { art: 'en', base: 'vän', def: 'vännen', pl: 'vänner', plDef: 'vännerna', group: '3 (-er)', en: 'friend' },
  { art: 'ett', base: 'brev', def: 'brevet', pl: 'brev', plDef: 'breven', group: '5 (zero)', en: 'letter' },
];

const IRREG_NOUNS = [
  { art: 'en', base: 'man', def: 'mannen', pl: 'män', plDef: 'männen', en: 'man' },
  { art: 'en', base: 'bok', def: 'boken', pl: 'böcker', plDef: 'böckerna', en: 'book' },
  { art: 'en', base: 'hand', def: 'handen', pl: 'händer', plDef: 'händerna', en: 'hand' },
  { art: 'en', base: 'fot', def: 'foten', pl: 'fötter', plDef: 'fötterna', en: 'foot' },
  { art: 'en', base: 'stad', def: 'staden', pl: 'städer', plDef: 'städerna', en: 'city' },
  { art: 'ett', base: 'land', def: 'landet', pl: 'länder', plDef: 'länderna', en: 'country' },
  { art: 'ett', base: 'öga', def: 'ögat', pl: 'ögon', plDef: 'ögonen', en: 'eye' },
  { art: 'ett', base: 'öra', def: 'örat', pl: 'öron', plDef: 'öronen', en: 'ear' },
  { art: 'en', base: 'mus', def: 'musen', pl: 'möss', plDef: 'mössen', en: 'mouse' },
  { art: 'en', base: 'bror', def: 'brodern', pl: 'bröder', plDef: 'bröderna', en: 'brother' },
  { art: 'en', base: 'tand', def: 'tanden', pl: 'tänder', plDef: 'tänderna', en: 'tooth' },
  { art: 'en', base: 'natt', def: 'natten', pl: 'nätter', plDef: 'nätterna', en: 'night' },
  { art: 'en', base: 'son', def: 'sonen', pl: 'söner', plDef: 'sönerna', en: 'son' },
  { art: 'en', base: 'dotter', def: 'dottern', pl: 'döttrar', plDef: 'döttrarna', en: 'daughter' },
];

const ADJECTIVES = [
  { base: 'stor', neut: 'stort', def: 'stora', comp: 'större', sup: 'störst', supDef: 'största', en: 'big' },
  { base: 'röd', neut: 'rött', def: 'röda', comp: 'rödare', sup: 'rödast', supDef: 'rödaste', en: 'red' },
  { base: 'ny', neut: 'nytt', def: 'nya', comp: 'nyare', sup: 'nyast', supDef: 'nyaste', en: 'new' },
  { base: 'kall', neut: 'kallt', def: 'kalla', comp: 'kallare', sup: 'kallast', supDef: 'kallaste', en: 'cold' },
  { base: 'varm', neut: 'varmt', def: 'varma', comp: 'varmare', sup: 'varmast', supDef: 'varmaste', en: 'warm' },
  { base: 'snabb', neut: 'snabbt', def: 'snabba', comp: 'snabbare', sup: 'snabbast', supDef: 'snabbaste', en: 'fast' },
  { base: 'billig', neut: 'billigt', def: 'billiga', comp: 'billigare', sup: 'billigast', supDef: 'billigaste', en: 'cheap' },
  { base: 'dyr', neut: 'dyrt', def: 'dyra', comp: 'dyrare', sup: 'dyrast', supDef: 'dyraste', en: 'expensive' },
  { base: 'grön', neut: 'grönt', def: 'gröna', comp: 'grönare', sup: 'grönast', supDef: 'grönaste', en: 'green' },
  { base: 'blå', neut: 'blått', def: 'blåa', comp: 'blåare', sup: 'blåast', supDef: 'blåaste', en: 'blue' },
  { base: 'vacker', neut: 'vackert', def: 'vackra', comp: 'vackrare', sup: 'vackrast', supDef: 'vackraste', en: 'pretty' },
  { base: 'enkel', neut: 'enkelt', def: 'enkla', comp: 'enklare', sup: 'enklast', supDef: 'enklaste', en: 'simple' },
  { base: 'öppen', neut: 'öppet', def: 'öppna', comp: 'öppnare', sup: 'öppnast', supDef: 'öppnaste', en: 'open' },
  { base: 'gul', neut: 'gult', def: 'gula', comp: 'gulare', sup: 'gulast', supDef: 'gulaste', en: 'yellow' },
  { base: 'svår', neut: 'svårt', def: 'svåra', comp: 'svårare', sup: 'svårast', supDef: 'svåraste', en: 'difficult' },
  { base: 'fin', neut: 'fint', def: 'fina', comp: 'finare', sup: 'finast', supDef: 'finaste', en: 'nice' },
  { base: 'glad', neut: 'glatt', def: 'glada', comp: 'gladare', sup: 'gladast', supDef: 'gladaste', en: 'happy' },
  { base: 'god', neut: 'gott', def: 'goda', comp: 'godare', sup: 'godast', supDef: 'godaste', en: 'tasty' },
];

const IRREG_ADJS = [
  { base: 'bra', comp: 'bättre', sup: 'bäst', supDef: 'bästa', en: 'good' },
  { base: 'dålig', comp: 'sämre', sup: 'sämst', supDef: 'sämsta', en: 'bad (quality)' },
  { base: 'liten', comp: 'mindre', sup: 'minst', supDef: 'minsta', en: 'small' },
  { base: 'stor', comp: 'större', sup: 'störst', supDef: 'största', en: 'big' },
  { base: 'gammal', comp: 'äldre', sup: 'äldst', supDef: 'äldsta', en: 'old' },
  { base: 'ung', comp: 'yngre', sup: 'yngst', supDef: 'yngsta', en: 'young' },
  { base: 'lång', comp: 'längre', sup: 'längst', supDef: 'längsta', en: 'long/tall' },
  { base: 'låg', comp: 'lägre', sup: 'lägst', supDef: 'lägsta', en: 'low' },
  { base: 'tung', comp: 'tyngre', sup: 'tyngst', supDef: 'tyngsta', en: 'heavy' },
  { base: 'många', comp: 'fler', sup: 'flest', supDef: 'flesta', en: 'many' },
  { base: 'mycket', comp: 'mer', sup: 'mest', supDef: 'mesta', en: 'much' },
  { base: 'hög', comp: 'högre', sup: 'högst', supDef: 'högsta', en: 'high' },
];

const VERBS = [
  { inf: 'tala', imp: 'tala', pres: 'talar', past: 'talade', sup: 'talat', group: '1', passPres: 'talas', passPast: 'talades', en: 'speak' },
  { inf: 'prata', imp: 'prata', pres: 'pratar', past: 'pratade', sup: 'pratat', group: '1', passPres: 'pratas', passPast: 'pratades', en: 'talk' },
  { inf: 'jobba', imp: 'jobba', pres: 'jobbar', past: 'jobbade', sup: 'jobbat', group: '1', passPres: 'jobbas', passPast: 'jobbades', en: 'work' },
  { inf: 'lyssna', imp: 'lyssna', pres: 'lyssnar', past: 'lyssnade', sup: 'lyssnat', group: '1', passPres: 'lyssnas', passPast: 'lyssnades', en: 'listen' },
  { inf: 'öppna', imp: 'öppna', pres: 'öppnar', past: 'öppnade', sup: 'öppnat', group: '1', passPres: 'öppnas', passPast: 'öppnades', en: 'open' },
  { inf: 'stanna', imp: 'stanna', pres: 'stannar', past: 'stannade', sup: 'stannat', group: '1', passPres: 'stannas', passPast: 'stannades', en: 'stay' },
  { inf: 'stänga', imp: 'stäng', pres: 'stänger', past: 'stängde', sup: 'stängt', group: '2a', passPres: 'stängs', passPast: 'stängdes', en: 'close' },
  { inf: 'ringa', imp: 'ring', pres: 'ringer', past: 'ringde', sup: 'ringt', group: '2a', passPres: 'rings', passPast: 'ringdes', en: 'call' },
  { inf: 'bygga', imp: 'bygg', pres: 'bygger', past: 'byggde', sup: 'byggt', group: '2a', passPres: 'byggs', passPast: 'byggdes', en: 'build' },
  { inf: 'behöva', imp: 'behöv', pres: 'behöver', past: 'behövde', sup: 'behövt', group: '2a', passPres: 'behövs', passPast: 'behövdes', en: 'need' },
  { inf: 'köpa', imp: 'köp', pres: 'köper', past: 'köpte', sup: 'köpt', group: '2b', passPres: 'köps', passPast: 'köptes', en: 'buy' },
  { inf: 'läsa', imp: 'läs', pres: 'läser', past: 'läste', sup: 'läst', group: '2b', passPres: 'läses', passPast: 'lästes', en: 'read' },
  { inf: 'åka', imp: 'åk', pres: 'åker', past: 'åkte', sup: 'åkt', group: '2b', passPres: 'åks', passPast: 'åktes', en: 'go/travel' },
  { inf: 'hjälpa', imp: 'hjälp', pres: 'hjälper', past: 'hjälpte', sup: 'hjälpt', group: '2b', passPres: 'hjälps', passPast: 'hjälptes', en: 'help' },
  { inf: 'köra', imp: 'kör', pres: 'kör', past: 'körde', sup: 'kört', group: '2a (-r stem)', passPres: 'körs', passPast: 'kördes', en: 'drive' },
  { inf: 'höra', imp: 'hör', pres: 'hör', past: 'hörde', sup: 'hört', group: '2a (-r stem)', passPres: 'hörs', passPast: 'hördes', en: 'hear' },
  { inf: 'lära', imp: 'lär', pres: 'lär', past: 'lärde', sup: 'lärt', group: '2a (-r stem)', passPres: 'lärs', passPast: 'lärdes', en: 'teach/learn' },
  { inf: 'bo', imp: 'bo', pres: 'bor', past: 'bodde', sup: 'bott', group: '3', passPres: 'bos', passPast: 'boddes', en: 'live' },
  { inf: 'tro', imp: 'tro', pres: 'tror', past: 'trodde', sup: 'trott', group: '3', passPres: 'tros', passPast: 'troddes', en: 'believe' },
  { inf: 'sy', imp: 'sy', pres: 'syr', past: 'sydde', sup: 'sytt', group: '3', passPres: 'sys', passPast: 'syddes', en: 'sew' },
  { inf: 'må', imp: 'må', pres: 'mår', past: 'mådde', sup: 'mått', group: '3', passPres: 'mås', passPast: 'måddes', en: 'feel' },
  { inf: 'skriva', imp: 'skriv', pres: 'skriver', past: 'skrev', sup: 'skrivit', group: '4', passPres: 'skrivs', passPast: 'skrevs', en: 'write' },
  { inf: 'dricka', imp: 'drick', pres: 'dricker', past: 'drack', sup: 'druckit', group: '4', passPres: 'dricks', passPast: 'dracks', en: 'drink' },
  { inf: 'äta', imp: 'ät', pres: 'äter', past: 'åt', sup: 'ätit', group: '4', passPres: 'äts', passPast: 'åts', en: 'eat' },
  { inf: 'sjunga', imp: 'sjung', pres: 'sjunger', past: 'sjöng', sup: 'sjungit', group: '4', passPres: 'sjungs', passPast: 'sjöngs', en: 'sing' },
  { inf: 'springa', imp: 'spring', pres: 'springer', past: 'sprang', sup: 'sprungit', group: '4', passPres: 'springs', passPast: 'sprangs', en: 'run' },
  { inf: 'sitta', imp: 'sitt', pres: 'sitter', past: 'satt', sup: 'suttit', group: '4', passPres: 'sitts', passPast: 'satts', en: 'sit' },
  { inf: 'gå', imp: 'gå', pres: 'går', past: 'gick', sup: 'gått', group: '4', passPres: 'gås', passPast: 'gicks', en: 'walk/go' },
  { inf: 'komma', imp: 'kom', pres: 'kommer', past: 'kom', sup: 'kommit', group: '4', passPres: 'koms', passPast: 'koms', en: 'come' },
  { inf: 'ta', imp: 'ta', pres: 'tar', past: 'tog', sup: 'tagit', group: '4', passPres: 'tas', passPast: 'togs', en: 'take' },
];

const STRONG_VERBS = [
  { inf: 'vara', pres: 'är', past: 'var', sup: 'varit', en: 'be' },
  { inf: 'ha', pres: 'har', past: 'hade', sup: 'haft', en: 'have' },
  { inf: 'göra', pres: 'gör', past: 'gjorde', sup: 'gjort', en: 'do/make' },
  { inf: 'gå', pres: 'går', past: 'gick', sup: 'gått', en: 'go/walk' },
  { inf: 'komma', pres: 'kommer', past: 'kom', sup: 'kommit', en: 'come' },
  { inf: 'se', pres: 'ser', past: 'såg', sup: 'sett', en: 'see' },
  { inf: 'säga', pres: 'säger', past: 'sa', sup: 'sagt', en: 'say' },
  { inf: 'ta', pres: 'tar', past: 'tog', sup: 'tagit', en: 'take' },
  { inf: 'ge', pres: 'ger', past: 'gav', sup: 'gett', en: 'give' },
  { inf: 'skriva', pres: 'skriver', past: 'skrev', sup: 'skrivit', en: 'write' },
  { inf: 'dricka', pres: 'dricker', past: 'drack', sup: 'druckit', en: 'drink' },
  { inf: 'sjunga', pres: 'sjunger', past: 'sjöng', sup: 'sjungit', en: 'sing' },
  { inf: 'flyga', pres: 'flyger', past: 'flög', sup: 'flugit', en: 'fly' },
  { inf: 'bjuda', pres: 'bjuder', past: 'bjöd', sup: 'bjudit', en: 'invite/offer' },
  { inf: 'sova', pres: 'sover', past: 'sov', sup: 'sovit', en: 'sleep' },
  { inf: 'äta', pres: 'äter', past: 'åt', sup: 'ätit', en: 'eat' },
  { inf: 'bli', pres: 'blir', past: 'blev', sup: 'blivit', en: 'become' },
  { inf: 'sitta', pres: 'sitter', past: 'satt', sup: 'suttit', en: 'sit' },
];

const POSSESSIVES = [
  { owner: 'jag (my)', en: 'min', ett: 'mitt', pl: 'mina' },
  { owner: 'du (your, sg.)', en: 'din', ett: 'ditt', pl: 'dina' },
  { owner: 'vi (our)', en: 'vår', ett: 'vårt', pl: 'våra' },
  { owner: 'ni (your, pl.)', en: 'er', ett: 'ert', pl: 'era' },
  { owner: '3rd person reflexive (own)', en: 'sin', ett: 'sitt', pl: 'sina' },
];

const REFLEXIVE_VERBS = [
  { verb: 'känner', rest: 'trött i dag', en: 'feel tired today' },
  { verb: 'lär', rest: 'svenska snabbt', en: 'learn Swedish quickly' },
  { verb: 'skyndar', rest: 'till tåget', en: 'hurry to the train' },
  { verb: 'sätter', rest: 'i soffan', en: 'sit down on the sofa' },
  { verb: 'tvättar', rest: 'före middagen', en: 'wash before dinner' },
  { verb: 'kläder på', rest: 'varmt', en: 'dress warmly' },
  { verb: 'gifter', rest: 'i sommar', en: 'get married this summer' },
  { verb: 'rakar', rest: 'på morgonen', en: 'shave in the morning' },
  { verb: 'lägger', rest: 'tidigt', en: 'go to bed early' },
];

const SUBJECT_REFLEXIVE = [
  { s: 'Jag', r: 'mig' },
  { s: 'Du', r: 'dig' },
  { s: 'Han', r: 'sig' },
  { s: 'Hon', r: 'sig' },
  { s: 'Vi', r: 'oss' },
  { s: 'Ni', r: 'er' },
  { s: 'De', r: 'sig' },
];

const PARTICLE_PAIRS = [
  { pv: 'tycka om', pres: 'tycker om', en: 'to like', sent: 'Jag ___ den här filmen.' },
  { pv: 'stänga av', pres: 'stänger av', en: 'to turn off', sent: 'Hon ___ lampan nu.' },
  { pv: 'sätta på', pres: 'sätter på', en: 'to turn on', sent: 'Han ___ kaffebryggaren.' },
  { pv: 'hälsa på', pres: 'hälsar på', en: 'to visit (a person)', sent: 'Vi ___ mormor i helgen.' },
  { pv: 'hålla med', pres: 'håller med', en: 'to agree', sent: 'Jag ___ dig helt.' },
  { pv: 'slå upp', pres: 'slår upp', en: 'to look up (in a book)', sent: 'Hon ___ ordet i ordboken.' },
  { pv: 'ge upp', pres: 'ger upp', en: 'to give up', sent: 'Han ___ aldrig.' },
  { pv: 'komma ihåg', pres: 'kommer ihåg', en: 'to remember', sent: 'Jag ___ ditt namn.' },
  { pv: 'glömma bort', pres: 'glömmer bort', en: 'to forget about', sent: 'Han ___ alltid nyckeln.' },
  { pv: 'känna igen', pres: 'känner igen', en: 'to recognize', sent: 'Jag ___ den där låten.' },
  { pv: 'börja om', pres: 'börjar om', en: 'to start over', sent: 'Vi ___ från början.' },
  { pv: 'ta bort', pres: 'tar bort', en: 'to remove', sent: 'Han ___ tallriken från bordet.' },
];

export function buildGroup1() {
  const topics = {};
  const moduleExams = {};

  // ── 1. PRONOUNS ─────────────────────────────────────────────────────────
  topics['pron-personal'] = expandPatterns('pron-personal', PRONOUN_PERSONAL, [
    (p) => ({
      prompt: `Choose the object pronoun for "${p.enObj}": "${p.sentObj}"`,
      correct: p.obj,
      distractors: [p.subj, 'sin', 'sitt', 'oss', 'er', 'dem', 'honom', 'henne'].filter((x) => x !== p.obj),
      explanation: `After the verb, Swedish uses the object form "${p.obj}" (subject form: "${p.subj}").`,
    }),
    (p) => ({
      prompt: `After a preposition, choose the right form for "${p.enObj}": "${p.sentPrep}"`,
      correct: p.obj,
      distractors: [p.subj, 'sig', 'min', 'din', 'hans', 'hennes'].filter((x) => x !== p.obj),
      explanation: `Every preposition requires the object form "${p.obj}".`,
    }),
    (p) => ({
      prompt: `What is the subject form corresponding to "${p.obj}"?`,
      correct: p.subj,
      distractors: [p.obj, 'sig', 'sin', 'vi', 'ni', 'de', 'han', 'hon'].filter((x) => x !== p.subj),
      explanation: `"${p.subj}" is the subject form; "${p.obj}" is the object form.`,
    }),
    (p) => ({
      prompt: `Choose the correct subject pronoun for "${p.enSubj}": "___ bor i Sverige."`,
      correct: p.subj,
      distractors: [p.obj, 'min', 'din', 'sig', 'oss', 'dem', 'er'].filter((x) => x !== p.subj),
      explanation: `Use the subject form "${p.subj}" before the finite verb.`,
    }),
  ], 50);

  // Top up pron-personal with den/det/de/dem noun replacements
  if (topics['pron-personal'].length < 50) {
    const extra = expandPatterns('pron-personal', PRONOUN_THINGS, [
      (x) => ({
        prompt: `Replace "${x.noun}" (${x.en}): "${x.sent}"`,
        correct: x.pron,
        distractors: [x.wrong, 'han', 'hon', 'sig'],
        explanation: `"${x.noun}" requires "${x.pron}" to match its gender/number.`,
      }),
      (x) => ({
        prompt: `Which personal pronoun refers back to "${x.noun}"?`,
        correct: x.pron,
        distractors: [x.wrong, 'hen', 'honom', 'henne'],
        explanation: `Match en-words to "den", ett-words to "det", and plurals to "de/dem".`,
      }),
    ], 50);
    topics['pron-personal'] = finalizeBank([...topics['pron-personal'], ...extra], {
      prefix: 'pron-personal',
      topicId: 'pron-personal',
      targetCount: 50,
    });
  }

  const nounSamples = [
    { w: 'bil', g: 'en', en: 'car' }, { w: 'bok', g: 'en', en: 'book' },
    { w: 'hus', g: 'ett', en: 'house' }, { w: 'bord', g: 'ett', en: 'table' },
    { w: 'böcker', g: 'pl', en: 'books' }, { w: 'nycklar', g: 'pl', en: 'keys' },
    { w: 'äpple', g: 'ett', en: 'apple' }, { w: 'jacka', g: 'en', en: 'jacket' },
    { w: 'skor', g: 'pl', en: 'shoes' }, { w: 'rum', g: 'ett', en: 'room' },
  ];

  topics['pron-possessive'] = expandPatterns('pron-possessive', POSSESSIVES, [
    (p, pass, i) => {
      const n = nounSamples[i % nounSamples.length];
      const ans = n.g === 'en' ? p.en : n.g === 'ett' ? p.ett : p.pl;
      return {
        prompt: `Choose the right form of "${p.owner}" before "${n.w}" (${n.en}): "___ ${n.w}"`,
        correct: ans,
        distractors: [p.en, p.ett, p.pl, 'hans', 'hennes', 'deras'].filter((x) => x !== ans),
        explanation: `"${n.w}" is ${n.g === 'pl' ? 'plural' : `an ${n.g}-word`}, so "${p.owner}" takes "${ans}" and the noun stays indefinite.`,
      };
    },
    (p, pass, i) => {
      const n = nounSamples[(i + 3) % nounSamples.length];
      const ans = n.g === 'en' ? p.en : n.g === 'ett' ? p.ett : p.pl;
      return {
        prompt: `Complete the sentence using "${p.owner}": "Här ligger ___ ${n.w}."`,
        correct: ans,
        distractors: [p.en, p.ett, p.pl, 'sig', 'dess'].filter((x) => x !== ans),
        explanation: `Agree with "${n.w}" (${n.g}): "${ans} ${n.w}".`,
      };
    },
    (p, pass, i) => {
      const n = nounSamples[(i + 5) % nounSamples.length];
      const ans = n.g === 'en' ? p.en : n.g === 'ett' ? p.ett : p.pl;
      return {
        prompt: `Pick the correct possessive + noun pair (${p.owner}, ${n.en}):`,
        correct: `${ans} ${n.w}`,
        distractors: [`${p.en} ${n.w}en`, `${p.ett} ${n.w}`, `${p.pl} ${n.w}`, `${ans} ${n.w}et`].filter((x) => x !== `${ans} ${n.w}`),
        explanation: `After a possessive, use "${ans}" and keep "${n.w}" indefinite.`,
      };
    },
    (p, pass, i) => {
      const n = nounSamples[(i + 7) % nounSamples.length];
      const ans = n.g === 'en' ? p.en : n.g === 'ett' ? p.ett : p.pl;
      return {
        prompt: `Fill in "${p.owner}" before "${n.w}" (${n.en}): "Jag ser ___ ${n.w}."`,
        correct: ans,
        distractors: [p.en, p.ett, p.pl, 'sig', 'deras'].filter((x) => x !== ans),
        explanation: `Match "${n.w}" (${n.g}): "${ans} ${n.w}".`,
      };
    },
    (p, pass, i) => {
      const n = nounSamples[(i + 2) % nounSamples.length];
      const ans = n.g === 'en' ? p.en : n.g === 'ett' ? p.ett : p.pl;
      return {
        prompt: `Which possessive matches "${n.w}" (${n.g}) for "${p.owner}"?`,
        correct: ans,
        distractors: [p.en, p.ett, p.pl, 'hans', 'hennes'].filter((x) => x !== ans),
        explanation: `Use "${ans}" with "${n.w}" (${n.g}).`,
      };
    },
  ], 50);

  // Add sin/sitt/sina vs hans/hennes/deras contrast questions to pron-possessive
  const sinVsNon = [
    { prompt: 'Erik tvättar ___ bil. (his own car)', correct: 'sin', dist: ['hans', 'sitt', 'sina'], exp: 'Refers back to subject Erik; "bil" is an en-word.' },
    { prompt: 'Erik tvättar ___ bil. (another man\'s car)', correct: 'hans', dist: ['sin', 'sitt', 'deras'], exp: 'Different owner from subject Erik → use "hans".' },
    { prompt: 'Anna älskar ___ katt. (her own cat)', correct: 'sin', dist: ['hennes', 'sitt', 'sina'], exp: 'Subject Anna owns the en-word "katt" → "sin".' },
    { prompt: 'Anna tror att ___ bror kommer snart. (her own brother)', correct: 'hennes', dist: ['sin', 'sitt', 'hans'], exp: 'Inside the att-clause, "hennes bror" is the subject, so "sin" is forbidden.' },
    { prompt: 'Maria tog med ___ pass. (her own passport, ett-word)', correct: 'sitt', dist: ['sin', 'hennes', 'sina'], exp: 'Reflexive possessive for ett-word "pass" is "sitt".' },
    { prompt: 'Barnen leker med ___ leksaker. (their own toys)', correct: 'sina', dist: ['deras', 'sin', 'sitt'], exp: 'Plural reflexive possessive pointing back to "Barnen".' },
    { prompt: 'De säger att ___ flyg är sent. (their own flight)', correct: 'deras', dist: ['sitt', 'sin', 'sina'], exp: 'Possessive is part of the subordinate-clause subject → use "deras".' },
    { prompt: '___ hund heter Bamse. (His dog)', correct: 'Hans', dist: ['Sin', 'Sitt', 'Sina'], exp: '"Sin" can never be inside the subject of its own clause.' },
    { prompt: 'Sara besökte ___ mormor. (her own grandmother)', correct: 'sin', dist: ['hennes', 'sitt', 'sina'], exp: 'Same-clause subject Sara → "sin mormor".' },
    { prompt: 'Per gillar ___ nya hus. (his own new house)', correct: 'sitt', dist: ['hans', 'sin', 'sina'], exp: '"Hus" is an ett-word owned by subject Per → "sitt".' },
  ];
  topics['pron-possessive'] = finalizeBank([
    ...sinVsNon.map((x, i) => makeMcq({ id: `pp-sin-${i}`, topicId: 'pron-possessive', prompt: x.prompt, correct: x.correct, distractors: x.dist, explanation: x.exp })),
    ...topics['pron-possessive'],
  ], { prefix: 'pron-possessive', topicId: 'pron-possessive', targetCount: 50 });

  topics['pron-reflexive'] = expandPatterns('pron-reflexive', SUBJECT_REFLEXIVE, [
    (sr, pass, i) => {
      const rv = REFLEXIVE_VERBS[i % REFLEXIVE_VERBS.length];
      return {
        prompt: `Complete with the reflexive pronoun: "${sr.s} ${rv.verb} ___ ${rv.rest}." (${rv.en})`,
        correct: sr.r,
        distractors: ['mig', 'dig', 'sig', 'oss', 'er', 'honom', 'henne', 'dem'].filter((x) => x !== sr.r),
        explanation: `With subject "${sr.s}", the reflexive pronoun is "${sr.r}".`,
      };
    },
    (sr, pass, i) => {
      const rv = REFLEXIVE_VERBS[(i + 2) % REFLEXIVE_VERBS.length];
      return {
        prompt: `Which reflexive form matches "${sr.s}" in "${sr.s} ${rv.verb} ___"?`,
        correct: sr.r,
        distractors: ['jag', 'du', 'han', 'hon', 'sig', 'oss', 'er', 'mig', 'dig'].filter((x) => x !== sr.r),
        explanation: `3rd person (han/hon/de) always uses "sig"; 1st/2nd match their object forms.`,
      };
    },
    (sr, pass, i) => {
      const rv = REFLEXIVE_VERBS[(i + 5) % REFLEXIVE_VERBS.length];
      return {
        prompt: `Choose the grammatically correct Swedish sentence:`,
        correct: `${sr.s} ${rv.verb} ${sr.r} ${rv.rest}.`,
        distractors: [
          `${sr.s} ${rv.verb} ${rv.rest}.`,
          `${sr.s} ${rv.verb} ${sr.r === 'sig' ? 'honom' : 'sig'} ${rv.rest}.`,
          `${sr.s} ${rv.verb} ${sr.s.toLowerCase()} ${rv.rest}.`,
        ],
        explanation: `This verb requires the reflexive pronoun "${sr.r}" for subject "${sr.s}".`,
      };
    },
    (sr, pass, i) => {
      const rv = REFLEXIVE_VERBS[(i + 1) % REFLEXIVE_VERBS.length];
      return {
        prompt: `Fill in the missing reflexive pronoun (${rv.en}): "${sr.s} ${rv.verb} ___ ${rv.rest}."`,
        correct: sr.r,
        distractors: ['mig', 'dig', 'sig', 'oss', 'er', 'dem'].filter((x) => x !== sr.r),
        explanation: `Subject "${sr.s}" pairs with reflexive "${sr.r}".`,
      };
    },
  ], 50);

  const REL_ITEMS = [
    { prompt: 'Mannen ___ bor här är läkare.', ans: 'som', dist: ['vem', 'vars', 'vilket'], exp: 'Default relative pronoun for people and things is "som".' },
    { prompt: 'Boken ___ ligger på bordet är min.', ans: 'som', dist: ['vad', 'där', 'dit'], exp: '"som" is mandatory when it acts as the subject.' },
    { prompt: 'Kvinnan ___ bil blev stulen ringde polisen.', ans: 'vars', dist: ['som', 'vems', 'vilken'], exp: '"vars" means "whose" (relative possessive).' },
    { prompt: 'Jag har en vän ___ syster bor i Lund.', ans: 'vars', dist: ['som', 'hans', 'hennes'], exp: '"vars" never changes form for gender or number.' },
    { prompt: 'Staden ___ jag växte upp är liten.', ans: 'där', dist: ['dit', 'var', 'som'], exp: 'Static location ("where") uses "där".' },
    { prompt: 'Ön ___ vi åker varje sommar ligger i norr.', ans: 'dit', dist: ['där', 'vart', 'som'], exp: 'Direction toward a place ("where to") uses "dit".' },
    { prompt: 'Det regnade hela dagen, ___ var tråkigt.', ans: 'vilket', dist: ['som', 'vad', 'vilken'], exp: 'Use "vilket" to refer back to an entire previous clause.' },
    { prompt: 'Restaurangen ___ vi ska gå i kväll är ny.', ans: 'dit', dist: ['där', 'var', 'vars'], exp: 'Motion toward the restaurant takes "dit".' },
    { prompt: 'Kaféet ___ vi träffades är stängt.', ans: 'där', dist: ['dit', 'som', 'vad'], exp: 'Static meeting location takes "där".' },
    { prompt: 'Han kom i tid, ___ förvånade oss alla.', ans: 'vilket', dist: ['som', 'vad', 'vars'], exp: '"vilket" comments on the whole preceding clause.' },
    { prompt: 'Pojken ___ hund skäller bor granne med oss.', ans: 'vars', dist: ['vems', 'som', 'där'], exp: '"vars" expresses possession inside a relative clause.' },
    { prompt: 'Hunden ___ skäller heter Rocky.', ans: 'som', dist: ['vad', 'vem', 'där'], exp: 'Use "som" for animals and things too.' },
    { prompt: 'Landet ___ de flyttade förra året är kallt.', ans: 'dit', dist: ['där', 'varifrån', 'vars'], exp: 'Movement ("flytta") to a place uses "dit".' },
    { prompt: 'Parken ___ barnen leker ligger nära skolan.', ans: 'där', dist: ['dit', 'vilket', 'som'], exp: 'No movement → "där".' },
    { prompt: 'Hon klarade provet, ___ gjorde henne glad.', ans: 'vilket', dist: ['som', 'vad', 'där'], exp: 'Refers to the whole clause "Hon klarade provet".' },
    { prompt: 'Läraren ___ hjälpte mig är mycket snäll.', ans: 'som', dist: ['vem', 'vars', 'vilket'], exp: 'Subject of the relative clause → "som".' },
    { prompt: 'Grannen ___ cykel försvann är ledsen.', ans: 'vars', dist: ['som', 'vems', 'där'], exp: 'Relative possessive "whose" = "vars".' },
    { prompt: 'Stugan ___ vi brukar sova är röd.', ans: 'där', dist: ['dit', 'som', 'vilket'], exp: 'Static location ("sova i stugan") → "där".' },
  ];
  topics['pron-relative'] = expandPatterns('pron-relative', REL_ITEMS, [
    (x) => ({ prompt: `Fill in the relative pronoun: "${x.prompt}"`, correct: x.ans, distractors: x.dist, explanation: x.exp }),
    (x) => ({ prompt: `Which relative word fits correctly here? "${x.prompt}"`, correct: x.ans, distractors: x.dist, explanation: x.exp }),
    (x) => ({ prompt: `Choose the right connector to complete: "${x.prompt}"`, correct: x.ans, distractors: x.dist, explanation: x.exp }),
  ], 50);

  const DEMO_NOUNS = [
    { n: 'boken', indef: 'bok', g: 'en', en: 'book' }, { n: 'bilen', indef: 'bil', g: 'en', en: 'car' },
    { n: 'stolen', indef: 'stol', g: 'en', en: 'chair' }, { n: 'jackan', indef: 'jacka', g: 'en', en: 'jacket' },
    { n: 'huset', indef: 'hus', g: 'ett', en: 'house' }, { n: 'bordet', indef: 'bord', g: 'ett', en: 'table' },
    { n: 'äpplet', indef: 'äpple', g: 'ett', en: 'apple' }, { n: 'rummet', indef: 'rum', g: 'ett', en: 'room' },
    { n: 'böckerna', indef: 'böcker', g: 'pl', en: 'books' }, { n: 'bilarna', indef: 'bilar', g: 'pl', en: 'cars' },
    { n: 'skorna', indef: 'skor', g: 'pl', en: 'shoes' }, { n: 'äpplena', indef: 'äpplen', g: 'pl', en: 'apples' },
  ];
  topics['pron-demonstrative'] = expandPatterns('pron-demonstrative', DEMO_NOUNS, [
    (x) => {
      const ans = x.g === 'en' ? 'den här' : x.g === 'ett' ? 'det här' : 'de här';
      return {
        prompt: `How do you say "this/these ${x.en}" in everyday Swedish? ("___ ${x.n}")`,
        correct: ans,
        distractors: ['den här', 'det här', 'de här', 'denna', 'detta'].filter((d) => d !== ans),
        explanation: `Everyday "${ans}" pairs with the definite noun "${x.n}".`,
      };
    },
    (x) => {
      const ans = x.g === 'en' ? 'den där' : x.g === 'ett' ? 'det där' : 'de där';
      return {
        prompt: `How do you say "that/those ${x.en}" in everyday Swedish? ("___ ${x.n}")`,
        correct: ans,
        distractors: ['den där', 'det där', 'de där', 'denna', 'dessa'].filter((d) => d !== ans),
        explanation: `Use "${ans}" with definite "${x.n}".`,
      };
    },
    (x) => {
      const ans = x.g === 'en' ? 'denna' : x.g === 'ett' ? 'detta' : 'dessa';
      return {
        prompt: `Choose the formal demonstrative before indefinite "${x.indef}" (${x.en}):`,
        correct: ans,
        distractors: ['denna', 'detta', 'dessa', 'den här'].filter((d) => d !== ans),
        explanation: `Formal "${ans}" keeps the noun indefinite: "${ans} ${x.indef}".`,
      };
    },
    (x) => {
      const d = x.g === 'en' ? 'den här' : x.g === 'ett' ? 'det här' : 'de här';
      const formal = x.g === 'en' ? 'denna' : x.g === 'ett' ? 'detta' : 'dessa';
      return {
        prompt: `Pick the grammatically correct phrase for "this/these ${x.en}":`,
        correct: `${d} ${x.n}`,
        distractors: [`${d} ${x.indef}`, `${formal} ${x.n}`, `${x.g === 'en' ? 'det här' : 'den här'} ${x.n}`],
        explanation: `Everyday "${d}" requires the definite noun "${x.n}".`,
      };
    },
    (x) => {
      const formal = x.g === 'en' ? 'denna' : x.g === 'ett' ? 'detta' : 'dessa';
      return {
        prompt: `Pick the correct FORMAL phrase for "this/these ${x.en}":`,
        correct: `${formal} ${x.indef}`,
        distractors: [`${formal} ${x.n}`, `${x.g === 'en' ? 'detta' : 'denna'} ${x.indef}`, `${x.g === 'pl' ? 'denna' : 'dessa'} ${x.indef}`],
        explanation: `Formal "${formal}" takes the indefinite noun "${x.indef}".`,
      };
    },
  ], 50);

  const INTERR_ITEMS = [
    { p: '___ kommer på festen i kväll? (Who)', a: 'Vem', d: ['Vad', 'Vems', 'Vilken'], e: '"Vem" asks about a person (who).' },
    { p: '___ mobil ringer på bordet? (Whose)', a: 'Vems', d: ['Vem', 'Vilken', 'Vad'], e: '"Vems" asks about ownership (whose).' },
    { p: '___ betyder det här ordet? (What)', a: 'Vad', d: ['Vem', 'Vilket', 'Vems'], e: '"Vad" asks "what".' },
    { p: '___ buss går till stationen? (en buss)', a: 'Vilken', d: ['Vilket', 'Vilka', 'Vad'], e: '"Buss" is an en-word → "Vilken".' },
    { p: '___ tåg tar vi till Malmö? (ett tåg)', a: 'Vilket', d: ['Vilken', 'Vilka', 'Vem'], e: '"Tåg" is an ett-word → "Vilket".' },
    { p: '___ skor vill du köpa? (plural)', a: 'Vilka', d: ['Vilken', 'Vilket', 'Vad'], e: 'Plural nouns take "Vilka".' },
    { p: 'Vet du vem ___ ringde nyss?', a: 'som', d: ['att', 'vad', 'vem'], e: 'Indirect subject question requires "som" after "vem".' },
    { p: 'Jag vet inte vad ___ hände i går.', a: 'som', d: ['om', 'att', 'det'], e: 'Subject question word "vad" inside a bisats takes "som".' },
    { p: '___ dag passar dig bäst? (en dag)', a: 'Vilken', d: ['Vilket', 'Vilka', 'Vems'], e: '"Dag" is an en-word → "Vilken".' },
    { p: '___ språk pratar ni hemma? (ett språk)', a: 'Vilket', d: ['Vilken', 'Vilka', 'Vad'], e: '"Språk" is an ett-word → "Vilket".' },
    { p: '___ böcker har du läst? (plural)', a: 'Vilka', d: ['Vilket', 'Vilken', 'Vem'], e: 'Plural "böcker" takes "Vilka".' },
    { p: '___ jacka ligger i hallen? (Whose)', a: 'Vems', d: ['Vem', 'Vilken', 'Vad'], e: '"Vems" asks whose item it is.' },
    { p: '___ fint väder vi har i dag! (ett väder)', a: 'Vilket', d: ['Vilken', 'Vilka', 'Vad'], e: 'Exclamation with ett-word "väder" → "Vilket".' },
    { p: '___ rolig idé! (en idé)', a: 'Vilken', d: ['Vilket', 'Vilka', 'Vem'], e: 'Exclamation with en-word "idé" → "Vilken".' },
    { p: '___ bor du tillsammans med? (Who)', a: 'Vem', d: ['Vad', 'Vems', 'Vilken'], e: 'Asking about a person → "Vem".' },
    { p: '___ gör du på fritiden? (What)', a: 'Vad', d: ['Vem', 'Vilken', 'Vems'], e: 'Asking about an activity → "Vad".' },
    { p: 'Kan du säga vilken buss ___ går först?', a: 'som', d: ['att', 'den', 'om'], e: 'Subject in indirect question needs "som".' },
  ];
  topics['pron-interrogative'] = expandPatterns('pron-interrogative', INTERR_ITEMS, [
    (x) => ({ prompt: `Choose the right question word: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the Swedish question: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which word fits accurately? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  const INDEF_ITEMS = [
    { p: 'Är det ___ hemma? (anyone)', a: 'någon', d: ['något', 'några', 'ingen'], e: 'Unspecified person → "någon".' },
    { p: 'Jag hörde ___ konstigt. (something)', a: 'något', d: ['någon', 'några', 'inget'], e: 'Unspecified thing → "något".' },
    { p: 'Har du ___ syskon? (any, plural)', a: 'några', d: ['någon', 'något', 'inga'], e: 'Plural "any/some" → "några".' },
    { p: 'Hon har ___ tid i dag. (no, en tid)', a: 'ingen', d: ['inget', 'inga', 'någon'], e: 'Single verb + en-word → "ingen".' },
    { p: 'Det finns ___ kaffe kvar. (no, ett kaffe)', a: 'inget', d: ['ingen', 'inga', 'något'], e: 'Uncountable/ett-word → "inget".' },
    { p: 'De har ___ pengar med sig. (no, plural)', a: 'inga', d: ['ingen', 'inget', 'några'], e: '"Pengar" is plural → "inga".' },
    { p: 'Jag kan inte hitta ___ nycklar. (any, two verbs)', a: 'några', d: ['inga', 'någon', 'inget'], e: 'With two verbs, split negation into "inte ... några".' },
    { p: '___ lär sig mycket av att läsa. (One / people in general)', a: 'Man', d: ['En', 'Ens', 'Alla'], e: 'Impersonal subject is "man".' },
    { p: 'Regnet gör ___ trött. (object form of "man")', a: 'en', d: ['man', 'ens', 'sig'], e: 'Object form of impersonal "man" is "en".' },
    { p: 'Det påverkar ___ humör. (possessive of "man")', a: 'ens', d: ['man', 'en', 'sin'], e: 'Possessive form of impersonal "man" is "ens".' },
    { p: '___ var glada efter konserten. (Everyone)', a: 'Alla', d: ['Allt', 'All', 'Varje'], e: '"Alla" means "everyone".' },
    { p: '___ är klart inför resan. (Everything)', a: 'Allt', d: ['Alla', 'All', 'Något'], e: '"Allt" means "everything".' },
    { p: 'Kan jag få en ___ kopp? (another, en kopp)', a: 'annan', d: ['annat', 'andra', 'ingen'], e: 'En-word takes "annan".' },
    { p: 'Vi provar ett ___ ställe. (another, ett ställe)', a: 'annat', d: ['annan', 'andra', 'något'], e: 'Ett-word takes "annat".' },
    { p: 'Hon gillar ___ böcker än jag. (other, plural)', a: 'andra', d: ['annan', 'annat', 'alla'], e: 'Plural takes "andra".' },
    { p: 'Han tränar ___ dag. (every)', a: 'varje', d: ['alla', 'all', 'några'], e: '"Varje" pairs with singular indefinite nouns.' },
    { p: 'Jag vill inte ha ___ socker. (any, two verbs)', a: 'något', d: ['inget', 'ingen', 'några'], e: 'Two verbs ("vill inte ha") require "inte ... något".' },
  ];
  topics['pron-indefinite'] = expandPatterns('pron-indefinite', INDEF_ITEMS, [
    (x) => ({ prompt: `Choose the right indefinite pronoun: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the sentence: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the accurate Swedish form: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  moduleExams['cat-pronouns'] = finalizeBank([
    makeMcq({ topicId: 'pron-possessive', prompt: 'Which sentence means "Anna loves her own dog"?', correct: 'Anna älskar sin hund.', distractors: ['Anna älskar hennes hund.', 'Anna älskar sitt hund.', 'Anna älskar sina hund.'], explanation: 'Subject Anna + own en-word → "sin hund".' }),
    makeMcq({ topicId: 'pron-personal', prompt: 'In writing, which is correct for "We helped them"?', correct: 'Vi hjälpte dem.', distractors: ['Vi hjälpte de.', 'Vi hjälpte sig.', 'Vi hjälpte deras.'], explanation: 'Object form of "de" is "dem" (test with "oss").' }),
    makeMcq({ topicId: 'pron-possessive', prompt: 'Complete: "Peter säger att ___ bil är trasig." (his own car)', correct: 'hans', distractors: ['sin', 'sitt', 'honom'], explanation: 'Inside the att-clause, "hans bil" is the subject → never "sin".' }),
    makeMcq({ topicId: 'pron-reflexive', prompt: 'Choose the right sentence for "They hurry home":', correct: 'De skyndar sig hem.', distractors: ['De skyndar dem hem.', 'De skyndar hem.', 'De skyndar sina hem.'], explanation: '3rd-person reflexive is always "sig".' }),
    makeMcq({ topicId: 'pron-relative', prompt: 'Complete: "Kvinnan ___ väska ligger här är ny." (whose)', correct: 'vars', distractors: ['vems', 'som', 'vilken'], explanation: 'Relative possessive "whose" is "vars".' }),
    makeMcq({ topicId: 'pron-relative', prompt: 'Complete: "Ön ___ de flyttar i höst heter Gotland."', correct: 'dit', distractors: ['där', 'var', 'som'], explanation: 'Movement toward the island takes "dit".' }),
    makeMcq({ topicId: 'pron-interrogative', prompt: 'Complete the indirect question: "Jag vet inte vem ___ kom."', correct: 'som', distractors: ['att', 'vem', 'om'], explanation: 'Subject question words in a bisats require "som".' }),
    makeMcq({ topicId: 'pron-demonstrative', prompt: 'Pick the correct phrase for "this house" (everyday):', correct: 'det här huset', distractors: ['detta huset', 'det här hus', 'den här huset'], explanation: '"det här" pairs with definite "huset".' }),
    makeMcq({ topicId: 'pron-demonstrative', prompt: 'Pick the correct FORMAL phrase for "these books":', correct: 'dessa böcker', distractors: ['dessa böckerna', 'detta böcker', 'de här böcker'], explanation: 'Formal "dessa" keeps the noun indefinite.' }),
    makeMcq({ topicId: 'pron-indefinite', prompt: 'Choose the natural two-verb negative sentence:', correct: 'Jag vill inte ha någon kaka.', distractors: ['Jag vill ha ingen kaka.', 'Jag inte vill ha någon kaka.', 'Jag vill inte ha ingen kaka.'], explanation: 'Two verbs require "inte ... någon/något/några".' }),
    makeMcq({ topicId: 'pron-indefinite', prompt: 'What is the object form of impersonal "man"?', correct: 'en', distractors: ['man', 'ens', 'sig'], explanation: 'Subject "man", object "en", possessive "ens".' }),
    makeMcq({ topicId: 'pron-personal', prompt: 'Replace "ett fönster" in: "Hon öppnade fönstret och stängde ___."', correct: 'det', distractors: ['den', 'de', 'dem'], explanation: '"Fönster" is an ett-word → "det".' }),
    makeMcq({ topicId: 'pron-interrogative', prompt: 'Complete: "___ nycklar är det här?" (Whose)', correct: 'Vems', distractors: ['Vars', 'Vem', 'Vilka'], explanation: 'Direct question "whose" is "Vems" (relative is "vars").' }),
    makeMcq({ topicId: 'pron-possessive', prompt: 'Complete: "Han tog med ___ pass och ___ biljetter." (own)', correct: 'sitt / sina', distractors: ['sin / sina', 'hans / hans', 'sitt / sin'], explanation: '"Pass" is ett-word (sitt); "biljetter" is plural (sina).' }),
    makeMcq({ topicId: 'pron-reflexive', prompt: 'What does "Hon känner sig glad" mean?', correct: 'She feels happy.', distractors: ['She knows herself.', 'She knows her.', 'She feels her.'], explanation: '"känna sig" = to feel.' }),
    makeMcq({ topicId: 'pron-relative', prompt: 'Complete: "Alla kom i tid, ___ gjorde oss glada."', correct: 'vilket', distractors: ['som', 'vad', 'där'], explanation: '"vilket" refers to an entire preceding clause.' }),
    makeMcq({ topicId: 'pron-personal', prompt: 'After "utan" (without), choose "her":', correct: 'henne', distractors: ['hon', 'hennes', 'sig'], explanation: 'Prepositions take the object form "henne".' }),
    makeMcq({ topicId: 'pron-demonstrative', prompt: 'Complete: "De ___ skorna är bekväma." (near)', correct: 'här', distractors: ['där', 'dessa', 'denna'], explanation: 'Near plural everyday demonstrative is "de här".' }),
    makeMcq({ topicId: 'pron-indefinite', prompt: 'Complete: "Hon köpte en ___ tröja." (another, en tröja)', correct: 'annan', distractors: ['annat', 'andra', 'varje'], explanation: 'En-word → "annan".' }),
    makeMcq({ topicId: 'pron-interrogative', prompt: 'Complete: "___ språk talar du?" (ett språk)', correct: 'Vilket', distractors: ['Vilken', 'Vilka', 'Vad'], explanation: 'Ett-word → "Vilket".' }),
    makeMcq({ topicId: 'pron-possessive', prompt: 'Which phrase is correct?', correct: 'vårt nya hus', distractors: ['vårt nytt hus', 'vårt nya huset', 'vår nya hus'], explanation: 'Possessive "vårt" + definite adjective "nya" + indefinite noun "hus".' }),
    makeMcq({ topicId: 'pron-reflexive', prompt: 'Complete: "Vi måste skynda ___!"', correct: 'oss', distractors: ['vi', 'sig', 'er'], explanation: '1st-person plural reflexive is "oss".' }),
    makeMcq({ topicId: 'pron-relative', prompt: 'In which sentence can "som" be dropped?', correct: 'Filmen som jag såg var bra.', distractors: ['Filmen som vann var bra.', 'Pojken som sprang var snabb.', 'Katten som sover är söt.'], explanation: '"som" can only be omitted when it is the object of the relative clause.' }),
    makeMcq({ topicId: 'pron-indefinite', prompt: 'Choose the right sentence:', correct: 'Kylan gör en trött.', distractors: ['Kylan gör man trött.', 'Kylan gör sig trött.', 'Kylan gör ens trött.'], explanation: 'Impersonal object form is "en".' }),
    makeMcq({ topicId: 'pron-personal', prompt: 'Which sentence correctly uses "de" (subject)?', correct: 'De spelar fotboll.', distractors: ['Dem spelar fotboll.', 'Oss spelar fotboll.', 'Dem gör det.'], explanation: 'Use "de" as the subject (test with "vi").' }),
    makeMcq({ topicId: 'pron-possessive', prompt: 'Complete: "Barnen bor i ___ eget rum." (their own room, ett rum)', correct: 'sitt', distractors: ['sin', 'deras', 'sina'], explanation: 'Subject "Barnen" + singular ett-word "rum" → "sitt".' }),
    makeMcq({ topicId: 'pron-interrogative', prompt: 'What does "Vad gör du?" mean?', correct: 'What are you doing?', distractors: ['Who are you?', 'Whose is this?', 'Which one do you do?'], explanation: '"Vad" means "what".' }),
    makeMcq({ topicId: 'pron-demonstrative', prompt: 'Complete: "Jag vill se ___ filmen." (that movie)', correct: 'den där', distractors: ['det där', 'denna', 'de där'], explanation: '"Film" is an en-word → "den där filmen".' }),
    makeMcq({ topicId: 'pron-relative', prompt: 'Complete: "Det är huset ___ vi bodde i fjol."', correct: 'där', distractors: ['dit', 'vars', 'vilken'], explanation: 'Static location ("bodde") uses "där".' }),
    makeMcq({ topicId: 'pron-reflexive', prompt: 'Complete: "Har ni lärt ___ svenska än?"', correct: 'er', distractors: ['ni', 'sig', 'oss'], explanation: '2nd-person plural reflexive is "er".' }),
  ], { prefix: 'cat-pronouns-exam', topicId: 'cat-pronouns', targetCount: 30 });

  // ── 2. NOUNS ────────────────────────────────────────────────────────────
  topics['noun-gender'] = expandPatterns('noun-gender', NOUNS, [
    (n) => ({
      prompt: `Choose the right indefinite article for "${n.base}" (${n.en}):`,
      correct: n.art,
      distractors: [n.art === 'en' ? 'ett' : 'en', 'den', 'det'],
      explanation: `"${n.art} ${n.base}" — ${n.art === 'en' ? 'common gender (utrum)' : 'neuter gender (neutrum)'}.`,
    }),
    (n) => ({
      prompt: `Which indefinite phrase is correct for "a/an ${n.en}"?`,
      correct: `${n.art} ${n.base}`,
      distractors: [`${n.art === 'en' ? 'ett' : 'en'} ${n.base}`, `${n.art} ${n.def}`, `de ${n.base}`],
      explanation: `Always learn "${n.art} ${n.base}" together as a pair.`,
    }),
  ], 50);

  topics['noun-four-forms'] = expandPatterns('noun-four-forms', NOUNS, [
    (n) => ({
      prompt: `What is the singular definite form of "${n.art} ${n.base}" (${n.en})?`,
      correct: n.def,
      distractors: [n.base, n.pl, n.plDef, n.art === 'en' ? `${n.base}et` : `${n.base}en`].filter((x) => x !== n.def),
      explanation: `${n.art} ${n.base} → ${n.def} → ${n.pl} → ${n.plDef}.`,
    }),
    (n) => ({
      prompt: `What is the plural definite form of "${n.art} ${n.base}" (plural: ${n.pl})?`,
      correct: n.plDef,
      distractors: [n.pl, n.def, `${n.base}arna`, `${n.base}en`, `${n.pl}er`].filter((x) => x !== n.plDef),
      explanation: `The four forms are: ${n.base}, ${n.def}, ${n.pl}, ${n.plDef}.`,
    }),
  ], 50);

  topics['noun-plurals'] = expandPatterns('noun-plurals', NOUNS, [
    (n) => ({
      prompt: `What is the plural indefinite form of "${n.art} ${n.base}" (${n.en})?`,
      correct: n.pl,
      distractors: [`${n.base}s`, `${n.base}ar`, `${n.base}er`, `${n.base}or`, `${n.base}n`, n.def].filter((x) => x !== n.pl),
      explanation: `"${n.art} ${n.base}" belongs to group ${n.group}: ${n.pl}.`,
    }),
    (n) => ({
      prompt: `Complete: "Det finns många ___ här." (${n.en})`,
      correct: n.pl,
      distractors: [n.base, n.def, n.plDef, `${n.base}s`].filter((x) => x !== n.pl),
      explanation: `After "många", use the plural indefinite form "${n.pl}".`,
    }),
  ], 50);

  topics['noun-definite-articles'] = expandPatterns('noun-definite-articles', NOUNS.slice(0, 20), [
    (n) => {
      const f = n.art === 'en' ? 'den' : 'det';
      return {
        prompt: `How do you say "the new ${n.en}" (double definiteness)?`,
        correct: `${f} nya ${n.def}`,
        distractors: [`${f} nya ${n.base}`, `nya ${n.def}`, `${n.art === 'en' ? 'det' : 'den'} nya ${n.def}`],
        explanation: `With an adjective before a definite noun: ${f} + nya + ${n.def}.`,
      };
    },
    (n) => {
      const f = n.art === 'en' ? 'den' : 'det';
      return {
        prompt: `How do you say "the ${n.en}" (NO adjective)?`,
        correct: n.def,
        distractors: [`${f} ${n.def}`, `${n.art} ${n.def}`, `${f} ${n.base}`],
        explanation: `Without an adjective, use the suffix alone: "${n.def}".`,
      };
    },
    (n) => ({
      prompt: `How do you say "the new ${n.en}s" (plural double definiteness)?`,
      correct: `de nya ${n.plDef}`,
      distractors: [`de nya ${n.pl}`, `nya ${n.plDef}`, `den nya ${n.plDef}`],
      explanation: `Plural double definiteness uses "de" + "-a" + plural definite "${n.plDef}".`,
    }),
  ], 50);

  const COMPOUNDS = [
    { a: 'kaffe', b: 'kopp', c: 'kaffekopp', g: 'en', en: 'coffee cup' },
    { a: 'sommar', b: 'hus', c: 'sommarhus', g: 'ett', en: 'summer house' },
    { a: 'hus', b: 'nyckel', c: 'husnyckel', g: 'en', en: 'house key' },
    { a: 'barn', b: 'bok', c: 'barnbok', g: 'en', en: "children's book" },
    { a: 'fotboll', b: 'lag', c: 'fotbollslag', g: 'ett', en: 'football team' },
    { a: 'dag', b: 'tidning', c: 'dagstidning', g: 'en', en: 'daily newspaper' },
    { a: 'äpple', b: 'kaka', c: 'äppelkaka', g: 'en', en: 'apple cake' },
    { a: 'kaka', b: 'burk', c: 'kakburk', g: 'en', en: 'cookie jar' },
    { a: 'flicka', b: 'skola', c: 'flickskola', g: 'en', en: "girls' school" },
    { a: 'pojke', b: 'vän', c: 'pojkvän', g: 'en', en: 'boyfriend' },
    { a: 'sjuk', b: 'sköterska', c: 'sjuksköterska', g: 'en', en: 'nurse' },
    { a: 'bok', b: 'hylla', c: 'bokhylla', g: 'en', en: 'bookshelf' },
    { a: 'vinter', b: 'jacka', c: 'vinterjacka', g: 'en', en: 'winter jacket' },
    { a: 'skola', b: 'buss', c: 'skolbuss', g: 'en', en: 'school bus' },
    { a: 'tidning', b: 'artikel', c: 'tidningsartikel', g: 'en', en: 'newspaper article' },
    { a: 'födelse', b: 'dag', c: 'födelsedag', g: 'en', en: 'birthday' },
    { a: 'arbets', b: 'plats', c: 'arbetsplats', g: 'en', en: 'workplace' },
    { a: 'sov', b: 'rum', c: 'sovrum', g: 'ett', en: 'bedroom' },
  ];
  topics['noun-compounds'] = expandPatterns('noun-compounds', COMPOUNDS, [
    (x) => ({
      prompt: `Combine "${x.a}" + "${x.b}" (${x.en}) into the proper Swedish compound:`,
      correct: x.c,
      distractors: [`${x.a} ${x.b}`, `${x.b}${x.a}`, `${x.a}-${x.b}`],
      explanation: `Swedish writes compound nouns together as one word: "${x.c}".`,
    }),
    (x) => ({
      prompt: `Which indefinite article goes with "${x.c}" (${x.en})?`,
      correct: x.g,
      distractors: [x.g === 'en' ? 'ett' : 'en', 'de', 'det'],
      explanation: `The final element ("${x.b}") always determines the compound's gender: "${x.g} ${x.c}".`,
    }),
    (x) => ({
      prompt: `Choose the right indefinite phrase for "a/an ${x.en}":`,
      correct: `${x.g} ${x.c}`,
      distractors: [`${x.g} ${x.a} ${x.b}`, `${x.g === 'en' ? 'ett' : 'en'} ${x.c}`, `${x.a} ${x.b}en`],
      explanation: `Keep compounds joined and match the gender of "${x.b}": "${x.g} ${x.c}".`,
    }),
  ], 50);

  topics['noun-irregular'] = expandPatterns('noun-irregular', IRREG_NOUNS, [
    (n) => ({
      prompt: `What is the irregular plural indefinite of "${n.art} ${n.base}" (${n.en})?`,
      correct: n.pl,
      distractors: [`${n.base}ar`, `${n.base}er`, `${n.base}or`, `${n.base}s`, n.def].filter((x) => x !== n.pl),
      explanation: `${n.art} ${n.base} → ${n.def} → ${n.pl} → ${n.plDef}.`,
    }),
    (n) => ({
      prompt: `What is the plural DEFINITE form of "${n.art} ${n.base}" (${n.en})?`,
      correct: n.plDef,
      distractors: [n.def, n.pl, `${n.base}arna`, `${n.base}erna`].filter((x) => x !== n.plDef),
      explanation: `Plural indefinite "${n.pl}" → plural definite "${n.plDef}".`,
    }),
    (n) => ({
      prompt: `What does "${n.pl}" mean in English?`,
      correct: `${n.en}s (indefinite plural)`.replace('mans', 'men').replace('foots', 'feet').replace('tooths', 'teeth').replace('mouses', 'mice').replace('citys', 'cities').replace('countrys', 'countries'),
      distractors: [`the ${n.en}`, `a ${n.en}`, `the ${n.en}s`],
      explanation: `"${n.def}" = singular definite; "${n.pl}" = plural indefinite; "${n.plDef}" = plural definite.`,
    }),
    (n) => ({
      prompt: `Complete: "Hon har två ___." (${n.en})`,
      correct: n.pl,
      distractors: [n.base, n.def, n.plDef],
      explanation: `Use the irregular plural indefinite "${n.pl}" after numbers.`,
    }),
  ], 50);

  const COUNT_ITEMS = [
    { n: 'tid', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'time' },
    { n: 'kaffe', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'coffee' },
    { n: 'vatten', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'water' },
    { n: 'mjölk', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'milk' },
    { n: 'socker', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'sugar' },
    { n: 'arbete', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'work' },
    { n: 'musik', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'music' },
    { n: 'snö', type: 'unc', qMany: 'mycket', qFew: 'lite', en: 'snow' },
    { n: 'vänner', type: 'cnt', qMany: 'många', qFew: 'få', en: 'friends' },
    { n: 'böcker', type: 'cnt', qMany: 'många', qFew: 'få', en: 'books' },
    { n: 'frågor', type: 'cnt', qMany: 'många', qFew: 'få', en: 'questions' },
    { n: 'timmar', type: 'cnt', qMany: 'många', qFew: 'få', en: 'hours' },
    { n: 'bilar', type: 'cnt', qMany: 'många', qFew: 'få', en: 'cars' },
    { n: 'råd', type: 'cnt', qMany: 'många', qFew: 'få', en: 'pieces of advice' },
    { n: 'möbler', type: 'cnt', qMany: 'många', qFew: 'få', en: 'pieces of furniture' },
    { n: 'nyheter', type: 'cnt', qMany: 'många', qFew: 'få', en: 'news items' },
    { n: 'äpplen', type: 'cnt', qMany: 'många', qFew: 'få', en: 'apples' },
  ];
  topics['noun-countability'] = expandPatterns('noun-countability', COUNT_ITEMS, [
    (x) => ({
      prompt: `Complete with "many/much": "Vi har ___ ${x.n}." (${x.en})`,
      correct: x.qMany,
      distractors: [x.type === 'cnt' ? 'mycket' : 'många', x.qFew, 'flera'].filter((d) => d !== x.qMany),
      explanation: `"${x.n}" is ${x.type === 'cnt' ? 'countable plural' : 'uncountable'}, so use "${x.qMany}".`,
    }),
    (x) => ({
      prompt: `Complete with "few/a little": "Det finns ___ ${x.n}." (${x.en})`,
      correct: x.qFew,
      distractors: [x.type === 'cnt' ? 'lite' : 'få', x.qMany, 'en'],
      explanation: `"${x.n}" is ${x.type === 'cnt' ? 'countable plural → få' : 'uncountable → lite'}.`,
    }),
    (x) => ({
      prompt: `Is "${x.n}" (${x.en}) countable or uncountable in Swedish?`,
      correct: x.type === 'cnt' ? 'Countable (takes många / få)' : 'Uncountable (takes mycket / lite)',
      distractors: [
        x.type === 'cnt' ? 'Uncountable (takes mycket / lite)' : 'Countable (takes många / få)',
        'Always takes "en" in plural',
        'Cannot be used in questions',
      ],
      explanation: `"${x.n}" pairs with ${x.qMany} / ${x.qFew}.`,
    }),
  ], 50);

  moduleExams['cat-nouns'] = finalizeBank(
    NOUNS.slice(0, 15).map((n, i) =>
      i % 3 === 0
        ? makeMcq({ topicId: 'noun-definite-articles', prompt: `Choose "the big ${n.en}":`, correct: `${n.art === 'en' ? 'den' : 'det'} stora ${n.def}`, distractors: [`${n.art === 'en' ? 'den' : 'det'} stora ${n.base}`, `stora ${n.def}`, `${n.art === 'en' ? 'det' : 'den'} stora ${n.def}`], explanation: `Double definiteness requires front article + "-a" adjective + definite suffix.` })
        : i % 3 === 1
          ? makeMcq({ topicId: 'noun-plurals', prompt: `What is the plural definite of "${n.art} ${n.base}"?`, correct: n.plDef, distractors: [n.pl, n.def, `${n.base}arna`].filter((x) => x !== n.plDef), explanation: `${n.base} → ${n.def} → ${n.pl} → ${n.plDef}.` })
          : makeMcq({ topicId: 'noun-gender', prompt: `Which article fits "${n.base}" (${n.en})?`, correct: n.art, distractors: [n.art === 'en' ? 'ett' : 'en', 'den', 'det'], explanation: `Correct pair: "${n.art} ${n.base}".` })
    ).concat([
      ...IRREG_NOUNS.slice(0, 8).map((n) => makeMcq({ topicId: 'noun-irregular', prompt: `Plural indefinite of "${n.art} ${n.base}" (${n.en}):`, correct: n.pl, distractors: [`${n.base}ar`, `${n.base}er`, `${n.base}s`], explanation: `${n.art} ${n.base} → ${n.pl}.` })),
      makeMcq({ topicId: 'noun-compounds', prompt: 'What article does "barnbok" (ett barn + en bok) take?', correct: 'en', distractors: ['ett', 'de', 'det'], explanation: 'The final noun ("bok") controls gender.' }),
      makeMcq({ topicId: 'noun-compounds', prompt: 'Correct spelling for "summer house":', correct: 'sommarhus', distractors: ['sommar hus', 'sommarshus', 'sommar-hus'], explanation: 'Write Swedish compounds as one word.' }),
      makeMcq({ topicId: 'noun-countability', prompt: 'Complete: "Hon gav mig ett bra ___." (piece of advice)', correct: 'råd', distractors: ['mjölk', 'musik', 'pengar'], explanation: '"Råd" is countable in Swedish.' }),
      makeMcq({ topicId: 'noun-countability', prompt: 'Complete: "Vi har ___ tid kvar." (much)', correct: 'mycket', distractors: ['många', 'få', 'flera'], explanation: '"Tid" is uncountable → "mycket".' }),
      makeMcq({ topicId: 'noun-definite-articles', prompt: 'Choose the right phrase for "the whole day":', correct: 'hela dagen', distractors: ['den hela dagen', 'hela dag', 'det hela dagen'], explanation: '"Hela" takes the suffix only (no front "den").' }),
      makeMcq({ topicId: 'noun-definite-articles', prompt: 'Choose the right phrase for "next week":', correct: 'nästa vecka', distractors: ['nästa veckan', 'den nästa veckan', 'en nästa vecka'], explanation: '"Nästa" keeps the noun indefinite.' }),
      makeMcq({ topicId: 'noun-four-forms', prompt: 'What are the four forms of "ett äpple"?', correct: 'äpple, äpplet, äpplen, äpplena', distractors: ['äpple, äppleet, äppler, äpplerna', 'äpple, äpplena, äpplet, äpplen', 'äpple, äpplon, äpplet, äpplona'], explanation: 'Group 4 (-n): äpple, äpplet, äpplen, äpplena.' }),
      makeMcq({ topicId: 'noun-four-forms', prompt: 'What is the singular definite of "en lampa"?', correct: 'lampan', distractors: ['lampaen', 'lampor', 'lamporna'], explanation: 'Drop nothing, just add "-n" after vowel "-a": lampan.' }),
      makeMcq({ topicId: 'noun-plurals', prompt: 'Plural indefinite of "en nyckel":', correct: 'nycklar', distractors: ['nyckelar', 'nyckler', 'nycklor'], explanation: 'Drop the unstressed "e" before "-ar": nycklar.' }),
    ]),
    { prefix: 'cat-nouns-exam', topicId: 'cat-nouns', targetCount: 30 }
  );

  // ── 3. ADJECTIVES ───────────────────────────────────────────────────────
  topics['adj-agreement'] = expandPatterns('adj-agreement', ADJECTIVES, [
    (a) => ({
      prompt: `Inflect "${a.base}" (${a.en}) for "ett hus": "ett ___ hus"`,
      correct: a.neut,
      distractors: [a.base, a.def, `${a.base}en`],
      explanation: `Ett-words take the neuter form "${a.neut}".`,
    }),
    (a) => ({
      prompt: `Complete predicatively: "Bilarna är ___." (${a.base})`,
      correct: a.def,
      distractors: [a.base, a.neut, `${a.base}s`],
      explanation: `Plural subjects always take the "-a" form: "${a.def}".`,
    }),
    (a) => ({
      prompt: `Complete after dummy "det": "Det är ___ i dag." (${a.base})`,
      correct: a.neut,
      distractors: [a.base, a.def, `${a.base}et`],
      explanation: `Dummy "det är ..." requires the neuter form "${a.neut}".`,
    }),
  ], 50);

  topics['adj-definiteness'] = expandPatterns('adj-definiteness', ADJECTIVES, [
    (a) => ({
      prompt: `Complete: "den ___ bilen" (${a.base}, ${a.en})`,
      correct: a.def,
      distractors: [a.base, a.neut, `${a.base}en`],
      explanation: `After "den/det/de", attributive adjectives always take definite "-a": "${a.def}".`,
    }),
    (a) => ({
      prompt: `Complete after a possessive: "mitt ___ rum" (${a.base}, ${a.en})`,
      correct: a.def,
      distractors: [a.base, a.neut, `${a.base}et`],
      explanation: `Possessives trigger definite "-a" even for ett-words: "mitt ${a.def} rum".`,
    }),
    (a) => ({
      prompt: `Complete after a genitive: "Annas ___ jacka" (${a.base}, ${a.en})`,
      correct: a.def,
      distractors: [a.base, a.neut, `${a.base}s`],
      explanation: `Genitives make the noun phrase definite → "${a.def}".`,
    }),
  ], 50);

  topics['adj-comparison'] = expandPatterns('adj-comparison', ADJECTIVES, [
    (a) => ({
      prompt: `Write the comparative of "${a.base}" (${a.en}): "Tåget är ___ än bussen."`,
      correct: a.comp,
      distractors: [a.sup, a.def, `mer ${a.base}`],
      explanation: `${a.base} → ${a.comp} → ${a.sup}.`,
    }),
    (a) => ({
      prompt: `Complete the predicative superlative: "Den här är ___." (${a.base})`,
      correct: a.sup,
      distractors: [a.comp, a.supDef, `mest ${a.base}`],
      explanation: `Predicative superlative ends in "-ast" (or irregular "-st"): "${a.sup}".`,
    }),
    (a) => ({
      prompt: `Complete the definite superlative: "det ___ huset" (${a.base})`,
      correct: a.supDef,
      distractors: [a.sup, a.comp, a.def],
      explanation: `Before a definite noun, add "-e": "det ${a.supDef} huset".`,
    }),
  ], 50);

  topics['adj-irregular'] = expandPatterns('adj-irregular', IRREG_ADJS, [
    (a) => ({
      prompt: `What is the comparative of "${a.base}" (${a.en})?`,
      correct: a.comp,
      distractors: [`${a.base}are`, a.sup, a.supDef],
      explanation: `Irregular triple: ${a.base} → ${a.comp} → ${a.sup}.`,
    }),
    (a) => ({
      prompt: `What is the predicative superlative of "${a.base}" (${a.en})?`,
      correct: a.sup,
      distractors: [`${a.base}ast`, a.comp, a.supDef],
      explanation: `${a.base} → ${a.comp} → ${a.sup} (${a.supDef}).`,
    }),
    (a) => ({
      prompt: `Complete the definite superlative: "den ___" (${a.base})`,
      correct: a.supDef,
      distractors: [a.sup, a.comp, `${a.base}aste`],
      explanation: `Definite superlative of "${a.base}" is "${a.supDef}".`,
    }),
    (a) => ({
      prompt: `Pick the correct comparison chain for "${a.en}":`,
      correct: `${a.base} – ${a.comp} – ${a.sup}`,
      distractors: [`${a.base} – ${a.base}are – ${a.base}ast`, `${a.base} – ${a.sup} – ${a.comp}`, `${a.base} – mer ${a.base} – mest ${a.base}`],
      explanation: `Memorize the irregular chain: ${a.base} – ${a.comp} – ${a.sup}.`,
    }),
  ], 50);

  // Add liten/litet/lilla/små specifics
  topics['adj-irregular'] = finalizeBank([
    makeMcq({ topicId: 'adj-irregular', prompt: 'Plural of "liten" (small): "två ___ äpplen"', correct: 'små', distractors: ['litna', 'lilla', 'litet'], explanation: '"Liten" changes completely to "små" in the plural.' }),
    makeMcq({ topicId: 'adj-irregular', prompt: 'Definite singular of "liten": "min ___ syster"', correct: 'lilla', distractors: ['liten', 'litet', 'små'], explanation: 'Definite singular of "liten" is "lilla".' }),
    ...topics['adj-irregular'],
  ], { prefix: 'adj-irregular', topicId: 'adj-irregular', targetCount: 50 });

  topics['adj-as-nouns'] = expandPatterns('adj-as-nouns', ADJECTIVES, [
    (a) => ({
      prompt: `How do you say "the ${a.en} one" (referring to an en-word)?`,
      correct: `den ${a.def}`,
      distractors: [`den ${a.def} en`, `det ${a.def}`, `den ${a.base}`],
      explanation: `Omit "one" in Swedish: "den ${a.def}".`,
    }),
    (a) => ({
      prompt: `How do you say "something ${a.en}"?`,
      correct: `något ${a.neut}`,
      distractors: [`något ${a.def}`, `något ${a.base}`, `någon ${a.neut}`],
      explanation: `After "något", use the indefinite neuter "-t" form: "något ${a.neut}".`,
    }),
    (a) => ({
      prompt: `How do you say "the ${a.en} thing" (abstract concept)?`,
      correct: `det ${a.def}`,
      distractors: [`den ${a.def}`, `det ${a.neut}`, `de ${a.def}`],
      explanation: `Abstract ideas use "det + definite -a": "det ${a.def}".`,
    }),
  ], 50);

  topics['adj-position'] = expandPatterns('adj-position', ADJECTIVES, [
    (a) => ({
      prompt: `Complete predicatively: "Det ${a.def} huset är ___." (${a.base})`,
      correct: a.neut,
      distractors: [a.def, a.base, `${a.base}et`],
      explanation: `After "är", ignore definiteness and match "huset" (ett) → "${a.neut}".`,
    }),
    (a) => ({
      prompt: `Complete object predicative: "Jag målade väggarna ___." (${a.base})`,
      correct: a.def,
      distractors: [a.base, a.neut, `${a.base}en`],
      explanation: `Agree with the plural object "väggarna" → "${a.def}".`,
    }),
    (a) => ({
      prompt: `Complete: "Den ${a.def} bilen blev ___." (${a.base})`,
      correct: a.base,
      distractors: [a.def, a.neut, `${a.base}en`],
      explanation: `Predicative after "blev" matches singular en-word "bilen" → "${a.base}".`,
    }),
  ], 50);

  moduleExams['cat-adjectives'] = finalizeBank([
    ...ADJECTIVES.slice(0, 10).map((a) => makeMcq({ topicId: 'adj-definiteness', prompt: `Choose the right pair: "Det ___ huset är ___." (${a.base})`, correct: `${a.def} / ${a.neut}`, distractors: [`${a.neut} / ${a.neut}`, `${a.def} / ${a.def}`, `${a.base} / ${a.neut}`], explanation: `Attributive definite takes "-a" (${a.def}); predicative neuter takes "-t" (${a.neut}).` })),
    ...IRREG_ADJS.slice(0, 10).map((a) => makeMcq({ topicId: 'adj-irregular', prompt: `Irregular comparative of "${a.base}" (${a.en}):`, correct: a.comp, distractors: [`${a.base}are`, a.sup, a.supDef], explanation: `${a.base} → ${a.comp} → ${a.sup}.` })),
    makeMcq({ topicId: 'adj-irregular', prompt: 'Plural of "liten" (small):', correct: 'små', distractors: ['litna', 'lilla', 'mindre'], explanation: 'en liten → ett litet → den lilla → små.' }),
    makeMcq({ topicId: 'adj-comparison', prompt: 'Translate "more interesting than":', correct: 'mer intressant än', distractors: ['intressantare som', 'mer intressant som', 'mest intressant än'], explanation: 'Long adjectives use "mer", and "than" is "än".' }),
    makeMcq({ topicId: 'adj-comparison', prompt: 'Compare equality: "Han är ___ lång ___ sin bror."', correct: 'lika / som', distractors: ['lika / än', 'mer / som', 'samma / som'], explanation: '"as ... as" = "lika ... som".' }),
    makeMcq({ topicId: 'adj-as-nouns', prompt: 'How do you say "the young (people)"?', correct: 'de unga', distractors: ['de unga människor', 'det unga', 'den unga'], explanation: '"de + -a" stands for a group of people.' }),
    makeMcq({ topicId: 'adj-as-nouns', prompt: 'Complete: "Jag vill ha något ___." (good/tasty)', correct: 'gott', distractors: ['god', 'goda', 'godt'], explanation: 'Indefinite neuter after "något" is "gott".' }),
    makeMcq({ topicId: 'adj-agreement', prompt: 'Which adjective NEVER changes form?', correct: 'bra', distractors: ['stor', 'röd', 'liten'], explanation: 'Indeclinable adjectives include bra, kul, gratis, lagom, rosa.' }),
    makeMcq({ topicId: 'adj-position', prompt: 'Complete: "De målade dörren ___." (red, en dörr)', correct: 'röd', distractors: ['rött', 'röda', 'röden'], explanation: 'Object predicative agrees with "dörren" (en-word).' }),
    makeMcq({ topicId: 'adj-definiteness', prompt: 'Choose the right phrase for "my new house":', correct: 'mitt nya hus', distractors: ['mitt nytt hus', 'mitt nya huset', 'min nya hus'], explanation: 'Possessive triggers "-a" while noun stays indefinite.' }),
    makeMcq({ topicId: 'adj-agreement', prompt: 'Complete: "Det är ___ att vila." (important / viktig)', correct: 'viktigt', distractors: ['viktig', 'viktiga', 'viktigen'], explanation: 'Dummy "det är ..." takes neuter "-t".' }),
    makeMcq({ topicId: 'adj-irregular', prompt: 'Superlative definite of "gammal": "min ___ vän"', correct: 'äldsta', distractors: ['gamlare', 'gamlaste', 'äldre'], explanation: 'gammal → äldre → äldst → den äldsta.' }),
  ], { prefix: 'cat-adjectives-exam', topicId: 'cat-adjectives', targetCount: 30 });

  // ── 4. VERBS ────────────────────────────────────────────────────────────
  topics['verb-present'] = expandPatterns('verb-present', VERBS, [
    (v) => ({
      prompt: `Conjugate "att ${v.inf}" (${v.en}) in the present tense: "Jag ___."`,
      correct: v.pres,
      distractors: [v.inf, v.past, v.sup, `${v.imp}er`].filter((x) => x !== v.pres),
      explanation: `Present tense of "${v.inf}" (Group ${v.group}) is "${v.pres}" for all subjects.`,
    }),
    (v) => ({
      prompt: `Complete: "De ___ varje dag." (${v.inf})`,
      correct: v.pres,
      distractors: [`är ${v.pres}`, v.inf, v.past, v.sup],
      explanation: `Swedish uses simple present "${v.pres}" for all persons and ongoing actions.`,
    }),
  ], 50);

  topics['verb-past'] = expandPatterns('verb-past', VERBS, [
    (v) => ({
      prompt: `Write the past tense (preteritum) of "att ${v.inf}" (${v.en}): "I går ___ hon."`,
      correct: v.past,
      distractors: [v.pres, v.sup, `${v.imp}de`, `${v.imp}te`, `${v.imp}ade`].filter((x) => x !== v.past),
      explanation: `Group ${v.group}: ${v.inf} → ${v.pres} → ${v.past}.`,
    }),
    (v) => ({
      prompt: `Choose the right past form with "förra veckan": "Vi ___ förra veckan." (${v.inf})`,
      correct: v.past,
      distractors: [`har ${v.sup}`, v.pres, v.inf, v.sup],
      explanation: `Specific finished past time requires preteritum "${v.past}".`,
    }),
  ], 50);

  topics['verb-perfect'] = expandPatterns('verb-perfect', VERBS, [
    (v) => ({
      prompt: `Complete the perfect tense: "Jag har ___." (${v.inf})`,
      correct: v.sup,
      distractors: [v.past, v.pres, v.inf, `${v.imp}it`].filter((x) => x !== v.sup),
      explanation: `Perfect uses "har + supine": "har ${v.sup}".`,
    }),
    (v) => ({
      prompt: `Complete the pluperfect tense: "När vi kom hade han redan ___." (${v.inf})`,
      correct: v.sup,
      distractors: [v.past, v.pres, v.inf],
      explanation: `Pluperfect uses "hade + supine": "hade ${v.sup}".`,
    }),
  ], 50);

  const FUTURE_ITEMS = [
    { p: 'Det ___ regna i morgon. (forecast)', a: 'kommer att', d: ['ska', 'vill', 'ska att'], e: 'Weather predictions use "kommer att".' },
    { p: 'Jag ___ resa till Spanien i sommar. (plan)', a: 'ska', d: ['kommer att', 'vill att', 'ska att'], e: 'Personal plans use "ska".' },
    { p: 'Du ___ gilla den här filmen! (prediction)', a: 'kommer att', d: ['ska', 'tänker', 'måste'], e: 'Predictions outside your control take "kommer att".' },
    { p: 'Jag lovar att jag ___ ringa dig. (promise)', a: 'ska', d: ['kommer att', 'vill', 'ska att'], e: 'Promises use "ska".' },
    { p: 'Hon ___ byta jobb nästa år. (intention)', a: 'tänker', d: ['kommer', 'ska att', 'tänker att'], e: '"tänker + bare infinitive" expresses intention.' },
    { p: 'Vi ___ till Göteborg på fredag. (scheduled)', a: 'åker', d: ['åka', 'ska att åka', 'kommer åkt'], e: 'Near scheduled future naturally uses present tense.' },
    { p: 'Det ___ bli kallt i natt. (prediction)', a: 'kommer att', d: ['ska', 'vill', 'tänker'], e: 'Use "kommer att" for natural events.' },
    { p: 'Vi ___ laga tacos i kväll. (decision)', a: 'ska', d: ['kommer att', 'ska att', 'vill att'], e: 'Decided plans use "ska".' },
    { p: 'Tåget ___ om fem minuter. (schedule)', a: 'går', d: ['ska att gå', 'gick', 'gått'], e: 'Timetabled near future uses present tense.' },
    { p: 'Jag tror att priserna ___ stiga. (prediction)', a: 'kommer att', d: ['ska', 'tänker', 'vill'], e: 'Economic forecasts use "kommer att".' },
    { p: 'Han ___ plugga hela helgen. (plan)', a: 'ska', d: ['kommer att', 'tänker att', 'ska att'], e: 'Planned activity uses "ska".' },
    { p: 'Jag ___ köpa en cykel snart. (intend to)', a: 'tänker', d: ['tänker att', 'kommer', 'vill att'], e: 'No "att" after "tänker".' },
    { p: 'Det ___ snöa i januari. (forecast)', a: 'kommer att', d: ['ska', 'ska att', 'tänker'], e: 'Forecasts use "kommer att".' },
    { p: 'Vi ___ ses klockan sex. (plan)', a: 'ska', d: ['kommer att', 'ska att', 'vill att'], e: 'Agreed plan uses "ska".' },
    { p: 'Hon ___ börja på kursen i höst. (intends to)', a: 'tänker', d: ['tänker att', 'kommer', 'ska att'], e: '"tänker" takes a bare infinitive.' },
    { p: 'Jag ___ hjälpa dig i morgon. (promise)', a: 'ska', d: ['kommer att', 'ska att', 'tänker att'], e: 'Promises take "ska".' },
    { p: 'De ___ flytta i juni. (schedule)', a: 'flyttar', d: ['flytta', 'flyttade', 'flyttat'], e: 'Present tense + future time word works naturally.' },
  ];
  topics['verb-future'] = expandPatterns('verb-future', FUTURE_ITEMS, [
    (x) => ({ prompt: `Complete the future expression: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the best future form: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Which option fits naturally? "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['verb-infinitive-supine'] = expandPatterns('verb-infinitive-supine', VERBS, [
    (v) => ({
      prompt: `Choose the right form after "har": "Hon har ___." (${v.inf})`,
      correct: v.sup,
      distractors: [v.past, v.pres, v.inf],
      explanation: `Only the supine "${v.sup}" follows "har" or "hade".`,
    }),
    (v) => ({
      prompt: `Choose the bare infinitive after modal "kan": "Jag kan ___." (${v.en})`,
      correct: v.inf,
      distractors: [`att ${v.inf}`, v.pres, v.sup],
      explanation: `Modal verbs take the bare infinitive "${v.inf}" (no "att").`,
    }),
  ], 50);

  topics['verb-imperative'] = expandPatterns('verb-imperative', VERBS, [
    (v) => ({
      prompt: `Write the imperative (command) of "att ${v.inf}" (${v.en}):`,
      correct: v.imp,
      distractors: [v.pres, v.past, v.sup, v.group === '1' ? v.inf.slice(0, -1) : `${v.imp}a`].filter((x) => x !== v.imp),
      explanation: `Group ${v.group}: imperative of "${v.inf}" is "${v.imp}!".`,
    }),
    (v) => ({
      prompt: `Choose the correct negative command ("Don't ${v.en}!"):`,
      correct: `${v.imp[0].toUpperCase()}${v.imp.slice(1)} inte!`,
      distractors: [`Inte ${v.imp}!`, `${v.pres[0].toUpperCase()}${v.pres.slice(1)} inte!`, `Inte ${v.inf}!`],
      explanation: `Place "inte" directly after the imperative: "${v.imp} inte!".`,
    }),
    (v) => ({
      prompt: `Which command asks someone politely to ${v.en}?`,
      correct: `${v.imp[0].toUpperCase()}${v.imp.slice(1)} gärna!`,
      distractors: [`${v.pres[0].toUpperCase()}${v.pres.slice(1)} gärna!`, `${v.past[0].toUpperCase()}${v.past.slice(1)} gärna!`, `${v.sup[0].toUpperCase()}${v.sup.slice(1)} gärna!`],
      explanation: `Adding "gärna" softens the imperative "${v.imp}!".`,
    }),
  ], 50);

  const MODALS = [
    { p: '___ jag sitta här? (May I)', a: 'Får', d: ['Kan', 'Bör', 'Vill'], e: 'Polite permission uses "får".' },
    { p: 'Du ___ inte röka här. (must not / forbidden)', a: 'får', d: ['behöver', 'vill', 'orkar'], e: '"får inte" = prohibited.' },
    { p: 'Du ___ inte betala nu. (don\'t have to)', a: 'behöver', d: ['får', 'måste', 'bör'], e: '"behöver inte" = not necessary.' },
    { p: '___ du ta en fika? (Do you want to)', a: 'Vill', d: ['Ska', 'Måste', 'Får'], e: '"Vill" expresses desire (want to).' },
    { p: 'Jag ___ simma 1000 meter. (am able to)', a: 'kan', d: ['vill', 'får', 'ska'], e: '"Kan" expresses ability.' },
    { p: 'Vi ___ åka nu innan tåget går. (should/ought to)', a: 'borde', d: ['fick', 'ville', 'orkade'], e: '"Borde" gives gentle advice.' },
    { p: 'Jag ___ inte gå ut i går. (past of "vill")', a: 'ville', d: ['vill', 'skulle', 'kunde'], e: 'Past of "vill" is "ville".' },
    { p: 'Hon ___ inte komma i går. (past of "kan")', a: 'kunde', d: ['kan', 'kunnat', 'ville'], e: 'Past of "kan" is "kunde".' },
    { p: 'Han ___ vänta i en timme i går. (past of "får")', a: 'fick', d: ['får', 'fått', 'måste'], e: 'Past of "får" is "fick".' },
    { p: 'Vi ___ stanna hemma i går. (past of "måste")', a: 'måste', d: ['måstade', 'måst', 'skulle'], e: '"Måste" has the same form in present and past.' },
    { p: 'Jag ___ inte träna i kväll. (don\'t have the energy)', a: 'orkar', d: ['kan', 'vill', 'får'], e: '"Orkar" means having the energy to do something.' },
    { p: 'Du ___ sova mer. (should)', a: 'bör', d: ['får', 'kan', 'ska'], e: '"Bör" / "borde" expresses advice.' },
    { p: 'De ___ inte förstå vad jag sa. (past of "kan")', a: 'kunde', d: ['skulle', 'ville', 'fick'], e: 'Past of "kan" is "kunde".' },
    { p: 'Man ___ inte parkera här. (forbidden)', a: 'får', d: ['behöver', 'bör', 'orkar'], e: '"får inte" expresses prohibition.' },
    { p: 'Du ___ inte ta med något. (unnecessary)', a: 'behöver', d: ['får', 'vill', 'kan'], e: '"behöver inte" = no need to.' },
    { p: 'Hon ___ bli läkare. (wants to)', a: 'vill', d: ['kommer', 'borde', 'får'], e: '"Vill" = want to (never neutral future).' },
    { p: 'Vi ___ inte glömma passet. (must)', a: 'måste', d: ['får', 'orkar', 'brukar'], e: '"Måste" = must / have to.' },
  ];
  topics['verb-modals'] = expandPatterns('verb-modals', MODALS, [
    (x) => ({ prompt: `Choose the right modal verb: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Complete the sentence: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the accurate Swedish modal: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  topics['verb-irregular'] = expandPatterns('verb-irregular', STRONG_VERBS, [
    (v) => ({
      prompt: `What is the past tense (preteritum) of "att ${v.inf}" (${v.en})?`,
      correct: v.past,
      distractors: [v.pres, v.sup, `${v.inf}de`].filter((x) => x !== v.past),
      explanation: `Theme: ${v.inf} – ${v.pres} – ${v.past} – ${v.sup}.`,
    }),
    (v) => ({
      prompt: `What is the supine of "att ${v.inf}" (${v.en})? ("har ___")`,
      correct: v.sup,
      distractors: [v.past, v.pres, v.inf].filter((x) => x !== v.sup),
      explanation: `Theme: ${v.inf} – ${v.pres} – ${v.past} – ${v.sup}.`,
    }),
    (v) => ({
      prompt: `Choose the correct tema (inf – pres – past – sup) for "${v.en}":`,
      correct: `${v.inf} – ${v.pres} – ${v.past} – ${v.sup}`,
      distractors: [`${v.inf} – ${v.pres} – ${v.sup} – ${v.past}`, `${v.inf} – ${v.pres} – ${v.inf}de – ${v.inf}t`, `${v.inf} – ${v.past} – ${v.pres} – ${v.sup}`],
      explanation: `Learn the full rhythm: ${v.inf} – ${v.pres} – ${v.past} – ${v.sup}.`,
    }),
  ], 50);

  topics['verb-particles'] = expandPatterns('verb-particles', PARTICLE_PAIRS, [
    (p) => ({
      prompt: `Complete the particle verb meaning "${p.en}": "${p.sent}"`,
      correct: p.pres,
      distractors: [p.pres.split(' ')[0], `${p.pres.split(' ')[0]} in`, `${p.pres.split(' ')[0]} ut`].filter((x) => x !== p.pres),
      explanation: `"${p.pv}" means "${p.en}" (stress on the particle).`,
    }),
    (p) => ({
      prompt: `What does the particle verb "${p.pv}" mean (with stress on the particle)?`,
      correct: p.en,
      distractors: ['to wait for', 'to look at', 'to go home', 'to sit down', 'to buy'].filter((x) => x !== p.en),
      explanation: `"${p.pv}" = ${p.en}.`,
    }),
    (p) => {
      const [vb, part] = p.pres.split(' ');
      return {
        prompt: `How do you keep object pronoun "den" with "${p.pres}"?`,
        correct: `${vb} ${part} den`,
        distractors: [`${vb} den ${part}`, `${part} ${vb} den`, `den ${vb} ${part}`],
        explanation: `Swedish always puts the object pronoun AFTER the particle.`,
      };
    },
    (p) => {
      const [vb, part] = p.pres.split(' ');
      return {
        prompt: `Where does "inte" go with "${p.pres}" in a main clause?`,
        correct: `${vb} inte ${part}`,
        distractors: [`${vb} ${part} inte`, `inte ${vb} ${part}`, `${part} inte ${vb}`],
        explanation: `In a main clause, "inte" sits between the verb and the particle.`,
      };
    },
    (p) => ({
      prompt: `Which word carries the stress in "${p.pv}"?`,
      correct: `The particle (${p.pv.split(' ')[1].toUpperCase()})`,
      distractors: [`The verb (${p.pv.split(' ')[0].toUpperCase()})`, 'Neither word', 'Only in questions'],
      explanation: `Stressing the particle signals the idiomatic particle-verb meaning.`,
    }),
  ], 50);

  topics['verb-passive'] = expandPatterns('verb-passive', VERBS.slice(0, 26), [
    (v) => ({
      prompt: `Form the present s-passive of "att ${v.inf}" (${v.en}):`,
      correct: v.passPres,
      distractors: [`${v.pres}s`, v.passPast, v.inf].filter((x) => x !== v.passPres),
      explanation: `Drop -r/-er before adding -s: "${v.pres}" → "${v.passPres}".`,
    }),
    (v) => ({
      prompt: `Form the past s-passive of "att ${v.inf}" (${v.en}):`,
      correct: v.passPast,
      distractors: [v.passPres, v.past, v.sup].filter((x) => x !== v.passPast),
      explanation: `Past s-passive adds -s to preteritum: "${v.past}" → "${v.passPast}".`,
    }),
  ], 50);

  const SUBJ_ITEMS = [
    { p: 'Om jag ___ du skulle jag vila.', a: 'vore', d: ['är', 'blir', 'har'], e: '"vore" is the surviving subjunctive of "vara".' },
    { p: 'Det ___ snällt av dig att hjälpa till.', a: 'vore', d: ['var', 'är', 'blir'], e: 'Polite wish meaning "would be".' },
    { p: '___ brudparet! (Long live the couple!)', a: 'Leve', d: ['Lever', 'Leva', 'Levde'], e: 'Fixed ceremonial wish subjunctive.' },
    { p: '___ sig du vill eller inte går vi nu.', a: 'Vare', d: ['Vara', 'Var', 'Är'], e: 'Fixed idiom "Vare sig ... eller".' },
    { p: 'Om jag hade tid ___ jag resa mer.', a: 'skulle', d: ['vore', 'ska', 'vill'], e: 'Unreal conditional pairs preteritum with "skulle".' },
    { p: 'Det ___ kul om du kunde komma!', a: 'vore', d: ['var', 'är', 'ska'], e: '"Det vore kul" = "It would be fun".' },
    { p: 'Om vi ___ mer pengar skulle vi köpa huset.', a: 'hade', d: ['har', 'skulle ha', 'haft'], e: 'Use preteritum ("hade") inside the om-clause.' },
    { p: 'Gud ___ dig! (Bless you!)', a: 'välsigne', d: ['välsignar', 'välsigna', 'välsignade'], e: 'Old wish subjunctive ending in "-e".' },
    { p: 'Det ___ bäst att vänta lite.', a: 'vore', d: ['är', 'bli', 'varit'], e: '"Det vore bäst" = "It would be best".' },
    { p: '___ friheten! (Long live freedom!)', a: 'Leve', d: ['Leva', 'Lever', 'Lev'], e: 'Toast/wish expression.' },
    { p: 'Om han ___ här nu skulle han skratta.', a: 'vore', d: ['är', 'bli', 'har'], e: 'Hypothetical condition with "vara".' },
    { p: 'Det ___ trevligt att ses snart.', a: 'vore', d: ['är', 'var', 'blir'], e: 'Polite synonym for "skulle vara".' },
    { p: 'Om de ___ snabbare skulle vi hinna.', a: 'gick', d: ['går', 'skulle gå', 'gått'], e: 'Modern Swedish uses preteritum in the om-clause.' },
    { p: '___ sig det regnar eller skiner sol cyklar vi.', a: 'Vare', d: ['Vara', 'Är', 'Om'], e: 'Fixed idiom "Vare sig ... eller".' },
    { p: 'Jag önskar att det ___ sommar.', a: 'vore', d: ['är', 'bli', 'varit'], e: 'Unreal wish uses "vore".' },
    { p: 'Om jag ___ en bil skulle jag köra dit.', a: 'hade', d: ['har', 'skulle ha', 'ha'], e: 'Preteritum "hade" inside the if-clause.' },
    { p: 'Det ___ inte dumt med kaffe nu.', a: 'vore', d: ['är', 'blir', 'var'], e: 'Natural polite suggestion.' },
  ];
  topics['verb-subjunctive'] = expandPatterns('verb-subjunctive', SUBJ_ITEMS, [
    (x) => ({ prompt: `Complete the Swedish sentence: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Choose the best subjunctive/conditional form: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
    (x) => ({ prompt: `Pick the natural Swedish option: "${x.p}"`, correct: x.a, distractors: x.d, explanation: x.e }),
  ], 50);

  moduleExams['cat-verbs'] = finalizeBank([
    ...STRONG_VERBS.slice(0, 12).map((v) => makeMcq({ topicId: 'verb-irregular', prompt: `Choose the past & supine of "att ${v.inf}" (${v.en}):`, correct: `${v.past} / ${v.sup}`, distractors: [`${v.sup} / ${v.past}`, `${v.inf}de / ${v.inf}t`, `${v.pres} / ${v.sup}`], explanation: `Theme: ${v.inf} – ${v.pres} – ${v.past} – ${v.sup}.` })),
    makeMcq({ topicId: 'verb-present', prompt: 'How do you say "She is reading a book"?', correct: 'Hon läser en bok.', distractors: ['Hon är läser en bok.', 'Hon läs en bok.', 'Hon läsa en bok.'], explanation: 'No separate -ing form in Swedish.' }),
    makeMcq({ topicId: 'verb-past', prompt: 'Choose the right tense with "i går":', correct: 'Jag åt pizza i går.', distractors: ['Jag har ätit pizza i går.', 'Jag äter pizza i går.', 'Jag hade ätit pizza i går.'], explanation: 'Finished past time requires preteritum.' }),
    makeMcq({ topicId: 'verb-perfect', prompt: 'Complete: "När vi kom, ___ tåget redan gått."', correct: 'hade', distractors: ['har', 'var', 'blev'], explanation: 'Earlier past action uses pluperfect "hade + supine".' }),
    makeMcq({ topicId: 'verb-future', prompt: 'Which fits a weather forecast?', correct: 'Det kommer att regna.', distractors: ['Det ska regna.', 'Det tänker regna.', 'Det ska att regna.'], explanation: 'Predictions use "kommer att".' }),
    makeMcq({ topicId: 'verb-infinitive-supine', prompt: 'Which sentence is grammatically correct?', correct: 'Hon gillar att simma.', distractors: ['Hon kan att simma.', 'Hon måste att simma.', 'Hon vill att simma.'], explanation: 'Drop "att" after modals; keep it after "gillar".' }),
    makeMcq({ topicId: 'verb-imperative', prompt: 'How do you say "Don\'t forget!"?', correct: 'Glöm inte!', distractors: ['Inte glöm!', 'Glömma inte!', 'Glömer inte!'], explanation: 'Imperative + "inte".' }),
    makeMcq({ topicId: 'verb-modals', prompt: 'Translate "You don\'t have to pay":', correct: 'Du behöver inte betala.', distractors: ['Du får inte betala.', 'Du vill inte betala.', 'Du kan inte betala.'], explanation: '"behöver inte" = not necessary; "får inte" = forbidden.' }),
    makeMcq({ topicId: 'verb-modals', prompt: 'What does "Jag vill ha te" mean?', correct: 'I want tea.', distractors: ['I will have tea.', 'I must have tea.', 'I can have tea.'], explanation: '"Vill" always means "want".' }),
    makeMcq({ topicId: 'verb-particles', prompt: 'How do you say "Turn it off!"?', correct: 'Stäng av den!', distractors: ['Stäng den av!', 'Av stäng den!', 'Stäng av inte den!'], explanation: 'Keep object pronouns AFTER the particle.' }),
    makeMcq({ topicId: 'verb-passive', prompt: 'Present s-passive of "stänga" (Group 2):', correct: 'stängs', distractors: ['stängers', 'stängde', 'stängas'], explanation: 'Drop -er before adding -s: stängs.' }),
    makeMcq({ topicId: 'verb-passive', prompt: 'Which verb is a deponent verb (active meaning, -s ending)?', correct: 'hoppas', distractors: ['öppnas', 'byggdes', 'serveras'], explanation: '"Hoppas" means "to hope".' }),
    makeMcq({ topicId: 'verb-subjunctive', prompt: 'Complete: "Om jag ___ du skulle jag tacka ja."', correct: 'vore', distractors: ['är', 'blir', 'har'], explanation: 'Surviving subjunctive of "vara" is "vore".' }),
    makeMcq({ topicId: 'verb-past', prompt: 'Past tense of "att köpa" (voiceless p):', correct: 'köpte', distractors: ['köpde', 'köpade', 'köpt'], explanation: 'Voiceless k, p, s, t, x trigger "-te".' }),
    makeMcq({ topicId: 'verb-present', prompt: 'Present tense of "att köra" (-r stem):', correct: 'kör', distractors: ['körer', 'körar', 'körde'], explanation: 'Stems ending in -r drop the extra -er.' }),
    makeMcq({ topicId: 'verb-passive', prompt: 'Agent preposition in passive sentences ("written by"):', correct: 'av', distractors: ['för', 'med', 'om'], explanation: 'Boken skrevs av Astrid Lindgren.' }),
    makeMcq({ topicId: 'verb-imperative', prompt: 'Imperative of "att lyssna" (Group 1):', correct: 'Lyssna!', distractors: ['Lyssn!', 'Lyssnar!', 'Lyssnade!'], explanation: 'Group 1 keeps its -a in the imperative.' }),
    makeMcq({ topicId: 'verb-future', prompt: 'Complete: "Jag ___ hjälpa dig i morgon." (promise)', correct: 'ska', distractors: ['kommer att', 'ska att', 'tänker att'], explanation: 'Promises use "ska".' }),
    makeMcq({ topicId: 'verb-passive', prompt: 'Complete bli-passive: "Huset blev ___." (byggd/byggt)', correct: 'byggt', distractors: ['byggd', 'byggda', 'bygger'], explanation: '"Huset" is an ett-word → "byggt".' }),
  ], { prefix: 'cat-verbs-exam', topicId: 'cat-verbs', targetCount: 30 });

  return { topics, moduleExams };
}
