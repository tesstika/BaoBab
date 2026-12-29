import { createRoot } from 'react-dom/client'
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ReceiveStudents } from '../services/storage/teacherUpdates'
import * as api from '../services/storage/apiRepository'
import { LocalRepository, guard, type Database, type App } from '../services/storage'
import { jump, trigger, threats, type RecordBook } from '../domain/platform'
import { Icon } from '../components/Icon'
import { Landing } from '../pages/Landing'
import { useReduced, depth, bounce, followActive } from '../components/motion'
import { animate, stagger } from 'animejs'
import { Catalog, Card, MyPlants } from '../pages/Catalog'
import { Watch } from '../pages/Watch'
import { Brand, ThemeSwitch, themeKey, useTheme } from '../components/Brand'
import './atlas.css'
import './platform.css'
import './diorama.css'
import './exhibition.css'
import './landing.css'
import './studio.css'
import './teacher.css'
import './choice.css'
import './conditions.css'
const Auth = lazy(() => import('../pages/Entry').then(({ Auth }) => ({ default: Auth })))
const Teacher = lazy(() => import('../pages/Teacher'))
const repo = new LocalRepository()

function resetAndReload() {
  for (const key of [repo.key, themeKey]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // Reload even if this browser blocks access to storage.
    }
  }
  location.replace('/')
}

class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="wrap room">
        <section className="auth folio study">
          <div className="eyebrow">BaoBab</div>
          <h1>Не удалось открыть страницу</h1>
          <p>
            Попробуйте обновить страницу. Если ошибка повторится, можно сбросить данные BaoBab. Локальные
            аккаунты и наблюдения будут удалены.
          </p>
          <button className="primary" onClick={resetAndReload}>
            Сбросить локальные данные и обновить
          </button>
        </section>
      </main>
    )
  }
}

