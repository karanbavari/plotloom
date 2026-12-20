/**
 * Rule tables of the prose lint: regular-expression sources per language. The English lists port the
 * AITells and NovelCraft Vale styles of darkliquid/novel (MIT, see THIRD_PARTY_NOTICES.md) and extend them; the
 * Hindi and Hinglish lists are Plotloom's own. Sources are matched case-insensitively with Unicode word edges,
 * so they carry no `\b`; Devanagari sources must not use character classes, because {@link compileSource}
 * widens nukta and nasal marks.
 * @module @plotloom/prose-lint/rules
 */

import type { LintSeverity, ProseLanguage } from './types.ts'

/** One tier of banned phrases. */
export type PhraseTier = {
  severity: LintSeverity
  message: string
  patterns: readonly string[]
}

/** Opening-sentence categories that read as stock chapter openers. */
export type OpenerCategory = 'weather' | 'waking' | 'dream' | 'mirror'

/** The regular-expression sources of one language. */
export type RuleSet = {
  banned: readonly PhraseTier[]
  notXButY: readonly string[]
  filterVerbs: readonly string[]
  toldEmotions: readonly string[]
  openers: { readonly [C in OpenerCategory]: readonly string[] }
  /** Characters that end a sentence. */
  sentenceEnd: string
}

const TIER_1 = 'Stock machine phrase; rewrite it with a concrete, specific detail from this scene.'
const TIER_2 = 'Overused machine-prose word; check whether a plainer word in the story\'s voice fits better.'
const TIER_3 = 'Common cliche; fine once, but replace it if it repeats or stands in for real blocking.'

const EN_PRONOUN = '(?:he|she|they|i|we|you)'

const EN_EMOTION_ADJ = '(?:angry|furious|sad|happy|afraid|scared|terrified|nervous|anxious|relieved|jealous|guilty'
  + '|ashamed|lonely|hopeful|desperate|overwhelmed|excited|heartbroken|devastated|elated|miserable|embarrassed|frustrated)'

const EN_EMOTION_NOUN = '(?:dread|rage|anger|fear|joy|sorrow|grief|relief|guilt|shame|sadness|panic|nausea|excitement'
  + '|longing|despair|hope|anxiety|happiness|love|emotion)'

