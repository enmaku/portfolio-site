/** A copy of an object without some of its keys. */
export const omit = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([k]) => !keys.includes(k)))
/** A copy of an object with only some of its keys, those that have a value. */
export const pick = (object, ...keys) => Object.fromEntries(keys.filter((k) => object[k] !== undefined).map((k) => [k, object[k]]))
