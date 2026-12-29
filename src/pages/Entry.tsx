import { Choice } from '../components/Choice'
import { useState } from 'react'
import { createId } from '../domain/id'
import { groups, demos, passwordHash, type App } from '../services/storage'
export function Auth({ db, save, online, siteDemo, authenticate }: App) {
  const [pending, wait] = useState(false)
  const [role, choose] = useState('student')
  async function submit(data: object) {
    wait(true)
    try {
      await authenticate(register, data)
    } catch (e) {
      set(e instanceof Error ? e.message : 'Не удалось войти.')
    } finally {
      wait(false)
    }
  }
  const [register, toggle] = useState(false),
    [error, set] = useState('')
  function login(id: string) {
    save({ session: id }, id === 'teacher' ? '/teacher' : '/catalog')
  }
  return (
    <div className="auth folio">
      <div className="tabs">
        {['Вход', online ? 'Регистрация' : 'Регистрация студента'].map((t, i) => (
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
            field = (k: string) => String(form.get(k) ?? '').trim()
          const email = field('email').toLowerCase(),
            password = String(form.get('password'))
          if (online)
            return submit({
              email,
              password,
              ...(register
                ? {
                    name: field('name'),
                    role,
                    group: role === 'student' ? field('group') : '',
                    inviteCode: field('inviteCode'),
                    consentAccepted: form.has('consent'),
                  }
                : {}),
            })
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
            {online && (
              <Choice
                label="Роль"
                options={[
                  ['student', 'Студент'],
                  ['teacher', 'Преподаватель'],
                ]}
                value={role}
                onChange={choose}
              />
            )}
            {role === 'teacher' ? (
              <label>
                Код преподавателя (если требуется)
                <input name="inviteCode" type="password" />
              </label>
            ) : (
              <Choice label="Группа" name="group" options={groups.map((g) => [g, g])} />
            )}
          </>
        )}
        <label>
          {online ? 'Электронная почта или логин' : 'Электронная почта'}
          <input type={online ? 'text' : 'email'} name="email" required />
        </label>
        <label>
          Пароль
          <input required minLength={6} name="password" type="password" />
        </label>
        {register && (
          <label className="consent">
            <input type="checkbox" name="consent" required />
            Согласен на обработку персональных данных в учебных целях (152-ФЗ)
          </label>
        )}
        {error && <strong role="alert">{error}</strong>}
        <button className="primary" disabled={pending}>
          {register ? 'Зарегистрироваться' : 'Войти'}
        </button>
        {!register && !online && siteDemo && (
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
