import { describe, expect, it } from 'vitest'
import { autoFormat, hasMarkdown } from './autoFormat'

describe('autoFormat', () => {
  it('leaves text that already uses Markdown alone, apart from whitespace', () => {
    const md = '# Plan\r\n\r\n\r\n\r\n- one\r\n- two  '
    expect(autoFormat(md)).toBe('# Plan\n\n- one\n- two')
    expect(hasMarkdown('see [[Other note]]')).toBe(true)
  })

  it('keeps a single line or a short paragraph as written', () => {
    expect(autoFormat('Buy milk tomorrow')).toBe('Buy milk tomorrow')
    expect(autoFormat('Call Ana.\nShe has the keys.')).toBe('Call Ana.\nShe has the keys.')
  })

  it('turns a standalone first line into the title and later short lines into headings', () => {
    const text = 'Trip to Lisbon\n\nWe land on Friday morning and take the train.\n\nPACKING\n\nThe weather will be mild, bring a jacket.'
    expect(autoFormat(text)).toBe(
      '# Trip to Lisbon\n\nWe land on Friday morning and take the train.\n\n## Packing\n\nThe weather will be mild, bring a jacket.',
    )
  })

  it('makes a title from a first line followed directly by body text', () => {
    expect(autoFormat('Meeting notes\nWe agreed on the budget.\nNext call is Monday.')).toBe(
      '# Meeting notes\n\nWe agreed on the budget.\nNext call is Monday.',
    )
  })

  it('converts bullet characters and numbered items into Markdown lists', () => {
    const text = 'Groceries\n\nShopping:\n• eggs\n• bread\n\n1) wash\n2) dry'
    expect(autoFormat(text)).toBe('# Groceries\n\n## Shopping\n\n- eggs\n- bread\n\n1. wash\n2. dry')
  })

  it('joins lines that were wrapped mid-sentence, including hyphenated words', () => {
    const text = 'Report\n\nThe results show a clear\nimprovement in the infor-\nmation retrieval task.'
    expect(autoFormat(text)).toBe('# Report\n\nThe results show a clear improvement in the information retrieval task.')
  })

  it('does not turn a greeting or a sentence into a heading', () => {
    const text = 'Hi John,\nthanks for the files.\n\nSee you soon.'
    expect(autoFormat(text)).toBe('Hi John,\nthanks for the files.\n\nSee you soon.')
  })

  it('turns unmarked step-by-step instructions into a numbered list', () => {
    const text = 'How to pair the phone\nOpen Mindvault on the computer\nOpen Settings then Sync\nScan the QR code\nWait until both say Connected'
    expect(autoFormat(text)).toBe(
      '# How to pair the phone\n\n1. Open Mindvault on the computer\n2. Open Settings then Sync\n3. Scan the QR code\n4. Wait until both say Connected',
    )
  })

  it('normalizes Step N markers into a numbered list', () => {
    const text = 'Make coffee\nStep 1: Grind the beans\nStep 2: Heat the water\nStep 3: Pour over the grounds'
    expect(autoFormat(text)).toBe(
      '# Make coffee\n\n1. Grind the beans\n2. Heat the water\n3. Pour over the grounds',
    )
  })

  it('turns unmarked short items into bullets', () => {
    const text = 'Shopping list\nmilk\neggs\nsourdough bread\nolive oil'
    expect(autoFormat(text)).toBe('# Shopping list\n\n- milk\n- eggs\n- sourdough bread\n- olive oil')
  })

  it('does not turn a few prose sentences into a list', () => {
    const text = 'Today was fine.\nTomorrow looks busy.\nThe weekend is open.'
    expect(autoFormat(text)).toBe('Today was fine.\nTomorrow looks busy.\nThe weekend is open.')
  })

  it('structures mixed OCR-ish plaintext: headings, wrapped prose, steps and bullets', () => {
    const text = [
      'MEETING NOTES',
      '',
      'We agreed on the budget for Q1 and',
      'the timeline looks tight.',
      '',
      'Action items',
      'Finish the onboarding prototype',
      'Book five user interviews',
      'Draft the pricing page',
      '',
      'Open questions',
      'Who owns onboarding',
      'When do we ship',
      'Where is the spec',
    ].join('\n')
    expect(autoFormat(text)).toBe(
      [
        '# Meeting notes',
        '',
        'We agreed on the budget for Q1 and the timeline looks tight.',
        '',
        '## Action items',
        '',
        '1. Finish the onboarding prototype',
        '2. Book five user interviews',
        '3. Draft the pricing page',
        '',
        '## Open questions',
        '',
        '- Who owns onboarding',
        '- When do we ship',
        '- Where is the spec',
      ].join('\n'),
    )
  })

  it('formats unmarked lists even when a Markdown heading is already present', () => {
    const text = '# How to start\n\nWrite one question per idea\nReview new cards the next day\nDouble the gap after every correct answer'
    expect(autoFormat(text)).toBe(
      '# How to start\n\n1. Write one question per idea\n2. Review new cards the next day\n3. Double the gap after every correct answer',
    )
  })

  it('groups OCR sidebar-style one-liners into bullets under a label', () => {
    const text = 'Related\n\nThe forgetting curve\n\nActive recall\n\nInterleaving practice'
    expect(autoFormat(text)).toBe('# Related\n\n- The forgetting curve\n- Active recall\n- Interleaving practice')
  })

  it('leaves a fenced code block note unchanged besides whitespace', () => {
    const md = '# Script\n\n```js\nfunction foo() {\n  return 1\n}\n```'
    expect(autoFormat(md)).toBe(md)
  })

  it('does not reshape its own Markdown output', () => {
    const once = autoFormat('How to pair the phone\nOpen Mindvault on the computer\nOpen Settings then Sync\nScan the QR code')
    expect(autoFormat(once)).toBe(once)
  })
})