const ENGLISH: RuleSet = {
  banned: [
    {
      severity: 'error',
      message: TIER_1,
      patterns: [
        'a\\s+testament\\s+to', '(?:rich\\s+)?tapestry\\s+of', 'palpable\\s+(?:tension|silence|fear|relief)',
        'sent\\s+(?:a\\s+)?shivers?\\s+down', 'little\\s+did\\s+' + EN_PRONOUN + '\\s+know', 'delv(?:e|ed|es|ing)\\s+into',
        'in\\s+the\\s+grand\\s+scheme(?:\\s+of\\s+things)?', 'a\\s+symphony\\s+of', 'a\\s+(?:delicate\\s+)?dance\\s+of',
        '(?:it\\s+was\\s+as\\s+if\\s+)?time\\s+(?:itself\\s+)?(?:seemed\\s+to\\s+)?st(?:ood|and)\\s+still',
        'served\\s+as\\s+a\\s+(?:stark\\s+)?reminder', 'a\\s+stark\\s+reminder', 'hung\\s+heavy\\s+in\\s+the\\s+air',
        'the\\s+air\\s+(?:was\\s+)?thick\\s+with\\s+(?:tension|anticipation|unspoken)',
        'eyes\\s+that\\s+held\\s+(?:a\\s+thousand|the\\s+weight)',
        'a\\s+breath\\s+' + EN_PRONOUN + '\\s+didn[\'’]t\\s+know\\s+' + EN_PRONOUN + '\\s+(?:was|were|had\\s+been)\\s+holding',
        'barely\\s+above\\s+a\\s+whisper', 'an?\\s+unspoken\\s+(?:understanding|agreement|promise)',
        'the\\s+weight\\s+of\\s+the\\s+world', 'echoed\\s+through\\s+the\\s+(?:halls|room|silence|night)',
        'something\\s+shifted', 'a\\s+kaleidoscope\\s+of', 'heart\\s+skipped\\s+a\\s+beat', 'blood\\s+ran\\s+cold',
        'deafening\\s+silence', 'eyes\\s+widened\\s+in\\s+(?:shock|horror|surprise)', 'dark\\s+and\\s+stormy',
        'somewhere,?\\s+a\\s+dog\\s+barked', 'a\\s+mix(?:ture)?\\s+of\\s+\\p{L}+\\s+and\\s+\\p{L}+',
      ],
    },
    {
      severity: 'warning',
      message: TIER_2,
      patterns: [
        'delv(?:e|ed|es|ing)', 'tapestry', 'testament', 'symphony', 'labyrinth(?:ine)?', 'crucible', 'kaleidoscope',
        'ineffable', 'unspoken', 'palpable', 'resonat(?:e|ed|es|ing)', 'underscored', 'beacon', 'abyss', 'tendrils',
        'cacophony', 'ephemeral', 'visceral', 'ethereal', 'myriad', 'crescendo', 'mosaic', 'alchemy', 'intricate',
        'unwavering', 'indomitable', 'ministrations', 'in\\s+that\\s+moment', 'the\\s+weight\\s+of',
        'a\\s+(?:flicker|pang|glimmer|hint)\\s+of', 'crystal\\s+clear', 'couldn[\'’]t\\s+help\\s+but',
      ],
    },
    {
      severity: 'info',
      message: TIER_3,
      patterns: [
        'jaws?\\s+clenched', 'knuckles\\s+(?:turned|went)\\s+white', 'breath\\s+hitched', 'eyes\\s+narrowed',
        'gaze\\s+softened', 'let\\s+out\\s+a\\s+(?:shaky\\s+)?breath', 'swallowed\\s+hard', 'chest\\s+tightened',
        'pulse\\s+quickened', 'lips\\s+curved\\s+into\\s+a', 'brows?\\s+furrowed', 'suddenly',
      ],
    },
  ],
  notXButY: [
    'not\\s+(?:just|merely|only|simply)\\s+[^.!?\\n]{1,60}?,?\\s*but',
    'not\\s+(?:a|an|the)\\s+\\p{L}+(?:\\s+\\p{L}+)?\\s*[,;—-]+\\s*but\\s+(?:a|an|the)',
    'not\\s+(?:because|out\\s+of)\\s+[^.!?\\n]{1,50}?,\\s*but\\s+(?:because|out\\s+of)',
    'not\\s+[^.!?\\n]{1,40}?(?:—|--)\\s*just',
    '(?:it|this|that|he|she|they)\\s+(?:wasn[\'’]t|was\\s+not|isn[\'’]t|is\\s+not)\\s+[^.!?\\n]{1,60}?[,;.—]\\s*'
      + '(?:it|this|that|he|she|they)\\s+(?:was|is)',
  ],
  filterVerbs: [
    EN_PRONOUN + '\\s+(?:could\\s+)?(?:see|saw|hear|heard|feel|felt|notice|noticed|watched|realized|realised|wondered)',
    '(?:seemed|appeared)\\s+to', '(?:began|started)\\s+to', 'knew\\s+that', 'thought\\s+that',
  ],
  toldEmotions: [
    '(?:felt|feels?|feeling|was|were|is|am|are|looked|sounded)\\s+(?:so\\s+|very\\s+|deeply\\s+|incredibly\\s+|suddenly\\s+)?'
      + EN_EMOTION_ADJ,
    '(?:was|were)\\s+(?:filled|overcome|consumed)\\s+(?:with|by)\\s+' + EN_EMOTION_NOUN,
    'an?\\s+(?:wave|surge|pang|rush|flood|stab|jolt|twinge|sense)\\s+of\\s+' + EN_EMOTION_NOUN,
    EN_EMOTION_NOUN + '\\s+(?:surged|washed|coursed|flooded|welled|bubbled|swelled)',
  ],
  openers: {
    weather: ['rain(?:ed|ing)?', 'sun(?:light|shine)?', 'wind', 'storm', 'snow(?:ed|ing)?', 'fog', 'mist', 'sky', 'clouds?', 'thunder', 'weather'],
    waking: ['woke', 'wakes', 'awoke', 'waking', 'alarm\\s+(?:clock|rang|went)', 'eyes\\s+(?:opened|fluttered)', 'opened\\s+(?:his|her|their|my)\\s+eyes'],
    dream: ['dream(?:s|t|ed|ing)?'],
    mirror: ['mirror', 'reflection'],
  },
  sentenceEnd: '.!?…',
}

