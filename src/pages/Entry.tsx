import { useState } from 'react'
import { groups, demos, passwordHash, type App } from '../services/storage'
import { asset } from '../assets/speciesAssets'
import { Icon } from '../components/Icon'
export function Landing({ db, go, user }: App) {
  const enter = () => go(user ? '/catalog' : '/auth')
  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">Интерактивный курс · Ботаника</div>
          <h1>
            Вырасти
            <br />
            <em>растение</em>
          </h1>
          <p>
            Вырастите растение шаг за шагом: изучайте его строение, этапы развития, географию распространения,
            условия роста, способы ухода и защиты, а также узнавайте о практическом и культурном значении
            растений в жизни человека.
          </p>
          <button className="primary" onClick={enter}>
            {user ? 'Открыть каталог растений' : 'Войти или зарегистрироваться'} <Icon name="arrow" />
          </button>
        </div>
        <figure>
          <span className="ruler" />
          <img src={asset('hero', 1)} alt="Ель обыкновенная в разрезе почвы" />
          <figcaption>58°N · Picea abies</figcaption>
          <span className="eyebrow">Табл. 01</span>
        </figure>
      </section>
      <div className="steps">
        {['Выберите вид на карте', 'Создайте условия для роста', 'Решайте задачи и защищайте растение'].map(
          (s, i) => (
            <div key={s}>
              <b>0{i + 1}</b>
              {s}
            </div>
          ),
        )}
      </div>
      <div className="preview">
        {db.plants.slice(0, 4).map((p) => (
          <button key={p.speciesId} onClick={() => go(user ? '/plant/' + p.speciesId : '/auth')}>
            <img alt="" src={asset(p.speciesId, p.stages.length)} />
            <span>
              {p.name}
              <small>{p.latin}</small>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
export function Auth({ db, save }: App) {
  const [register, toggle] = useState(false),
    [error, set] = useState('')
  function login(id: string) {
    save({ session: id }, id === 'teacher' ? '/teacher' : '/catalog')
  }
  return (
    <div className="auth folio">
      <div className="tabs">
        {['Вход', 'Регистрация студента'].map((t, i) => (
          <button
            aria-pressed={register === !!i}
            key={t}
            onClick={() => {
              toggle(!!i)
              set('')
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <form
        className="study stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget),
            field = (k: string) => String(form.get(k)).trim()
          const email = field('email').toLowerCase(),
            password = String(form.get('password'))
          const u = db.users.find((u) => u.email === email)
          if (register) {
            if (u) return set('Этот адрес уже зарегистрирован.')
            if (!field('name')) return set('Укажите имя.')
            const id = crypto.randomUUID()
            save(
              {
                users: [
                  ...db.users,
                  {
                    id,
                    name: field('name'),
                    email,
                    group: field('group'),
                    role: 'student',
                    hash: await passwordHash(id, password),
                  },
                ],
                session: id,
              },
              '/catalog',
            )
          } else if (u && (u.hash ? (await passwordHash(u.id, password)) === u.hash : password === 'baobab'))
            login(u.id)
          else set('Проверьте почту и пароль.')
        }}
      >
        <h2>{register ? 'Новый студент' : 'Вход в атлас'}</h2>
        {register && (
          <>
            <label>
              Имя и фамилия
              <input required name="name" />
            </label>
            <label>
              Группа
              <select name="group">
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          Электронная почта
          <input type="email" name="email" required />
        </label>
        <label>
          Пароль
          <input required minLength={6} name="password" type="password" />
        </label>
        {error && <strong role="alert">{error}</strong>}
        <button className="primary">{register ? 'Зарегистрироваться' : 'Войти'}</button>
        {!register && (
          <>
            <div className="eyebrow">Демо-аккаунты для показа</div>
            {demos.map((u) => (
              <button type="button" className="between" key={u.id} onClick={() => login(u.id)}>
                {u.name}
                <small>{u.group || 'Преподаватель'}</small>
              </button>
            ))}
          </>
        )}
      </form>
    </div>
  )
}
