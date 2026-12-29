import { useState } from 'react'
import { createId } from '../domain/id'
import { groups, demos, passwordHash, type App } from '../services/storage'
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
            const id = createId()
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
        <h2>{register ? 'Регистрация в BaoBab' : 'Вход в BaoBab'}</h2>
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
