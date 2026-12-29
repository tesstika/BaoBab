import { Choice } from '../components/Choice'
import { useEffect, useState, useRef } from 'react'
import { followActive } from '../components/motion'
import { createId } from '../domain/id'
import { upload, watchStudents, type ReceiveStudents } from '../services/storage/teacherUpdates'
import { groups as localGroups, type App } from '../services/storage'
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
const twoDigits = (n: number) => String(n).padStart(2, '0')
function groupNames(app: App) {
  return app.online
    ? [...new Set(app.db.users.filter((u) => u.role === 'student').map((u) => u.group))]
    : localGroups
}
export default function Teacher(app: App & { receiveStudents: ReceiveStudents }) {
  const { online, receiveStudents, db } = app
  useEffect(() => {
    if (online) return watchStudents(receiveStudents, db.plants)
  }, [online, receiveStudents, db.plants])
  const [edit, set] = useState(false)
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => followActive(tabs.current!), [])
  return (
    <>
      <div className="heading">
        <span className="eyebrow">{app.user.name} · Преподаватель</span>
        <h1>Кабинет преподавателя</h1>
      </div>
      <dl className="overview">
        {[
          ['Группы', groupNames(app).length],
          ['Студенты', app.db.users.filter((u) => u.role === 'student').length],
          ['Активные наблюдения', app.db.books.length],
          ['Учебные материалы', app.db.plants.reduce((total, p) => total + p.materials.length, 0)],
        ].map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{twoDigits(Number(count))}</dd>
          </div>
        ))}
      </dl>
      <div ref={tabs} className="tabs editorial">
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
  const groups = groupNames(app)
  const [selectedGroup, setGroup] = useState(groups[0]),
    group = groups.includes(selectedGroup) ? selectedGroup : groups[0],
    [student, choose] = useState(''),
    [id, pick] = useState('')
  const users = db.users.filter((u) => u.role === 'student' && u.group === group),
    user = users.find((u) => u.id === student) ?? users[0]
  const books = db.books.filter((b) => b.owner === user?.id),
    book = books.find((b) => b.id === id) ?? books[0]
  return (
    <div className="editor">
      <section className="stack care">
        <div className="eyebrow">Учебная группа</div>
        <div className="studio-tabs" role="group" aria-label="Группа">
          {groups.map((g) => (
            <button
              key={g}
              aria-pressed={group === g}
              onClick={() => {
                setGroup(g)
                choose('')
                pick('')
              }}
            >
              {g || 'Без группы'}
            </button>
          ))}
        </div>
        <div className="roster" role="group" aria-label="Студенты">
          {users.map((u) => {
            const active = u.id === user.id
            const observations = db.books.filter((v) => v.owner === u.id)
            const current = active ? book : observations[0]
            return (
              <button
                key={u.id}
                aria-pressed={active}
                onClick={() => {
                  choose(u.id)
                  if (!active) pick('')
                }}
              >
                <span>
                  {u.name}
                  <small className="student-email">{u.email}</small>
                  <small>
                    Видов · {new Set(observations.map((v) => v.speciesId)).size}
                    {current &&
                      '   /   Этап ' +
                        twoDigits(current.stages.findIndex((s) => s.stageId === current.stageId) + 1)}
                  </small>
                </span>
                {current && (
                  <b
                    aria-label={'Здоровье ' + current.health + '%'}
                    style={
                      {
                        '--level':
                          current.health >= 70 ? '#3D9968' : current.health >= 40 ? '#D9A441' : '#D95338',
                      } as React.CSSProperties
                    }
                  >
                    {current.health}%
                  </b>
                )}
              </button>
            )
          })}
        </div>
        <Choice
          label="Активное растение"
          value={book?.id}
          onChange={pick}
          options={books.map((b, i) => [
            b.id,
            i + 1 + '. ' + db.plants.find((p) => p.speciesId === b.speciesId)?.name,
          ])}
        />
      </section>
      {book ? <Process key={book.id} {...app} book={book} /> : <p>У студента нет наблюдений.</p>}
    </div>
  )
}
function Process({ book, db, update }: App & { book: RecordBook }) {
  const [draft, set] = useState<RecordBook>(),
    b = draft ?? book,
    [saved, done] = useState(false)
  const p = db.plants.find((p) => p.speciesId === b.speciesId)!,
    stages = lessons(p, b)
  const n = stages.findIndex((s) => s.stageId === b.stageId) + 1
  return (
    <section className="folio study">
      <div className="process">
        <div className="mount">
          <img src={stages[n - 1].image ?? asset(b.speciesId, n)} alt="" />
        </div>
        <div>
          <h2>{p.name}</h2>
          <Tags b={b} p={p} />
        </div>
      </div>
      <form
        className="stack"
        onChange={() => done(false)}
        onSubmit={async (e) => {
          e.preventDefault()
          const ok = await update(b)
          if (ok) set(undefined)
          done(ok)
        }}
      >
        <div className="vitals">
          <div>
            <Health b={b} instant />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label="Уровень здоровья"
            value={b.health}
            onChange={(e) => set({ ...b, health: +e.target.value })}
          />
          <label>
            Здоровье (0–100)
            <input
              type="number"
              min={0}
              max={100}
              required
              value={b.health}
              onChange={(e) => set({ ...b, health: Math.min(100, Math.max(0, Math.round(+e.target.value))) })}
            />
          </label>
        </div>
        <div className="fields">
          <Choice
            label="Текущий этап"
            value={b.stageId}
            onChange={(target) => {
              done(false)
              set({ ...jump(b, target), unlocked: Array.from(new Set([...b.unlocked, target])) })
            }}
            options={stages.map((s, i) => [s.stageId, i + 1 + '. ' + s.title])}
          />
          {b.done.includes(b.stageId) ? (
            <small>Этап пройден · угрозы отключены</small>
          ) : (
            <Choice
              label="Активное событие"
              value={b.event?.kind ?? ''}
              onChange={(v) => {
                done(false)
                set(
                  v ? trigger(b, v as keyof typeof threats) : { ...jump(b, b.stageId), unlocked: b.unlocked },
                )
              }}
              options={[['', 'Нет угрозы'], ...Object.entries(threats)]}
            />
          )}
        </div>
        <div>
          <strong>Открытые этапы</strong>
          <div className="stage-tiles">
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
                <b>{twoDigits(i + 1)}</b>
                <span>{b.stageId === s.stageId ? 'Текущий' : s.title}</span>
              </label>
            ))}
          </div>
          <small className="hint">Текущий этап открыт автоматически</small>
        </div>
        <div className="row">
          <button className="primary">Сохранить изменения</button>
          {saved && <output>Изменения сохранены</output>}
        </div>
      </form>
    </section>
  )
}
function Upload({
  change,
  status,
  online,
}: {
  online: boolean
  change: (v: string, name: string, mime?: string) => void
  status?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(change)
  latest.current = change
  return (
    <div className="upload">
      <button className="jury" type="button" onClick={() => input.current?.click()}>
        {status ? 'Загрузить изображение этапа' : online ? 'Загрузить файл' : 'Загрузить иллюстрацию'}
      </button>
      {status && <small aria-live="polite">{status}</small>}
      <input
        ref={input}
        hidden
        aria-label="Загрузить иллюстрацию"
        type="file"
        accept={
          'image/png,image/jpeg,image/webp' +
          (online && !status ? ',application/pdf,text/plain,text/markdown,.md' : '')
        }
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          e.target.value = ''
          if (online) {
            try {
              const result = await upload(f)
              if (input.current) latest.current(result.url, f.name, result.mimeType)
            } catch (e) {
              alert(e instanceof Error ? e.message : 'Ошибка загрузки.')
            }
            return
          }
          if (f.size > 750000 || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
            return alert('Выберите PNG, JPEG или WebP до 750 КБ.')
          const reader = new FileReader()
          reader.onload = () => {
            if (input.current) latest.current(String(reader.result), f.name)
          }
          reader.readAsDataURL(f)
        }}
      />
    </div>
  )
}
const blank: Material = { title: '', body: '', type: 'Конспект / текст', stageId: '' }
function CatalogEditor({ db, save, online }: App) {
  const [p, set] = useState(db.plants[0]),
    [tab, open] = useState(0),
    [i, index] = useState(0),
    [m, attach] = useState(blank),
    [saved, done] = useState(false)
  function select(next: Plant) {
    set(next)
    if (!next.name) open(0)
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
    const stages = Array.from({ length: n }, (_, j) => p.stages[j] ?? lesson(j))
    patch({
      stages,
      materials: p.materials.map((m) =>
        !m.stageId || stages.some((s) => s.stageId === m.stageId) ? m : { ...m, stageId: '' },
      ),
    })
  }
  const fresh = !db.plants.some((v) => v.speciesId === p.speciesId)
  return (
    <div className="editor">
      <section className="stack care">
        <div className="eyebrow">Коллекция видов</div>
        <div className="roster species-roster" role="group" aria-label="Растение">
          {(fresh ? [...db.plants, p] : db.plants).map((v) => (
            <button
              key={v.speciesId}
              aria-pressed={v.speciesId === p.speciesId}
              onClick={() => {
                if (v.speciesId !== p.speciesId) select(v)
              }}
            >
              <span className="mount">
                <img src={v.stages.at(-1)?.image ?? asset(v.speciesId, v.stages.length)} alt="" />
              </span>
              <span>
                {v.name || 'Новый вид'}
                <small>{v.latin}</small>
              </span>
            </button>
          ))}
        </div>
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
              speciesId: createId(),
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
          onClick={async () => {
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
              !(await save({
                plants: fresh
                  ? [...db.plants, next]
                  : db.plants.map((v) => (v.speciesId === p.speciesId ? next : v)),
              }))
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

      <section className="folio study stack workbook">
        <div className="studio-tabs" role="group" aria-label="Разделы редактора">
          {['Карточка вида', 'Этапы и задания', 'Учебные материалы'].map((t, j) => (
            <button key={t} aria-pressed={tab === j} onClick={() => open(j)}>
              {t}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <>
            <h2>{p.name || 'Новый вид'}</h2>
            <div className="fields">
              {(['name', 'latin', 'region'] as const).map((k, j) => (
                <label key={k}>
                  {['Название', 'Латинское название', 'Регион'][j]}
                  <input value={p[k]} onChange={(e) => patch({ [k]: e.target.value })} />
                </label>
              ))}
              <Choice
                label="Количество этапов"
                value={p.stages.length}
                onChange={(v) => resize(+v)}
                options={Array.from({ length: 12 }, (_, i) => [String(i + 1), String(i + 1)])}
              />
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
          </>
        )}
        {tab === 2 && (
          <div className="materials-grid">
            <div className="stack">
              <h2>Прикрепить материал</h2>
              <div className="fields">
                <Choice
                  label="Куда прикрепить"
                  value={m.stageId}
                  onChange={(v) => attach({ ...m, stageId: v })}
                  options={[
                    ['', 'Всё растение'],
                    ...p.stages.map((s, i): [string, string] => [s.stageId, i + 1 + '. ' + s.title]),
                  ]}
                />
                <Choice
                  label="Тип материала"
                  value={m.type}
                  onChange={(v) => attach({ ...m, type: v, body: '' })}
                  options={[
                    'Конспект / текст',
                    'Ссылка',
                    'Иллюстрация / схема',
                    ...(online ? ['Файл'] : []),
                  ].map((v) => [v, v])}
                />
              </div>
              <label>
                Заголовок материала
                <input value={m.title} onChange={(e) => attach({ ...m, title: e.target.value })} />
              </label>
              {online ? (
                <Upload
                  online
                  key={p.speciesId}
                  change={(body, name, mime) =>
                    attach({
                      ...m,
                      body,
                      title: m.title || name,
                      type: mime?.startsWith('image/') ? 'Иллюстрация / схема' : 'Файл',
                    })
                  }
                />
              ) : (
                m.type === 'Иллюстрация / схема' && (
                  <Upload online={false} key={p.speciesId} change={(body) => attach({ ...m, body })} />
                )
              )}
              {online && m.body.startsWith('/api/files/') ? (
                <small role="status">Файл загружен · {m.title}</small>
              ) : (
                !m.body.startsWith('data:image/') && (
                  <label>
                    Содержание или URL
                    <textarea value={m.body} onChange={(e) => attach({ ...m, body: e.target.value })} />
                  </label>
                )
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
            </div>
            <div className="materials-list">
              <h2>Материалы · {twoDigits(p.materials.length)}</h2>
              {!p.materials.length && <p>Пока нет материалов для этого вида.</p>}
              {p.materials.map((v, j) => (
                <article key={j}>
                  <div className="tags">
                    <small>
                      {v.type === 'Ссылка'
                        ? 'Ссылка'
                        : v.type === 'Конспект / текст'
                          ? 'Конспект'
                          : v.type === 'Файл'
                            ? 'Файл'
                            : 'Схема'}
                    </small>
                    <small>{p.stages.find((t) => t.stageId === v.stageId)?.title ?? 'Весь вид'}</small>
                  </div>
                  <strong>{v.title}</strong>
                  <button
                    className="jury"
                    onClick={() => patch({ materials: p.materials.filter((_, k) => k !== j) })}
                  >
                    Удалить
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}
        {tab === 1 && (
          <>
            <div className="stage-preview">
              <div className="mount">
                <img src={s.image ?? asset(p.speciesId, i + 1)} alt={s.title} />
              </div>
              <div>
                <div className="stage-rail" role="group" aria-label="Этап роста">
                  {p.stages.map((v, j) => (
                    <button key={v.stageId} title={v.title} aria-pressed={i === j} onClick={() => index(j)}>
                      {twoDigits(j + 1)}
                    </button>
                  ))}
                </div>
                <Upload
                  online={online}
                  key={p.speciesId + s.stageId}
                  status={s.image ? s.imageName || 'Загруженное изображение' : 'Базовая пластина атласа'}
                  change={(image, imageName) => stage({ image, imageName })}
                />
                {s.image && (
                  <button onClick={() => stage({ image: undefined, imageName: undefined })}>
                    Вернуть исходное изображение
                  </button>
                )}
              </div>
            </div>
            <label>
              Название этапа
              <input value={s.title} onChange={(e) => stage({ title: e.target.value })} />
            </label>
            <label>
              Теория
              <textarea value={s.theory} onChange={(e) => stage({ theory: e.target.value })} />
            </label>
            <div className="fields rules">
              {' '}
              <Choice
                label="Событие"
                value={s.kind}
                onChange={(v) => {
                  const kind = v as keyof typeof threats
                  stage({ kind, game: games[kind] })
                }}
                options={Object.entries(threats)}
              />
              <Choice
                label="Мини-игра"
                value={templates.findIndex((v) => v.type === g.type)}
                onChange={(v) => stage({ game: templates[+v] })}
                options={templates.map((v, i) => [String(i), engines[v.type]])}
              />
              <label>
                Бонус удобрений
                <input type="number" value={s.reward} onChange={(e) => stage({ reward: +e.target.value })} />
              </label>
              <label>
                Штраф (реалистичный +5)
                <input
                  type="number"
                  value={s.penalty}
                  onChange={(e) => stage({ penalty: +e.target.value })}
                />
              </label>
            </div>
            <label>
              Текст задания
              <input value={g.prompt} onChange={(e) => stage({ game: { ...g, prompt: e.target.value } })} />
            </label>
            {g.type === 'quiz' &&
              g.options.map((o, j) => (
                <div className="answer-edit" key={j}>
                  <label>
                    <span>Вариант {j + 1}</span>
                    <input
                      value={o}
                      onChange={(e) =>
                        stage({
                          game: { ...g, options: g.options.map((v, k) => (k === j ? e.target.value : v)) },
                        })
                      }
                    />
                  </label>
                  <button
                    aria-label={
                      (g.answers[0] === String(j) ? 'Верный ответ' : 'Сделать верным') +
                      ', вариант ' +
                      (j + 1)
                    }
                    aria-pressed={g.answers[0] === String(j)}
                    onClick={() => stage({ game: { ...g, answers: [String(j)] } })}
                  >
                    {g.answers[0] === String(j) ? '✓ Верный ответ' : 'Сделать верным'}
                  </button>
                </div>
              ))}
            <label>
              Пояснение
              <textarea
                value={g.explanation}
                onChange={(e) => stage({ game: { ...g, explanation: e.target.value } })}
              />
            </label>
          </>
        )}
      </section>
    </div>
  )
}