const HI_EMOTION = '(?:गुस्सा|क्रोध|डर|भय|दुख|दुःख|खुशी|उदासी|घबराहट|बेचैनी|शर्म|ग्लानि|राहत|जलन|अकेलापन|निराशा|चिंता|खौफ)'
const HI_EMOTION_ADJ = '(?:उदास|खुश|नाराज|परेशान|दुखी|घबराया|घबराई|बेचैन|शर्मिंदा|अकेला|अकेली|निराश)'
const HI_SUBJECT = '(?:उसने|मैंने|हमने|उन्होंने|तुमने|आपने)'
const HI_DATIVE = '(?:उसे|मुझे|हमें|उन्हें|तुम्हें|आपको)'

const HINDI: RuleSet = {
  banned: [
    {
      severity: 'error',
      message: TIER_1,
      patterns: [
        '(?:एक|का|की|के)\\s+(?:जीता-जागता\\s+)?(?:प्रमाण|सबूत)\\s+(?:है|था|थी)', 'ताना-बाना', 'ताने-बाने',
        'रीढ़\\s+में\\s+(?:एक\\s+)?सिहरन', HI_DATIVE + '\\s+क्या\\s+पता\\s+था',
        '(?:समय|वक्त)\\s+(?:जैसे|मानो)\\s+(?:थम|रुक)\\s+(?:सा\\s+)?गया', 'हवा\\s+में\\s+तनाव',
        'एक\\s+अनकही\\s+(?:समझ|सहमति)', 'दुनिया\\s+(?:भर\\s+)?का\\s+बोझ',
        'एक\\s+अजीब\\s+सी\\s+(?:शांति|बेचैनी|खामोशी|चमक|कशिश|अनुभूति)', '(?:मानो|जैसे)\\s+समय\\s+(?:थम|रुक)\\s+(?:सा\\s+)?गया',
        'दिल\\s+की\\s+गहराइयों\\s+से', 'एक\\s+नई\\s+सुबह\\s+की\\s+शुरुआत', 'आँखों\\s+में\\s+एक\\s+(?:अजीब\\s+सी\\s+)?चमक',
        'मानो\\s+पूरी\\s+(?:दुनिया|कायनात)', 'कहीं\\s+दूर\\s+(?:एक\\s+)?कुत्ता\\s+भौंका',
      ],
    },
    {
      severity: 'warning',
      message: TIER_2,
      patterns: [
        'दिल\\s+की\\s+धड़कन(?:ें)?\\s+तेज\\s+हो\\s+(?:गई|गईं|गयी)', 'रोंगटे\\s+खड़े\\s+हो\\s+गए', 'सन्नाटा\\s+(?:पसर|छा)\\s+गया',
        '(?:गहरी\\s+)?(?:चुप्पी|खामोशी)\\s+छा\\s+गई', 'होंठों\\s+पर\\s+(?:एक\\s+)?(?:हल्की\\s+(?:सी\\s+)?)?मुस्कान',
        'रहस्यमयी\\s+मुस्कान', 'अविस्मरणीय', 'अलौकिक', 'अनकहा', 'अनकही', 'उस\\s+पल\\s+में',
      ],
    },
    {
      severity: 'info',
      message: TIER_3,
      patterns: [
        '(?:एक\\s+)?गहरी\\s+साँस\\s+(?:ली|लेते)', '(?:एक\\s+)?लंबी\\s+साँस\\s+छोड़ी', 'मुट्ठियाँ\\s+भिंच\\s+गईं',
        'जबड़ा\\s+भिंच\\s+गया', 'भौंहें\\s+तन\\s+गईं', 'अचानक',
      ],
    },
  ],
  notXButY: [
    'न\\s+(?:केवल|सिर्फ)\\s+[^।?!\\n]{1,80}?बल्कि',
    'नहीं\\s*(?:था|थी|थे|है|हैं)?\\s*,?\\s*(?:—|-)?\\s*बल्कि',
    '(?:सिर्फ|केवल|महज)\\s+[^।?!\\n]{1,60}?\\s+नहीं\\s+(?:था|थी|थे|है)\\s*(?:,|।|;|—)\\s*(?:वह|यह|वो)\\s+[^।?!\\n]{1,40}?\\s+(?:था|थी|थे|है)',
  ],
  filterVerbs: [
    HI_SUBJECT + '\\s+(?:देखा|सुना|महसूस\\s+किया|गौर\\s+किया|नोटिस\\s+किया)',
    HI_DATIVE + '\\s+(?:महसूस\\s+हुआ|लगा\\s+कि|एहसास\\s+हुआ|अहसास\\s+हुआ|दिखाई\\s+(?:दिया|दी)|सुनाई\\s+(?:दिया|दी))',
    '(?:देखने|सोचने|सुनने)\\s+(?:लगा|लगी|लगे)', 'ऐसा\\s+लग\\s+रहा\\s+था',
  ],
  toldEmotions: [
    HI_EMOTION + '\\s+(?:आया|आई|आ\\s+गया|आ\\s+गई|लगा|लगी|महसूस\\s+(?:हुआ|हुई|किया|की|कर))',
    HI_EMOTION + '\\s+की\\s+(?:एक\\s+)?लहर', HI_EMOTION + '\\s+(?:से\\s+)?(?:भर\\s+गया|भर\\s+गई|भरा\\s+हुआ|भरी\\s+हुई)',
    HI_EMOTION_ADJ + '\\s+महसूस\\s+(?:कर|हो|हुआ|हुई)',
    '(?:बहुत|काफी|बेहद)\\s+' + HI_EMOTION_ADJ + '\\s+(?:था|थी|थे|हो\\s+गया|हो\\s+गई)',
  ],
  openers: {
    weather: ['बारिश', 'धूप', 'हवा', 'आसमान', 'आकाश', 'बादल', 'तूफान', 'कोहरा', 'सूरज', 'मौसम'],
    waking: ['नींद\\s+खुली', 'आँख\\s+खुली', 'आँखें\\s+खुलीं', 'आँखें\\s+खोलीं', 'जागा', 'जागी', 'अलार्म'],
    dream: ['सपन\\p{L}*', 'ख्वाब'],
    mirror: ['आईन\\p{L}*', 'आइन\\p{L}*', 'शीशे'],
  },
  sentenceEnd: '।॥.!?…',
}

