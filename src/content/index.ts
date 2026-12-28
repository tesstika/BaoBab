import raw from './species/spruce.json'
import type { Species } from '../domain/types'

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function validateSpecies(data: Species): Species {
  if (![data.name, data.latin, data.speciesId, data.contentVersion].every(nonempty)
    || !Array.isArray(data.stages) || !data.stages.length) throw Error('Неполная карточка вида')
  const ids = new Set<string>()
  for (const stage of data.stages) {
    const { stageId, short, title, focus, teacher, theory, hail } = stage
    if (ids.has(stageId) || ![stageId, short, title, focus, teacher, hail?.prompt, hail?.explanation].every(nonempty)
      || !Array.isArray(theory) || !theory.length || !theory.every(nonempty)
      || !Array.isArray(hail.choices) || hail.choices.length < 2 || !hail.choices.every(nonempty)
      || !Number.isInteger(hail.correct) || !hail.choices[hail.correct]) throw Error('Ошибка этапа ' + stageId)
    ids.add(stageId)
  }
  return data
}

export const spruce = validateSpecies(raw)
