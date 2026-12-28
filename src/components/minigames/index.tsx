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
      <label>
        {item}
        <select
          value={values[i] ?? ''}
          onChange={(e) => {
            const next = [...values]
            next[i] = e.target.value
            change(next)
          }}
        >
          <option value="">Выберите причину</option>
          {game.options.map((o, j) => (
            <option key={j} value={j}>
              {o}
            </option>
          ))}
        </select>
      </label>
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
  const letters = new Map<string, string>()
  game.answers.forEach((word, i) =>
    [...word].forEach((_, j) => {
      const [x, y, v] = rows[i],
        key = [x + (v ? 0 : j), y + (v ? j : 0)].join('/')
      const letter = values[i]?.[j] || ''
      const prev = letters.get(key)
      letters.set(key, prev && letter && prev !== letter ? '?' : prev || letter)
    }),
  )
  return (
    <>
      <div className="cross" aria-hidden="true">
        {Array.from(letters, ([k, v]) => {
          const [x, y] = k.split('/').map(Number)
          return (
            <b key={k} style={{ gridColumn: x + 1, gridRow: y - 2 }}>
              {v}
            </b>
          )
        })}
      </div>
      {game.items.map((item, i) => (
        <div className="pair" key={i}>
          <label>
            {i + 1}. {item} ({game.answers[i].length}, {i === 1 ? 'вниз' : 'вправо'})
            <input
              value={values[i] ?? ''}
              maxLength={game.answers[i].length}
              onChange={(e) => {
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
