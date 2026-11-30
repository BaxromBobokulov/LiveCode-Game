// Word Rush passages (spec 0005, AC-4 and AC-5).
//
// These 12 are placeholders. The team replaces the text here; nothing else
// needs to change. passages.test.ts checks every rule below, so a passage
// that breaks one fails the tests instead of confusing a player.
//
// Rules for every passage:
// - 40 to 400 characters.
// - Only A to Z, a to z, 0 to 9, space, and . , ? ! : ; -
// - No quote marks of any kind (they are dead keys on US International and
//   other layouts, so the player would get a wrong accented letter), no line
//   breaks, no leading or trailing space, never two spaces in a row.
// - Each id is unique and never changes (analytics groups runs by it).

export type Passage = {
  id: string
  text: string
}

export const PASSAGES: readonly Passage[] = [
  // Short
  { id: 'short-breath', text: 'Take a deep breath. Your code will still be there when you get back.' },
  { id: 'short-expert', text: 'Every expert was once a beginner who did not give up.' },
  { id: 'short-steps', text: 'Small steps every day add up to big progress.' },
  { id: 'short-puzzle', text: 'A bug is just a puzzle that has not been solved yet.' },

  // Medium
  {
    id: 'medium-robot',
    text: 'The robot rolled across the desk and stopped at the edge. It looked down, blinked twice, and decided that today was not the day to learn how to fly.',
  },
  {
    id: 'medium-map',
    text: 'Reading code is like reading a map. At first the lines and names look strange, but soon you start to see the roads, the turns, and where they lead.',
  },
  {
    id: 'medium-order',
    text: 'When a program runs, the computer follows each line in order. It never guesses and it never skips ahead. That is why one small typo can change everything.',
  },
  {
    id: 'medium-rain',
    text: 'Rain tapped on the window while the kettle started to whistle. Mira saved her work, stretched her arms, and smiled at the green checkmark on her screen.',
  },

  // Long
  {
    id: 'long-recipe',
    text: 'Learning to program is a lot like learning to cook. You start by following a recipe exactly, step by step, and you make a mess more than once. Over time you learn why each step matters, and one day you change the recipe to make it your own.',
  },
  {
    id: 'long-market',
    text: 'The night market opened at seven. Lanterns swung above the stalls, and the smell of fresh bread drifted down the street. Ali counted his coins twice, then bought two warm rolls: one for himself and one for the tired cat sleeping by the fountain.',
  },
  {
    id: 'long-names',
    text: 'A good variable name is a small gift to the next person who reads your code, and very often that person is you. Names like total, count, or userAge tell a story. Names like x2 or temp7 make the reader stop, scroll back, and guess what you meant.',
  },
  {
    id: 'long-mountains',
    text: 'Mountains do not move in a day, and neither do skills. Type a little, rest a little, and come back tomorrow. Your fingers will remember the keys before your mind does, and one morning you will notice that the words simply flow, one after another, without any effort at all.',
  },
]

/** Shortest and longest passage allowed, in characters (AC-5). */
export const PASSAGE_MIN_LENGTH = 40
export const PASSAGE_MAX_LENGTH = 400

/** Every character a passage may use (AC-5). */
const ALLOWED = /^[A-Za-z0-9 .,?!:;-]+$/

/**
 * The problems with one passage's text, or an empty list when it follows
 * every rule. Used by the passage tests, so the team sees exactly what to fix.
 */
export function passageProblems(text: string): string[] {
  const problems: string[] = []
  if (text.length < PASSAGE_MIN_LENGTH) problems.push(`shorter than ${PASSAGE_MIN_LENGTH} characters`)
  if (text.length > PASSAGE_MAX_LENGTH) problems.push(`longer than ${PASSAGE_MAX_LENGTH} characters`)
  if (!ALLOWED.test(text)) problems.push('uses a character outside A-Z, a-z, 0-9, space and . , ? ! : ; -')
  if (text !== text.trim()) problems.push('starts or ends with a space')
  if (text.includes('  ')) problems.push('has two spaces in a row')
  return problems
}
