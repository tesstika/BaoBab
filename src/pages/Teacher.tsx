import { useState } from 'react'
import { groups, type App } from '../services/storage'
import {
  engines,
  jump,
  lessons,
  threats,
  trigger,
  type Material,
  type Plant,
  type RecordBook,
} from '../domain/platform'
import { games, lesson, plants } from '../content/catalog'
import { Health } from '../components/Health'
import { Tags } from './Catalog'
import { asset } from '../assets/speciesAssets'
export function Teacher(app: App) {
  const [edit, set] = useState(false)
  return (
    <>
      <div className="heading">
        <span className="eyebrow">{app.user.name} · Преподаватель</span>
        <h1>Кабинет преподавателя</h1>
      </div>
      <div className="tabs editorial">
        {['Редактор процесса студента', 'Редактор списка растений'].map((t, i) => (
          <button key={t} aria-pressed={edit === !!i} onClick={() => set(!!i)}>
            {t}
          </button>
        ))}
      </div>
      {edit ? <CatalogEditor {...app} /> : <Students {...app} />}
    </>
  )
}
function Students(app: App) {
  const { db } = app
  const [group, setGroup] = useState(groups[0]),
    [student, choose] = useState(''),
    [id, pick] = useState('')
  const users = db.users.filter((u) => u.group === group),
    user = users.find((u) => u.id === student) ?? users[0]
  const books = db.books.filter((b) => b.owner === user?.id),
    book = books.find((b) => b.id === id) ?? books[0]
  return (
    <div className="editor">
      <section className="stack care">
        <div className="eyebrow">Учебная группа</div>
        <label>
          Группа
          <select
            value={group}
            onChange={(e) => {
              setGroup(e.target.value)
              choose('')
              pick('')
            }}
          >
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Студент
          <select
            value={user?.id}
            onChange={(e) => {
              choose(e.target.value)
              pick('')
            }}
          >
            {users.map((u) => (
              <option value={u.id} key={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Активное растение
          <select value={book?.id} onChange={(e) => pick(e.target.value)}>
            {books.map((b, i) => (
              <option value={b.id} key={b.id}>
                {i + 1}. {db.plants.find((p) => p.speciesId === b.speciesId)?.name}
              </option>
            ))}
          </select>
        </label>
        {book && <Health b={book} />}
      </section>
      {book ? <Process key={book.id} {...app} book={book} /> : <p>У студента нет наблюдений.</p>}
    </div>
  )
}
function Process({ book, db, update }: App & { book: RecordBook }) {
  const [b, set] = useState(book),
    [saved, done] = useState(false)
  const p = db.plants.find((p) => p.speciesId === b.speciesId)!,
    stages = lessons(p, b)
  const n = stages.findIndex((s) => s.stageId === b.stageId) + 1
  return (
    <section className="folio study">
      <div className="process">
        <div className="mount">
          <img src={asset(b.speciesId, n)} alt="" />
        </div>
        <div>
          <h2>{p.name}</h2>
          <Tags b={b} p={p} />
        </div>
      </div>
      <form
        className="stack"
        onChange={() => done(false)}
        onSubmit={(e) => {
          e.preventDefault()
          done(update(b))
        }}
      >
        <div className="fields">
          <label>
            Здоровье (0–100)
            <input
              type="number"
              min={0}
              max={100}
              required
              value={b.health}
              onChange={(e) => set({ ...b, health: +e.target.value })}
            />
          </label>
          <label>
            Текущий этап
            <select
              value={b.stageId}
              onChange={(e) => {
                const target = e.target.value
                set({ ...jump(b, target), unlocked: Array.from(new Set([...b.unlocked, target])) })
              }}
            >
              {stages.map((s, i) => (
                <option key={s.stageId} value={s.stageId}>
                  {i + 1}. {s.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <strong>Открытые этапы</strong>
          <div className="row">
            {stages.map((s, i) => (
              <label className="check" key={s.stageId}>
                <input
                  type="checkbox"
                  checked={b.stageId === s.stageId || b.unlocked.includes(s.stageId)}
                  disabled={s.stageId === b.stageId}
                  onChange={(e) =>
                    set({
                      ...b,
                      unlocked: e.target.checked
                        ? [...b.unlocked, s.stageId]
                        : b.unlocked.filter((id) => id !== s.stageId),
                    })
                  }
                />
                {i + 1}
              </label>
            ))}
          </div>
          <small className="hint">Текущий этап открыт автоматически</small>
        </div>
        <label>
          Активное событие
          <select
            value={b.event?.kind ?? ''}
            onChange={(e) =>
              set(
                e.target.value
                  ? trigger(b, e.target.value as keyof typeof threats)
                  : { ...jump(b, b.stageId), unlocked: b.unlocked },
              )
            }
          >
            <option value="">Нет угрозы</option>
            {Object.entries(threats).map(([k, t]) => (
              <option value={k} key={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">Сохранить изменения</button>
        {saved && <output>Изменения сохранены</output>}
      </form>
    </section>
  )
}
function Upload({ change }: { change: (v: string) => void }) {
  return (
    <input
      aria-label="Загрузить иллюстрацию"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      onChange={(e) => {
        const f = e.target.files?.[0]
        if (!f) return
        if (f.size > 750000 || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
          return alert('Выберите PNG, JPEG или WebP до 750 КБ.')
        const reader = new FileReader()
        reader.onload = () => change(String(reader.result))
        reader.readAsDataURL(f)
      }}
    />
  )
}
const blank: Material = { title: '', body: '', type: 'Конспект / текст', stageId: '' }
function CatalogEditor({ db, save }: App) {
  const [p, set] = useState(db.plants[0]),
    [i, index] = useState(0),
    [m, attach] = useState(blank),
    [saved, done] = useState(false)
  function select(next: Plant) {
    set(next)
    index(0)
    attach(blank)
    done(false)
  }
  function patch(change: Partial<Plant>) {
    set({ ...p, ...change })
    done(false)
  }
  const s = p.stages[i],
    g = s.game
  const templates = [games.hail, games.overwatering, games.pests, games.disease, games.cultural_felling]
  function stage(change: Partial<typeof s>) {
    patch({ stages: p.stages.map((v, j) => (j === i ? { ...v, ...change } : v)) })
  }
  function resize(n: number) {
    index(Math.min(i, n - 1))
    patch({ stages: Array.from({ length: n }, (_, j) => p.stages[j] ?? lesson(j)) })
  }
  const fresh = !db.plants.some((v) => v.speciesId === p.speciesId)
  return (
    <div className="editor">
      <section className="stack care">
        <label>
          Растение
          <select
            value={p.speciesId}
            onChange={(e) => select(db.plants.find((v) => v.speciesId === e.target.value)!)}
          >
            {(fresh ? [...db.plants, p] : db.plants).map((v) => (
              <option value={v.speciesId} key={v.speciesId}>
                {v.name || 'Новый вид'}
              </option>
            ))}
          </select>
        </label>
        <button
          className="jury"
          onClick={() =>
            select({
              ...plants[0],
              name: '',
              latin: '',
              description: '',
              region: '',
              lat: 0,
              lon: 0,
              speciesId: crypto.randomUUID(),
              habitats: ['Открытый участок', 'Питомник', 'Тень'],
              soil: 'Суглинок',
              stages: [lesson(0)],
              materials: [],
            })
          }
        >
          + Добавить растение
        </button>
        <button
          className="primary"
          onClick={() => {
            if (
              ![
                p.name,
                p.latin,
                p.region,
                p.description,
                ...p.stages.flatMap((t) => [t.title, t.theory, t.game.prompt, ...t.game.options]),
              ].every((v) => v.trim()) ||
              Math.abs(p.lat) > 90 ||
              Math.abs(p.lon) > 180 ||
              p.stages.some(
                (t) => ![t.penalty, t.reward].every((v) => Number.isInteger(v) && v >= 0 && v <= 100),
              )
            )
              return alert(
                'Заполните карточку и теорию каждого этапа. Проверьте координаты и баллы от 0 до 100.',
              )
            const next = { ...p, contentVersion: String(Date.now()) }
            if (
              !save({
                plants: fresh
                  ? [...db.plants, next]
                  : db.plants.map((v) => (v.speciesId === p.speciesId ? next : v)),
              })
            )
              return
            set(next)
            done(true)
          }}
        >
          Сохранить изменения
        </button>
        {saved && <output>Изменения сохранены</output>}
        <small>
          Новый состав этапов действует для новых наблюдений. Тексты и материалы обновятся у всех студентов.
        </small>
      </section>
      <div className="stack">
        <section className="folio study stack">
          <h2>Карточка растения</h2>
          <div className="fields">
            {(['name', 'latin', 'region'] as const).map((k, j) => (
              <label key={k}>
                {['Название', 'Латинское название', 'Регион'][j]}
                <input value={p[k]} onChange={(e) => patch({ [k]: e.target.value })} />
              </label>
            ))}
            <label>
              Количество этапов
              <select value={p.stages.length} onChange={(e) => resize(+e.target.value)}>
                {Array.from({ length: 12 }, (_, j) => (
                  <option key={j}>{j + 1}</option>
                ))}
              </select>
            </label>
            {(['lat', 'lon'] as const).map((k) => (
              <label key={k}>
                {k === 'lat' ? 'Широта' : 'Долгота'}
                <input
                  type="number"
                  step="any"
                  value={p[k]}
                  onChange={(e) => patch({ [k]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Описание
            <textarea value={p.description} onChange={(e) => patch({ description: e.target.value })} />
          </label>
        </section>
        <section className="folio study stack">
          <h2>Прикрепить учебный материал</h2>
          <div className="fields">
            <label>
              Куда прикрепить
              <select value={m.stageId} onChange={(e) => attach({ ...m, stageId: e.target.value })}>
                <option value="">Всё растение</option>
                {p.stages.map((v, j) => (
                  <option value={v.stageId} key={v.stageId}>
                    {j + 1}. {v.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Тип материала
              <select value={m.type} onChange={(e) => attach({ ...m, type: e.target.value, body: '' })}>
                {['Конспект / текст', 'Ссылка', 'Иллюстрация / схема'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Заголовок материала
            <input value={m.title} onChange={(e) => attach({ ...m, title: e.target.value })} />
          </label>
          {m.type === 'Иллюстрация / схема' && <Upload change={(body) => attach({ ...m, body })} />}
          {!m.body.startsWith('data:image/') && (
            <label>
              Содержание или URL
              <textarea value={m.body} onChange={(e) => attach({ ...m, body: e.target.value })} />
            </label>
          )}
          <button
            className="jury"
            disabled={!m.title.trim() || !m.body.trim()}
            onClick={() => {
              patch({ materials: [m, ...p.materials] })
              attach(blank)
            }}
          >
            Добавить материал
          </button>
          {p.materials.map((v, j) => (
            <div className="between" key={j}>
              {v.title} · {p.stages.find((t) => t.stageId === v.stageId)?.title ?? 'Весь вид'}
              <button onClick={() => patch({ materials: p.materials.filter((_, k) => k !== j) })}>
                Удалить
              </button>
            </div>
          ))}
        </section>
        <section className="folio study stack">
          <h2>Этапы и задания</h2>
          <label>
            Этап роста
            <select value={i} onChange={(e) => index(+e.target.value)}>
              {p.stages.map((v, j) => (
                <option value={j} key={v.stageId}>
                  {j + 1}. {v.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Название этапа
            <input value={s.title} onChange={(e) => stage({ title: e.target.value })} />
          </label>
          <label>
            Теория
            <textarea value={s.theory} onChange={(e) => stage({ theory: e.target.value })} />
          </label>
          <label>
            Изображение этапа
            <Upload change={(image) => stage({ image })} />
          </label>
          {s.image && (
            <button onClick={() => stage({ image: undefined })}>Вернуть исходное изображение</button>
          )}
          <div className="fields">
            <label>
              Событие
              <select
                value={s.kind}
                onChange={(e) => {
                  const kind = e.target.value as keyof typeof threats
                  stage({ kind, game: games[kind] })
                }}
              >
                {Object.entries(threats).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Мини-игра
              <select
                value={templates.findIndex((v) => v.type === g.type)}
                onChange={(e) => stage({ game: templates[+e.target.value] })}
              >
                {templates.map((v) => (
                  <option key={v.type} value={templates.indexOf(v)}>
                    {engines[v.type]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Бонус удобрений
              <input type="number" value={s.reward} onChange={(e) => stage({ reward: +e.target.value })} />
            </label>
            <label>
              Штраф (реалистичный +5)
              <input type="number" value={s.penalty} onChange={(e) => stage({ penalty: +e.target.value })} />
            </label>
          </div>
          <label>
            Текст задания
            <input value={g.prompt} onChange={(e) => stage({ game: { ...g, prompt: e.target.value } })} />
          </label>
          {g.type === 'quiz' &&
            g.options.map((o, j) => (
              <label key={j}>
                Вариант {j + 1}
                <input
                  value={o}
                  onChange={(e) =>
                    stage({
                      game: { ...g, options: g.options.map((v, k) => (k === j ? e.target.value : v)) },
                    })
                  }
                />
                <input
                  aria-label={'Верный вариант ' + (j + 1)}
                  type="radio"
                  checked={g.answers[0] === String(j)}
                  onChange={() => stage({ game: { ...g, answers: [String(j)] } })}
                />{' '}
                Верный ответ
              </label>
            ))}
          <label>
            Пояснение
            <textarea
              value={g.explanation}
              onChange={(e) => stage({ game: { ...g, explanation: e.target.value } })}
            />
          </label>
        </section>
      </div>
    </div>
  )
}
