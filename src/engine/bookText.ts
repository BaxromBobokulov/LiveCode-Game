// Book source text to typeable paragraphs (spec 0007). This file has no
// imports on purpose: the Vite plugin in `vite/libraryBooksPlugin.ts` loads it
// at build time, and the chapter lengths saves are checked against come from
// exactly this function.

/**
 * A source chapter's raw text as typeable paragraphs (spec 0006, AC-2): one
 * paragraph per line, empty lines and scene breaks (`* * *`) dropped.
 * Wikisource footnotes are removed and `…` becomes `...`. Quote
 * marks, brackets (round and square, their words kept), `$` and the dialogue
 * dash at the start of a line are removed,
 * other dashes become a hyphen, non breaking spaces become spaces, and spaces
 * are tidied. Accented Latin letters become their plain letter (café to cafe);
 * other letters are not touched, so the result still goes through the
 * `libraryTextProblems` check in books.test.ts.
 */
export function sourceParagraphs(text: string): string[] {
  return text
    // Wikisource footnotes ("[efn_notes]Author's note.[/efn_notes]") sit mid sentence; they are not the story.
    .replace(/\[efn_notes\][\s\S]*?\[\/efn_notes\]/g, '')
    // Accented Latin letters from loanwords (café, façade, Hôtel) lose their accent: the Library
    // reads raw keydown events and has no way to type them on an English layout. Latin-1 only,
    // so Cyrillic ё and й are untouched.
    .replace(/[\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/g, (char) => char.normalize('NFD').replace(/[\u0300-\u036F]/g, ''))
    .replace(/…/g, '...')
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/ /g, ' ')
        .replace(/^\s*[—–-]\s*/, '')
        .replace(/[—–]/g, '-')
        .replace(/[«»“”„"()[\]$*]/g, '')
        .replace(/\s+/g, ' ')
        .replace(/ ([.,?!:;])/g, '$1')
        .trim(),
    )
    .filter((line) => line.length > 0)
}

/** The text typed for a chapter: its paragraphs joined by one space. Its length is the chapter's `length`. */
export function joinParagraphs(paragraphs: readonly string[]): string {
  return paragraphs.join(' ')
}

/**
 * A chapter's paragraphs cut into parts of at most `max` characters each
 * (spec 0006: a source chapter over LIBRARY_MAX_CHAPTER_CHARS is split into
 * parts). Cuts fall only between paragraphs, and the parts are about the same
 * length. A chapter that fits comes back as one part. Throws when one
 * paragraph alone is longer than `max`, since no cut could fix that.
 */
export function splitParagraphs(paragraphs: readonly string[], max: number): string[][] {
  const tooLong = paragraphs.find((paragraph) => paragraph.length > max)
  if (tooLong !== undefined) throw new Error(`a paragraph is ${tooLong.length} characters, over the ${max} limit`)

  const total = joinParagraphs(paragraphs).length
  for (let count = Math.max(1, Math.ceil(total / max)); count < paragraphs.length; count++) {
    const size = total / count
    const parts: string[][] = [[]]
    let start = 0 // where this paragraph starts in the whole chapter's text
    for (const paragraph of paragraphs) {
      const part = parts[parts.length - 1]
      // Start the next part once this paragraph's middle is past the next cut (size, 2 * size, ...).
      if (part.length > 0 && parts.length < count && start + paragraph.length / 2 > parts.length * size) parts.push([paragraph])
      else part.push(paragraph)
      start += paragraph.length + 1
    }
    if (parts.every((part) => joinParagraphs(part).length <= max)) return parts
  }
  // One paragraph per part always fits (checked above).
  return paragraphs.length === 0 ? [[]] : paragraphs.map((paragraph) => [paragraph])
}