const HG_EMOTION = '(?:gussa|ghussa|krodh|dar|darr|dukh|khushi|udaasi|udasi|ghabrahat|bechaini|sharam|sharm|rahat|jalan'
  + '|akelapan|nirasha|chinta|khauf)'
const HG_EMOTION_ADJ = '(?:sad|happy|angry|nervous|guilty|lonely|udaas|udas|khush|naraz|naraaz|pareshan|dukhi|ghabraya'
  + '|ghabrayi|bechain|sharminda|akela|akeli)'
const HG_DATIVE = '(?:use|usse|mujhe|humein|hume|unhe|unhein|tumhe|tumhein|aapko)'

/** Hinglish-only sources; {@link ruleSet} appends the English lists, because Hinglish prose mixes in English. */
const HINGLISH_OWN: RuleSet = {
  banned: [
    {
      severity: 'error',
      message: TIER_1,
      patterns: [
        HG_DATIVE + '\\s+kya\\s+pata\\s+tha', '(?:time|samay|waqt|vakt)\\s+(?:jaise|mano|maano)\\s+(?:ruk|tham)\\s+(?:sa\\s+)?gaya',
        'hawa\\s+mein\\s+(?:ek\\s+)?tension', 'ek\\s+ajeeb\\s+si\\s+(?:shanti|bechaini|khamoshi|chamak|feeling|kashish)',
        'aankhon\\s+mein\\s+ek\\s+(?:ajeeb\\s+si\\s+)?chamak', 'duniya\\s+(?:bhar\\s+)?ka\\s+bojh',
        'ek\\s+ankahi\\s+(?:samajh|understanding)',
      ],
    },
    {
      severity: 'warning',
      message: TIER_2,
      patterns: [
        'dil\\s+ki\\s+dhadkan(?:ein|en)?\\s+tez\\s+ho\\s+(?:gayi|gayin|gai|gayi\\s+thi)', 'rongte\\s+khade\\s+ho\\s+gaye',
        'sannata\\s+(?:chha|pasar)\\s+gaya', 'khamoshi\\s+chha\\s+gayi', 'honthon\\s+par\\s+(?:ek\\s+)?(?:halki\\s+(?:si\\s+)?)?muskaan',
        'us\\s+pal\\s+mein',
      ],
    },
    {
      severity: 'info',
      message: TIER_3,
      patterns: ['(?:ek\\s+)?gehri\\s+saans\\s+(?:li|lete)', '(?:ek\\s+)?lambi\\s+saans\\s+chhodi', 'mutthiyan\\s+bhinch\\s+gayi', 'achanak'],
    },
  ],
  notXButY: [
    'na\\s+(?:sirf|keval|kewal)\\s+[^.!?\\n]{1,80}?balki',
    'nahi(?:n)?\\s*(?:tha|thi|the|hai|hain)?\\s*,?\\s*(?:—|-)?\\s*balki',
    '(?:sirf|bas|keval)\\s+[^.!?\\n]{1,60}?\\s+nahi(?:n)?\\s+(?:tha|thi|the|hai)\\s*[,.;—-]\\s*(?:woh|wo|yeh|ye|vo)\\s+[^.!?\\n]{1,40}?\\s+(?:tha|thi|the|hai)',
  ],
  filterVerbs: [
    '(?:usne|maine|humne|unhone|unhonne|tumne|aapne)\\s+(?:dekha|suna|mehsoos\\s+kiya|mahsoos\\s+kiya|feel\\s+kiya|notice\\s+kiya'
      + '|gaur\\s+kiya|ghaur\\s+kiya|realize\\s+kiya|realise\\s+kiya)',
    HG_DATIVE + '\\s+(?:mehsoos\\s+hua|mahsoos\\s+hua|laga\\s+ki|ehsaas\\s+hua|ahsaas\\s+hua|dikha|sunai\\s+(?:diya|di)|feel\\s+hua)',
    '(?:dekhne|sochne|sunne)\\s+(?:laga|lagi|lage)',
  ],
  toldEmotions: [
    HG_EMOTION + '\\s+(?:aaya|aya|aayi|aai|aa\\s+gaya|aa\\s+gayi|laga|lagi|feel\\s+hua|feel\\s+hui|mehsoos\\s+hua|mahsoos\\s+hua)',
    HG_EMOTION + '\\s+ki\\s+(?:ek\\s+)?lehar',
    HG_EMOTION_ADJ + '\\s+(?:feel\\s+(?:kar|ho|hua|hui|kiya|ki)|mehsoos|mahsoos)',
    '(?:bahut|bohot|bahot|kaafi|kafi|bilkul)\\s+' + HG_EMOTION_ADJ + '\\s+(?:tha|thi|the|ho\\s+gaya|ho\\s+gayi)',
  ],
  openers: {
    weather: ['baarish', 'barish', 'dhoop', 'hawa', 'aasman', 'asmaan', 'aasmaan', 'badal', 'toofan', 'suraj', 'mausam'],
    waking: ['neend\\s+khuli', 'aankh\\s+khuli', 'aankhein\\s+khuli', 'aankhein\\s+kholi', 'jaaga', 'jaagi'],
    dream: ['sapn\\p{L}*', 'khwab'],
    mirror: ['aaina', 'aaine', 'sheesha', 'sheeshe'],
  },
  sentenceEnd: '.!?…।',
}

