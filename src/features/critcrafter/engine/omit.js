/** A copy of an object without some of its keys. */
export const omit = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([k]) => !keys.includes(k)))
