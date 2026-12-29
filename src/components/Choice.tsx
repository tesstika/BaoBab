import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'

type Option = [string, string]
export const numbered = (items: string[]): Option[] => items.map((text, i) => [String(i), text])

// A single cursor represents either a closed list (-1) or its active option.
// Never open on focus, pointerdown, timer updates or a repeated key.
export function cursorFor(key: string, cursor: number, selected: number, count: number) {
  if (!count || key === 'Escape' || key === 'Tab') return -1
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (cursor < 0) return Math.max(0, Math.min(selected, count - 1))
  if (key === 'ArrowDown') return Math.min(count - 1, cursor + 1)
  if (key === 'ArrowUp') return Math.max(0, cursor - 1)
  return cursor
}

type Props = {
  label: string
  options: Option[]
  value?: string | number
  name?: string
  onChange?: (value: string) => void
}

export function Choice({ label, options, value, name, onChange }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [local, setLocal] = useState(options[0]?.[0])
  const [cursor, setCursor] = useState(-1)
  const selected = options.findIndex(([v]) => v === String(value ?? local))
  const open = !!options[cursor]
  function close() {
    setCursor(-1)
  }
  function commit(i: number) {
    close()
    if (i === selected || !options[i]) return
    const next = options[i][0]
    setLocal(next)
    onChange?.(next)
  }
  useLayoutEffect(() => {
    if (!open) return
    const button = trigger.current!,
      popup = list.current!
    function position(event?: Event) {
      if (event?.target === popup) return
      const rect = button.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > innerHeight) return close()
      const above = rect.top - 10,
        below = innerHeight - rect.bottom - 10
      const up = below < Math.min(popup.scrollHeight, 260) && above > below
      popup.style.cssText = [
        'width:' + rect.width + 'px',
        'left:' + rect.left + 'px',
        'max-height:' + Math.min(300, up ? above : below) + 'px',
        up ? 'bottom:' + (innerHeight - rect.top + 4) + 'px' : 'top:' + (rect.bottom + 4) + 'px',
      ].join(';')
    }
    position()
    function outside(e: Event) {
      if (!popup.contains(e.target as Node) && !button.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
    }
  }, [open])
  useLayoutEffect(() => {
    const popup = list.current
    const row = popup?.children[cursor] as HTMLElement | undefined
    if (popup && row) {
      if (row.offsetTop < popup.scrollTop) popup.scrollTop = row.offsetTop
      if (row.offsetTop + row.offsetHeight > popup.scrollTop + popup.clientHeight)
        popup.scrollTop = row.offsetTop + row.offsetHeight - popup.clientHeight
    }
  }, [cursor])
  return (
    <div className="choice">
      <label id={id} htmlFor={id + '-field'}>
        {label}
      </label>
      {name && <input type="hidden" name={name} value={options[selected]?.[0] ?? ''} />}
      <button
        type="button"
        ref={trigger}
        id={id + '-field'}
        role="combobox"
        aria-labelledby={id}
        aria-expanded={open}
        aria-controls={open ? id + '-list' : undefined}
        aria-activedescendant={open ? id + '-' + cursor : undefined}
        disabled={!options.length}
        value={options[selected]?.[0] ?? ''}
        onBlur={close}
        onClick={() => (open ? close() : setCursor(Math.max(0, selected)))}
        onKeyDown={(e) => {
          if (e.key === 'Tab') return close()
          if (e.key === 'Escape' && !open) return
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape'].includes(e.key)) return
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Enter' || e.key === ' ') {
            if (e.repeat) return
            if (open) return commit(cursor)
          }
          setCursor(cursorFor(e.key, cursor, selected, options.length))
        }}
      >
        <span>{options[selected]?.[1] ?? '—'}</span>
        <Icon name="down" />
      </button>
      {open &&
        createPortal(
          <div
            ref={list}
            id={id + '-list'}
            role="listbox"
            aria-labelledby={id}
            className="choices"
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map(([v, text], i) => (
              <div
                key={v}
                id={id + '-' + i}
                role="option"
                aria-selected={i === selected}
                data-active={cursor === i}
                data-value={v}
                onClick={() => commit(i)}
              >
                {text}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}
