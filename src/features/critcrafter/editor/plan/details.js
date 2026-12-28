// The character details the forms show, in order.
import { state } from '../store/index.js'
import { current, characterName, UNNAMED } from '../library/library.js'

export const DETAIL_FIELDS = [['name', 'Name'], ['player', 'Player'], ['pronouns', 'Pronouns'], ['age', 'Age'], ['height', 'Height'], ['weight', 'Weight'], ['deity', 'Deity'], ['ethnicity', 'Ethnicity'], ['nationality', 'Nationality'], ['birthplace', 'Birthplace'], ['appearance', 'Appearance'], ['personality', 'Personality'], ['notes', 'Notes']]
export function charName() {
  const name = state.ch?.details.name
  return name && name !== UNNAMED ? name : current.value ? characterName(current.value) : UNNAMED // #1055
}
