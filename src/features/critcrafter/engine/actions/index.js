// The named actions. An action's file gives (character, action, view) => { character, label }, and may leave out what didn't
// change: a result equal to what was there adds nothing to the history. Other fields of the result reach whoever applied it (`putAway`). To add one: write its file, add it here.
import acknowledge from './acknowledge.js'
import addItem from './addItem.js'
import choose from './choose.js'
import equip from './equip.js'
import hp from './hp.js'
import invest from './invest.js'
import mark from './mark.js'
import moveItem from './moveItem.js'
import raise from './raise.js'
import remove from './remove.js'
import removeItem from './removeItem.js'
import rest from './rest.js'
import setDetails from './setDetails.js'
import setGrip from './setGrip.js'
import setLevel from './setLevel.js'
import setModifier from './setModifier.js'
import setMoney from './setMoney.js'
import setQty from './setQty.js'
import setVariant from './setVariant.js'
import shieldHp from './shieldHp.js'

export const ACTIONS = { choose, remove, acknowledge, setLevel, setDetails, setModifier, setVariant, addItem, removeItem, equip, setGrip, raise, moveItem, invest, setQty, setMoney, hp, rest, shieldHp, mark }
