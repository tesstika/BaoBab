import { useState } from 'react'
import { letterCount } from '../../domain/letters'
import { Choice, numbered } from '../Choice'
import type { Game } from '../../domain/platform'
type Props = { game: Game; values: string[]; change: (v: string[]) => void }
function QuizGame({ game, values, change }: Props) {
  return game.options.map((o, i) => (
    <label key={i}>
      <input
        name="quiz"
        type="radio"
        checked={values[0] === String(i)}
        onChange={() => change([String(i)])}
      />
      {o}
    </label>
  ))
}
function MatchingGame({ game, values, change }: Props) {
  return game.items.map((item, i) => (
    <div className="pair" key={i}>
      <Choice
        label={item}
        value={values[i] ?? ''}
        options={[['', 'Выберите причину'], ...numbered(game.options)]}
        onChange={(v) => {
          const next = [...values]
          next[i] = v
          change(next)
        }}
      />
    </div>
  ))
}
function GroupingGame({ game, values, change }: Props) {
  return game.items.map((item, i) => (
    <div className="group" key={i}>
      {item}
      <div className="switch">
        {game.options.map((o, j) => (
          <button
            key={j}
            aria-pressed={values[i] === String(j)}
            onClick={() => {
              const next = [...values]
              next[i] = String(j)
              change(next)
            }}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  ))
}
function SequenceGame({ game, values, change }: Props) {
  return (
    <>
      <small>Выбирайте действия по порядку. Повторное нажатие отменяет выбор.</small>
      {game.items.map((item, i) => {
        const key = String(i),
          position = values.indexOf(key)
        return (
          <button
            className="step"
            key={i}
            aria-pressed={position >= 0}
            onClick={() => change(position < 0 ? [...values, key] : values.filter((v) => v !== key))}
          >
            <b>{position < 0 ? '—' : position + 1}</b>
            {item}
          </button>
        )
      })}
    </>
  )
}
function CrosswordGame({ game, values, change }: Props) {
  // ЕЛЬ crosses ВЕНОК at Е, ХВОЯ crosses ВЕНОК at В.
  const rows = [
    [1, 4, 0],
    [1, 3, 1],
    [0, 3, 0],
  ]
  const [focus, highlight] = useState({ word: 0, cell: 0 })
  const active = new Map<string, number>()
  const starts = new Map<string, number>()
  const letters = new Map<string, string>()
  game.answers.forEach((word, i) =>
    [...word].forEach((_, j) => {
      const [x, y, v] = rows[i],
        key = [x + (v ? 0 : j), y + (v ? j : 0)].join('/')
      const letter = values[i]?.[j] || ''
      if (i === focus.word) active.set(key, j)
      if (!j) starts.set(key, i + 1)
      const prev = letters.get(key)
      letters.set(key, prev && letter && prev !== letter ? '?' : prev || letter)
    }),
  )
  return (
    <>
      <p className="cross-help">Введите буквы по подсказкам — в скобках указано число букв в слове.</p>
      <div className="cross" aria-hidden="true">
        {Array.from(letters, ([k, v]) => {
          const [x, y] = k.split('/').map(Number)
          return (
            <b
              key={k}
              data-word={active.has(k)}
              data-current={active.get(k) === focus.cell}
              style={{ gridColumn: x + 1, gridRow: y - 2 }}
            >
              {starts.has(k) && <small>{starts.get(k)}</small>}
              {v}
            </b>
          )
        })}
      </div>
      {game.items.map((item, i) => (
        <div className="pair clue" key={i} data-active={focus.word === i}>
          <label>
            <b>
              {i + 1} {i === 1 ? '↓' : '→'}
            </b>{' '}
            {item} ({letterCount(game.answers[i].length)})
            <input
              value={values[i] ?? ''}
              maxLength={game.answers[i].length}
              autoComplete="off"
              onFocus={() =>
                highlight({ word: i, cell: Math.min(values[i]?.length ?? 0, game.answers[i].length - 1) })
              }
              onSelect={(e) =>
                highlight({
                  word: i,
                  cell: Math.min(e.currentTarget.selectionStart ?? 0, game.answers[i].length - 1),
                })
              }
              onChange={(e) => {
                highlight({
                  word: i,
                  cell: Math.min(e.currentTarget.selectionStart ?? 0, game.answers[i].length - 1),
                })
                const next = [...values]
                next[i] = e.target.value.toUpperCase()
                change(next)
              }}
            />
          </label>
        </div>
      ))}
    </>
  )
}
export const components = {
  quiz: QuizGame,
  matching: MatchingGame,
  grouping: GroupingGame,
  sequence: SequenceGame,
  crossword: CrosswordGame,
}