const juryKey = 'baobab:jury'
function isJury() {
  try {
    return sessionStorage.getItem(juryKey) === '1'
  } catch {
    return false
  }
}
function Bootstrap() {
  const [initial, ready] = useState<Awaited<ReturnType<typeof api.connect>>>()
  const [error, failed] = useState(false)
  useEffect(() => {
    api
      .connect(isJury())
      .then((result) => {
        if (!result.siteDemo && isJury()) sessionStorage.removeItem(juryKey)
        ready(result)
      })
      .catch(() => failed(true))
  }, [])
  if (error)
    return (
      <main className="wrap room">
        <p>Ошибка загрузки данных сервера.</p>
        <button onClick={() => location.reload()}>Повторить</button>
        <button onClick={() => readyLocal()}>Открыть локальную версию</button>
      </main>
    )
  function readyLocal() {
    failed(false)
    ready({ db: null, siteDemo: false })
  }
  if (initial === undefined) return null
  return <Platform initial={initial.db} siteDemo={initial.siteDemo} />
}
function Platform({ initial, siteDemo }: { initial: Database | null; siteDemo: boolean }) {
  const [online, setOnline] = useState(!!initial)
  const busy = useRef(false)
  const [db, set] = useState(() => initial ?? repo.loadInTab()),
    [url, route] = useState(location.pathname)
  const off = useReduced()
  const theme = useTheme()
  const pending = useRef('')
  const drawer = useRef<HTMLDialogElement>(null)
  const user = db.users.find((u) => u.id === db.session)
  const path = guard(url, user)
  const [, page, id] = path.split('/')
  const plant = db.plants.find((p) => p.speciesId === id)
  const book = page === 'watch' ? db.books.find((b) => b.id === id && b.owner === user?.id) : undefined
  useEffect(() => {
    const sync = (event: StorageEvent) => {
        if (!online && !repo.temporary && (event.key === repo.key || event.key === null))
          set((current) => repo.loadForSession(current.session))
      },
      back = () => route(location.pathname)
    window.addEventListener('storage', sync)
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('popstate', back)
    }
  }, [online])
  const receiveStudents = useCallback<ReceiveStudents>((data, plants) => {
    if (busy.current) return false
    set((current) => api.withStudents(plants ? { ...current, plants } : current, data))
    return true
  }, [])
  useEffect(() => {
    if (path !== url) {
      history.replaceState(null, '', path)
      route(path)
    }
    window.scrollTo(0, 0)
  }, [path])
  useEffect(() => {
    const clean = Array.from(document.querySelectorAll<HTMLElement>('.links,.tabs:not(.editorial)')).map(
      followActive,
    )
    return () => clean.forEach((fn) => fn())
  }, [path, user?.id])
  useEffect(() => {
    if (off) return
    const main = document.querySelector('main')!
    const entries = main.querySelectorAll(
      '.heading,.intro,.auth,.entry,.cartography,.profile,.setup .folio,.collection article,.editor>section,.editor>.folio,.side>article',
    )
    const reveal = entries.length
      ? animate(entries, {
          translateY: [14, 0],
          opacity: [0.15, 1],
          duration: 450,
          delay: stagger(48),
          ease: 'outCubic',
          onComplete: () => {
            entries.forEach((el) => (el as HTMLElement).style.removeProperty('transform'))
          },
        })
      : null
    const clear = Array.from(main.querySelectorAll<HTMLElement>('.entry,.collection article')).map((el) =>
      depth(el),
    )
    function press(e: Event) {
      if (!(e.target instanceof Element)) return
      const node = e.target.closest(
        '.switch button,.game fieldset > label,.step,.game input[type=radio],.primary,.tabs button',
      )
      if (node) animate(node, { scale: [0.965, 1], ease: bounce })
    }
    main.addEventListener('click', press)
    return () => {
      reveal?.revert()
      clear.forEach((fn) => fn())
      main.removeEventListener('click', press)
    }
  }, [path, off, user?.id])
  function go(to: string) {
    if (!user && (to.startsWith('/plant/') || to === '/my-plants')) pending.current = to
    else if (to === '/catalog' && pending.current) {
      to = pending.current
      pending.current = ''
    } else pending.current = ''
    drawer.current?.close()
    history.pushState(null, '', to)
    route(to)
  }
  function enterJury() {
    try {
      sessionStorage.setItem(juryKey, '1')
    } catch {
      /* In-memory demo */
    }
    setOnline(false)
  }
  const authenticate: App['authenticate'] = async (register, fields) => {
    if (busy.current) return
    busy.current = true
    try {
      const next = await api.authenticate(register, fields)
      set(next)
      go(next.users[0].role === 'teacher' ? '/teacher' : '/catalog')
    } finally {
      busy.current = false
    }
  }
  const save: App['save'] = async (patch, to, action) => {
    if (busy.current) return false
    try {
      busy.current = true
      let next = { ...db, ...patch }
      if (online && patch.session) {
        next = { ...repo.load(), session: patch.session }
        repo.save(next)
        enterJury()
      } else if (online) {
        if (action?.action !== 'draft') next = await api.persist(db, patch, action)
      } else {
        next = repo.commit(db, patch)
        if ('session' in patch && !patch.session && isJury()) {
          sessionStorage.removeItem(juryKey)
          location.replace('/')
          return true
        }
      }
      set(next)
      if (to) go(to)
      return true
    } catch (e) {
      alert(
        online && e instanceof Error
          ? e.message
          : 'Не удалось сохранить изменения. Проверьте свободное место в браузере.',
      )
      return false
    } finally {
      busy.current = false
    }
  }
  const update: App['update'] = (b, action) =>
    save({ books: db.books.map((old) => (old.id === b.id ? b : old)) }, undefined, action)
  const app: App = { siteDemo, db, user: user!, go, save, update, online, authenticate }
  function present(b: RecordBook) {
    update(b)
    drawer.current?.close()
    window.scrollTo(0, 0)
  }
  const role = (session: string, to: string) => save({ session }, to)
  return (
    <>
      <header>
        <div className="wrap mast">
          <Brand home={() => go('/')} />
          <div className="links">
            {user ? (
              <>
                <button
                  aria-current={page === 'catalog' || page === 'plant' ? 'page' : undefined}
                  onClick={() => go('/catalog')}
                >
                  Каталог
                </button>
                <button
                  aria-current={page === 'my-plants' || page === 'watch' ? 'page' : undefined}
                  onClick={() => go('/my-plants')}
                >
                  Мои растения
                </button>
                {user.role === 'teacher' && (
                  <button
                    aria-current={page === 'teacher' ? 'page' : undefined}
                    onClick={() => go('/teacher')}
                  >
                    Кабинет
                  </button>
                )}
                <button title={user.name} onClick={() => save({ session: undefined }, '/')}>
                  Выйти
                </button>
              </>
            ) : (
              page !== 'auth' && <button onClick={() => go('/auth')}>Войти</button>
            )}
          </div>
          <ThemeSwitch {...theme} />
          {siteDemo && (
            <button className="jury" onClick={() => drawer.current?.showModal()}>
              <Icon name="jury" />
              Режим жюри
              <Icon name="down" />
            </button>
          )}
        </div>
      </header>
      {!online && repo.temporary && (
        <p className="wrap" role="status">
          Хранилище недоступно. Изменения сохранятся только до перезагрузки страницы.
        </p>
      )}
      <main className={page ? 'wrap room ' + page : 'landing'} key={path + user?.id + online}>
        {!page ? (
          <Landing {...app} theme={theme} showJury={() => drawer.current?.showModal()} />
        ) : page === 'auth' ? (
          <Suspense fallback={<p role="status">Открываем форму…</p>}>
            <Auth {...app} />
          </Suspense>
        ) : page === 'teacher' ? (
          <Suspense fallback={<p role="status">Открываем кабинет…</p>}>
            <Teacher {...app} receiveStudents={receiveStudents} />
          </Suspense>
        ) : page === 'plant' && plant ? (
          <Card {...app} plant={plant} />
        ) : page === 'my-plants' ? (
          <MyPlants {...app} />
        ) : book ? (
          <Watch {...app} book={book} />
        ) : (
          <Catalog {...app} />
        )}
      </main>
      {siteDemo && (
        <dialog className="drawer" ref={drawer} aria-label="Режим жюри">
          <button className="zoom" aria-label="Закрыть" onClick={() => drawer.current?.close()}>
            <Icon name="close" />
          </button>
          <div className="eyebrow">BaoBab</div>
          <h2>Режим жюри</h2>
          {(online || isJury()) && (
            <p>
              Демонстрационные данные хранятся в браузере. При выходе из режима жюри восстановится серверная
              сессия.
            </p>
          )}
          <div className="stack">
            <button onClick={() => role('anna', '/my-plants')}>Студент: Анна Иванова</button>
            <button onClick={() => role('teacher', '/teacher')}>Преподаватель: Елена Соколова</button>
            <div className="eyebrow">Навигация</div>
            <button onClick={() => go('/')}>Лэндинг</button>
            <button onClick={() => role(online ? 'anna' : (user?.id ?? 'anna'), '/catalog')}>
              Каталог и карта
            </button>
            <button onClick={() => role('anna', '/watch/anna-spruce')}>Наблюдение: Ель</button>
            <button onClick={() => role('teacher', '/teacher')}>Кабинет преподавателя</button>
            {book && !online && (
              <>
                <div className="eyebrow">Перейти на этап</div>
                <div className="row">
                  {book.stages.map((s, i) => (
                    <button key={s.stageId} onClick={() => present(jump(book, s.stageId))}>
                      {i + 1}
                    </button>
                  ))}
                </div>
                <div className="row">
                  {Object.entries(threats).map(([k, label]) => (
                    <button
                      key={k}
                      disabled={book.done.includes(book.stageId)}
                      onClick={() => present(trigger(book, k as keyof typeof threats))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button onClick={() => present({ ...jump(book, book.stageId), notice: 'Угроза устранена.' })}>
                  Устранить угрозу
                </button>
                <button onClick={() => present({ ...book, fertilizer: book.fertilizer + 1 })}>
                  Добавить удобрение
                </button>
              </>
            )}
            {!online && isJury() && (
              <button onClick={() => save({ session: undefined }, '/')}>Выйти из режима жюри</button>
            )}
            <button
              className="reset"
              onClick={() => {
                if (busy.current) return
                if (online) enterJury()
                set(repo.reset())
                go('/')
              }}
            >
              Сбросить демо-сценарий
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Bootstrap />
  </ErrorBoundary>,
)
