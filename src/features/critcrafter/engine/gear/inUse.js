// Whether an item's rules are in effect: held or worn as its usage asks, and invested when it has to be (Player Core, "Investing
// Magic Items").
import { hasTrait } from './items.js'

export const isEquipmentInUse = (g) => !!g.entry?.system.rules?.length && g.carried && (g.held > 0 || g.worn) && (!hasTrait(g.entry, 'invested') || g.invested)
