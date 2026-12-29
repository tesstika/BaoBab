import { createRoot } from 'react-dom/client'
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { LocalRepository, guard, type App } from '../services/storage'
import { jump, trigger, threats, type RecordBook } from '../domain/platform'
import { Icon } from '../components/Icon'
import { Landing } from '../pages/Landing'
import { useReduced, depth, bounce, followActive } from '../components/motion'
import { animate, stagger } from 'animejs'
import { Auth } from '../pages/Entry'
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

function Platform() {
  const [db, set] = useState(() => repo.load()),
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
        if (!repo.temporary && (event.key === repo.key || event.key === null)) set(() => repo.load())
      },
      back = () => route(location.pathname)
    window.addEventListener('storage', sync)
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('popstate', back)
    }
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
  const save: App['save'] = (patch, to) => {
    const next = { ...db, ...patch }
    try {
      repo.save(next)
    } catch {
      alert('Не удалось сохранить изменения. Проверьте свободное место в браузере.')
      return false
    }
    set(next)
    if (to) go(to)
    return true
  }
  function update(b: RecordBook, to?: string) {
    return save({ books: db.books.map((old) => (old.id === b.id ? b : old)) }, to)
  }
  const app: App = { db, user: user!, go, save, update }
  function present(b: RecordBook) {
    update(b)
    drawer.current?.close()
    window.scrollTo(0, 0)
  }
  const role = (session: string, to: string) => save({ session }, to)
  const anna = db.books.find((b) => b.owner === 'anna' && b.speciesId === 'picea-abies')!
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
          <button className="jury" onClick={() => drawer.current?.showModal()}>
            <Icon name="jury" />
            Режим жюри
            <Icon name="down" />
          </button>
        </div>
      </header>
      {repo.temporary && (
        <p className="wrap" role="status">
          Хранилище недоступно. Изменения сохранятся только до перезагрузки страницы.
        </p>
      )}
      <main className={page ? 'wrap room ' + page : 'landing'} key={path + user?.id}>
        {!page ? (
          <Landing {...app} theme={theme} showJury={() => drawer.current?.showModal()} />
        ) : page === 'auth' ? (
          <Auth {...app} />
        ) : page === 'teacher' ? (
          <Suspense fallback={<p role="status">Открываем кабинет…</p>}>
            <Teacher {...app} />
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
      <dialog className="drawer" ref={drawer} aria-label="Режим жюри">
        <button className="zoom" aria-label="Закрыть" onClick={() => drawer.current?.close()}>
          <Icon name="close" />
        </button>
        <div className="eyebrow">BaoBab</div>
        <h2>Режим жюри</h2>
        <div className="stack">
          <button onClick={() => role('anna', '/my-plants')}>Студент: Анна Иванова</button>
          <button onClick={() => role('teacher', '/teacher')}>Преподаватель: Елена Соколова</button>
          <div className="eyebrow">Навигация</div>
          <button onClick={() => go('/')}>Лэндинг</button>
          <button onClick={() => role(user?.id ?? 'anna', '/catalog')}>Каталог и карта</button>
          <button onClick={() => role('anna', '/watch/' + anna.id)}>Наблюдение: Ель</button>
          <button onClick={() => role('teacher', '/teacher')}>Кабинет преподавателя</button>
          {book && (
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
          <button
            className="reset"
            onClick={() => {
              set(repo.reset())
              go('/')
            }}
          >
            Сбросить демо-сценарий
          </button>
        </div>
      </dialog>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Platform />
  </ErrorBoundary>,
)
