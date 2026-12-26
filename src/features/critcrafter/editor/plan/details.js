// The character details the forms show, in order.
import { state } from '../store/index.js'

export const DETAIL_FIELDS = [['name', 'Name'], ['player', 'Player'], ['pronouns', 'Pronouns'], ['age', 'Age'], ['height', 'Height'], ['weight', 'Weight'], ['deity', 'Deity'], ['ethnicity', 'Ethnicity'], ['nationality', 'Nationality'], ['birthplace', 'Birthplace'], ['appearance', 'Appearance'], ['personality', 'Personality'], ['notes', 'Notes']]
export const charName = () => state.ch?.details.name || 'Unnamed character'