/**
 * The regular-expression sources of one language.
 * @param language - rule-set language.
 * @returns English for `en`, Devanagari Hindi for `hi`, and Hinglish plus English for `hinglish`.
 */
export function ruleSet(language: ProseLanguage): RuleSet {
  switch (language) {
    case 'en': return ENGLISH
    case 'hi': return HINDI
    case 'hinglish': return {
      banned: HINGLISH_OWN.banned.map((tier, index) => ({
        ...tier,
        patterns: [...tier.patterns, ...ENGLISH.banned[index]?.patterns ?? []],
      })),
      notXButY: [...HINGLISH_OWN.notXButY, ...ENGLISH.notXButY],
      filterVerbs: [...HINGLISH_OWN.filterVerbs, ...ENGLISH.filterVerbs],
      toldEmotions: [...HINGLISH_OWN.toldEmotions, ...ENGLISH.toldEmotions],
      openers: {
        weather: [...HINGLISH_OWN.openers.weather, ...ENGLISH.openers.weather],
        waking: [...HINGLISH_OWN.openers.waking, ...ENGLISH.openers.waking],
        dream: [...HINGLISH_OWN.openers.dream, ...ENGLISH.openers.dream],
        mirror: [...HINGLISH_OWN.openers.mirror, ...ENGLISH.openers.mirror],
      },
      sentenceEnd: HINGLISH_OWN.sentenceEnd,
    }
  }
}

