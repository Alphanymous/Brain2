/**
 * Gives plain, unformatted text a Markdown shape when it is captured: a title, section headings, real lists and
 * paragraphs instead of hard-wrapped lines. Already-structured Markdown (lists, headings, fences) is left alone,
 * including notes that mix a heading with unmarked steps — only the unstructured blocks are shaped.
 */

const MARKDOWN_HINTS = [
  /^#{1,6} \S/m, // heading
  /^\s*[-*+] \S/m, // bullet list
  /^\s*\d+\. \S/m, // numbered list
  /^> /m, // quote
  /^```/m, // code block
  /\[[^\]\n]+\]\([^)\s]+\)/, // [link](url)
  /\[\[[^\]\n]+\]\]/, // [[wikilink]]
  /\*\*[^*\n]+\*\*/, // **bold**
  /^\|.+\|\s*$/m, // table row
  /^---\s*$/m, // rule or frontmatter
]

export function hasMarkdown(text: string): boolean {
  return MARKDOWN_HINTS.some((re) => re.test(text))
}

const BULLET = /^\s*[•●▪◦·‣⁃–—*-]\s+(.*)$/
const NUMBERED = /^\s*\(?(\d{1,3})[.)]\s+(.*)$/
const STEP_MARKER = /^\s*(?:step|paso)\s*(\d{1,3})[:.)\-\s]\s*(.*)$/i
const ORDINAL_MARKER = /^\s*(first|second|third|fourth|fifth|then|next|finally|lastly|primero|segunda|después|luego|entonces|finalmente)[,:.\-]\s+(.*)$/i
const MARKDOWN_LINE = /^(#{1,6} \S|\s*[-*+] \S|\s*\d+\. \S|> |```|\|.+\||---\s*$)/
const HOW_TO = /^(how to|cómo|steps?|pasos?|instructions?|instrucciones|recipe|receta|procedure|procedimiento|setup|guide|guía|action items?|tareas?|to-?do)\b/i
const QUESTION_START = /^(who|what|when|where|why|how|which|quién|quiénes|qué|cuándo|dónde|cómo|cuál|cuáles)\b/i
const ENDS_SENTENCE = /[.!?;,"'”’)\]]$/
const MAX_HEADING_CHARS = 60
const MAX_HEADING_WORDS = 8
const MAX_ITEM_WORDS = 14
const MAX_ITEM_CHARS = 100
const MIN_IMPLICIT = 3

const VERBS = new Set(
  (
    'open close go get grab put take make add remove delete click tap press select choose type write read save send ' +
    'call buy bring pack mix wait scan install set turn plug connect copy paste run start stop enable disable check ' +
    'review finish complete book draft grind heat pour wash dry cut fold place fill shake hold lift move create update ' +
    'fix test deploy build pair share download upload log sign enter attach insert wrap peel stir bake cook boil freeze ' +
    'serve walk drive meet ask tell show hide keep leave return pick drop swipe zoom scroll refresh restart charge ' +
    'follow use apply repeat continue skip confirm allow deny launch quit wipe rinse soak toast slice spread season ' +
    'preheat whisk beat knead chill drain toss garnish navigate pinch submit cancel undo redo search find filter sort ' +
    'pin archive trash restore sync clip import export backup capture dictate record play pause mute unmute crop rotate ' +
    'resize double triple wait plug unplug long-press ' +
    'abre cierra ve pon haz añade quita pulsa elige escribe guarda llama compra espera escanea instala copia pega ' +
    'ejecuta empieza para revisa termina mezcla lava corta crea borra actualiza prueba comparte descarga entra sirve ' +
    'pregunta conecta toca desliza busca inicia deten detén activa desactiva configura empareja'
  ).split(/\s+/),
)

const NON_IMPERATIVE = new Set(
  (
    'a an the this that these those there it its i i\'m i\'ve i\'d we we\'re we\'ve you you\'re they they\'re my our his her ' +
    'their if when while after before because although however hi hey hello dear thanks thank today tomorrow yesterday ' +
    'weekend monday tuesday wednesday thursday friday saturday sunday ' +
    'el la los las un una unos unas este esta estos estas eso esa hay es son está están yo tú nosotros mi mis si cuando ' +
    'hola gracias hoy mañana ayer'
  ).split(/\s+/),
)

function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Lines → paragraphs (blocks separated by blank lines). */
function blocks(text: string): string[][] {
  return text
    .split(/\n\s*\n/)
    .map((b) => b.split('\n').map((l) => l.replace(/\s+$/, '')))
    .filter((b) => b.some((l) => l.trim()))
}

function isMarkdownStructure(line: string): boolean {
  return MARKDOWN_LINE.test(line.trimEnd())
}

function explicitListLine(line: string): string | null {
  const b = BULLET.exec(line)
  if (b && b[1].trim()) return `- ${b[1].trim()}`
  const n = NUMBERED.exec(line)
  if (n && n[2].trim()) return `${Number(n[1])}. ${n[2].trim()}`
  const step = STEP_MARKER.exec(line)
  if (step && step[2].trim()) return `${Number(step[1])}. ${step[2].trim()}`
  return null
}

function firstWord(line: string): string {
  return line.trim().replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ'-].*$/, '').split(/\s+/)[0] ?? ''
}

function wordCount(line: string): number {
  return line.trim().split(/\s+/).filter(Boolean).length
}

function isQuestion(line: string): boolean {
  const t = line.trim()
  return QUESTION_START.test(t) || /\?\s*$/.test(t)
}

function isImperative(line: string): boolean {
  const t = line.trim()
  if (!t || isQuestion(t)) return false
  const first = firstWord(t)
  if (!first) return false
  const key = first.toLowerCase()
  if (NON_IMPERATIVE.has(key)) return false
  if (VERBS.has(key)) return true
  return wordCount(t) >= 3 && /^[A-ZÁÉÍÓÚÑ]/.test(first)
}

function isShortItem(line: string): boolean {
  const t = line.trim()
  if (!t || /^https?:\/\//i.test(t) || isMarkdownStructure(t)) return false
  if (t.length > MAX_ITEM_CHARS || wordCount(t) > MAX_ITEM_WORDS) return false
  return !/[.!?].+\S/.test(t)
}

function isDeclarativeProse(line: string): boolean {
  const t = line.trim()
  const first = firstWord(t).toLowerCase()
  return ENDS_SENTENCE.test(t) && (NON_IMPERATIVE.has(first) || /[.!] /.test(t))
}

function looksLikeImplicitList(lines: string[], min = MIN_IMPLICIT): boolean {
  if (lines.length < min) return false
  if (!lines.every(isShortItem)) return false
  const fragments = lines.filter((l) => !ENDS_SENTENCE.test(l.trim()))
  const questions = lines.filter(isQuestion)
  const imperatives = lines.filter(isImperative)
  const prose = lines.filter(isDeclarativeProse)
  if (prose.length >= Math.ceil(lines.length * 0.5) && fragments.length === 0 && questions.length === 0) return false
  return fragments.length >= 2 || imperatives.length >= 2 || questions.length >= 2
}

function listKind(heading: string | undefined, items: string[]): 'numbered' | 'bullet' {
  if (heading && HOW_TO.test(headingText(heading))) return 'numbered'
  const questions = items.filter(isQuestion)
  const stepish = items.filter((l) => STEP_MARKER.test(l) || NUMBERED.test(l) || isImperative(l))
  if (questions.length >= items.length / 2 && questions.length >= stepish.length) return 'bullet'
  if (stepish.length >= Math.ceil(items.length * 0.5)) return 'numbered'
  return 'bullet'
}

function itemBody(item: string): string {
  const explicit = explicitListLine(item)
  if (explicit) return explicit.replace(/^(?:- |\d+\. )/, '')
  const ord = ORDINAL_MARKER.exec(item)
  if (ord?.[2].trim()) return ord[2].trim()
  return item.trim()
}

function toList(items: string[], kind: 'numbered' | 'bullet'): string {
  return items.map((item, i) => (kind === 'numbered' ? `${i + 1}. ${itemBody(item)}` : `- ${itemBody(item)}`)).join('\n')
}

function isMergeableItem(line: string): boolean {
  const t = line.trim()
  if (!t || isMarkdownStructure(t) || !isShortItem(t)) return false
  if (!ENDS_SENTENCE.test(t)) return true
  return isQuestion(t) || isImperative(t)
}

/** OCR often puts a blank line between every short label; group those back into one list block. */
function regroup(parts: string[][]): string[][] {
  const out: string[][] = []
  let i = 0
  while (i < parts.length) {
    const part = parts[i]
    if (part.length !== 1 || !isMergeableItem(part[0])) {
      out.push(part)
      i++
      continue
    }
    const run = [part[0]]
    let j = i + 1
    while (j < parts.length && parts[j].length === 1 && isMergeableItem(parts[j][0])) {
      run.push(parts[j][0])
      j++
    }
    if (run.length >= MIN_IMPLICIT) out.push(run)
    else for (let k = i; k < j; k++) out.push(parts[k])
    i = j
  }
  return out
}

/** Join lines that were wrapped mid-sentence (PDFs, emails, terminals). Short list items stay separate. */
function unwrap(lines: string[]): string[] {
  const out: string[] = []
  for (const raw of lines) {
    const line = raw.trim()
    const prev = out[out.length - 1]
    const cont = prev !== undefined && /^[a-zà-ÿ(]/.test(line) && !ENDS_SENTENCE.test(prev) && !prev.endsWith(':')
    const hyphen = !!(prev?.endsWith('-') && /^[a-zà-ÿ]/.test(line))
    const truncated = !!prev && (hyphen || wordCount(prev) >= 4 || prev.length >= 35)
    if (cont && truncated) {
      out[out.length - 1] = hyphen ? prev.slice(0, -1) + line : `${prev} ${line}`
    } else {
      out.push(line)
    }
  }
  return out
}

function looksLikeHeading(line: string): boolean {
  const t = line.trim().replace(/:$/, '')
  if (!t || t.length > MAX_HEADING_CHARS || ENDS_SENTENCE.test(t)) return false
  if (/^https?:\/\//i.test(t) || isMarkdownStructure(t)) return false
  return t.split(/\s+/).length <= MAX_HEADING_WORDS
}

/** "IMPORTANT DATES" → "Important dates"; mixed case stays as written. */
function headingText(line: string): string {
  const t = line.trim().replace(/:$/, '').replace(/^#{1,6} /, '')
  if (t === t.toUpperCase() && /[A-Z]/.test(t)) return t.charAt(0) + t.slice(1).toLowerCase()
  return t
}

function headingMark(isFirst: boolean): string {
  return isFirst ? '#' : '##'
}

function formatBlock(lines: string[], isFirst: boolean, isOnly: boolean): string {
  if (lines.every(isMarkdownStructure)) return lines.join('\n')
  if (lines.some((l) => /^\|.+\|\s*$/.test(l) || /^> /.test(l))) return lines.join('\n')

  const asList = lines.map(explicitListLine)
  if (asList.every(Boolean)) return asList.join('\n')
  if (lines.length > 1 && asList.slice(1).every(Boolean) && looksLikeHeading(lines[0])) {
    return `${headingMark(isFirst)} ${headingText(lines[0])}\n\n${asList.slice(1).join('\n')}`
  }

  const unwrapped = unwrap(lines)
  const rest = unwrapped.slice(1)
  const minItems = unwrapped[0]?.trim().endsWith(':') ? 2 : MIN_IMPLICIT
  if (unwrapped.length > 1 && looksLikeHeading(unwrapped[0]) && looksLikeImplicitList(rest, minItems)) {
    return `${headingMark(isFirst)} ${headingText(unwrapped[0])}\n\n${toList(rest, listKind(unwrapped[0], rest))}`
  }
  if (looksLikeImplicitList(unwrapped)) {
    return toList(unwrapped, listKind(undefined, unwrapped))
  }
  if (unwrapped.length === 1 && !isOnly && looksLikeHeading(unwrapped[0])) {
    return `${headingMark(isFirst)} ${headingText(unwrapped[0])}`
  }
  if (isFirst && unwrapped.length > 1 && looksLikeHeading(unwrapped[0]) && !unwrapped[0].trim().endsWith(':')) {
    return `# ${headingText(unwrapped[0])}\n\n${unwrapped.slice(1).join('\n')}`
  }
  return unwrapped.join('\n')
}

/** Give unformatted text a Markdown structure. Fenced code is only whitespace-tidied. */
export function autoFormat(text: string): string {
  const clean = tidy(text.replace(/\u00a0/g, ' '))
  if (!clean) return clean
  // A fence can span blank lines; rewriting blocks would split it.
  if (/^```/m.test(clean)) return clean
  const parts = regroup(blocks(clean))
  if (parts.length === 1 && parts[0].length <= 2 && !parts[0].some((l) => explicitListLine(l))) return clean
  return parts.map((b, i) => formatBlock(b, i === 0, parts.length === 1)).join('\n\n')
}
