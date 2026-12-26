// The named actions. An action's file gives (character, action, view) => { character, label }, and may leave out what didn't
// change: a result equal to what was there adds nothing to the history. Other fields of the result reach whoever applied it (`putAway`). To add one: write its file, add it here.
import acknowledge from './acknowledge.js'
import addItem from './addItem.js'
import buyItem from './buyItem.js'
import choose from './choose.js'
import equip from './equip.js'
import invest from './invest.js'
import mark from './mark.js'
import moveItem from './moveItem.js'
import raise from './raise.js'
import remove from './remove.js'
import removeItem from './removeItem.js'
import sellItem from './sellItem.js'
import setDetails from './setDetails.js'
import setGrip from './setGrip.js'
import setLevel from './setLevel.js'
import setModifier from './setModifier.js'
import setMoney from './setMoney.js'
import setNickname from './setNickname.js'
import setQty from './setQty.js'
import setVariant from './setVariant.js'

export const ACTIONS = { choose, remove, acknowledge, setLevel, setDetails, setModifier, setVariant, addItem, buyItem, sellItem, setNickname, removeItem, equip, setGrip, raise, moveItem, invest, setQty, setMoney, mark }