/** Romanized Hindi function words that mark Hinglish; none is also a common English word. */
export const HINGLISH_MARKERS: ReadonlySet<string> = new Set([
  'hai', 'hain', 'nahi', 'nahin', 'nhi', 'kya', 'tha', 'thi', 'mein', 'aur', 'bhi', 'toh', 'ki', 'ka', 'ke', 'kar',
  'raha', 'rahi', 'gaya', 'gayi', 'yaar', 'kuch', 'bahut', 'bohot', 'accha', 'acha', 'theek', 'haan', 'kyun', 'kyunki',
  'lekin', 'magar', 'woh', 'wo', 'yeh', 'ye', 'uska', 'uski', 'usne', 'maine', 'mujhe', 'tum', 'tumhe', 'aap', 'hum',
  'apna', 'apni', 'kaise', 'kahan', 'jab', 'tab', 'abhi', 'phir', 'sirf', 'bas', 'matlab', 'unhe', 'use', 'wala', 'wali',
])

/** Precomposed nukta letters and the base consonant each one decomposes to. */
const NUKTA_LETTERS: readonly (readonly [string, string])[] = [
  ['\u0958', '\u0915'], ['\u0959', '\u0916'], ['\u095A', '\u0917'], ['\u095B', '\u091C'],
  ['\u095C', '\u0921'], ['\u095D', '\u0922'], ['\u095E', '\u092B'], ['\u095F', '\u092F'],
]

/**
 * Compile one rule source with Unicode word edges. Devanagari spelling variants match each other: a consonant
 * matches its nukta forms (precomposed or combining), and candrabindu matches anusvara.
 * @param source - regular-expression source from a {@link RuleSet}.
 * @returns a global, case-insensitive, Unicode regular expression.
 */
export function compileSource(source: string): RegExp {
  let widened = source.normalize('NFD').replaceAll('\u093C', '')
  for (const [precomposed, base] of NUKTA_LETTERS) widened = widened.replaceAll(precomposed, base)
  for (const [precomposed, base] of NUKTA_LETTERS) {
    widened = widened.replaceAll(base, `(?:${base}\u093C?|${precomposed})`)
  }
  widened = widened.replaceAll(/[\u0901\u0902]/gu, '(?:\u0901|\u0902)')
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${widened})(?![\\p{L}\\p{M}\\p{N}_])`, 'giu')
}
