import { useCallback } from 'react'
import { PASSAGES } from '../../constants/passages'
import type { ChapterSnapshot } from '../../engine/types'
import { correctChars, WORD_RUSH_KEY_RULES } from '../../engine/wordRush'
import { useGameStore } from '../../store/gameStore'
import { TypingScreen } from './TypingScreen'

// Word Rush (spec 0005): a typing test on one passage. The typing body is the
// shared TypingScreen (spec 0006, AC-11); this only picks the passage and
// hands the finish to the store. No resume, no saving: a quit run is thrown away.

export function WordRushScreen() {
  const passageId = useGameStore((state) => state.passageId)
  // startWordGame always sets a passage; the fallback only keeps the types honest.
  const passage = PASSAGES.find((p) => p.id === passageId) ?? PASSAGES[0]
  const text = passage.text

  const onFinish = useCallback(
    (snapshot: ChapterSnapshot) => {
      useGameStore.getState().endWordGame({
        passageId: passage.id,
        correctChars: correctChars(text, snapshot.typed),
        correctKeys: snapshot.correctKeys,
        totalKeys: snapshot.totalKeys,
        seconds: snapshot.seconds,
      })
    },
    [passage.id, text],
  )

  return <TypingScreen key={passage.id} text={text} keyRules={WORD_RUSH_KEY_RULES} onFinish={onFinish} />
}
