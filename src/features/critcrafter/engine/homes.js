// Slot ids by where they come from: "granted:skill-4:additional-lore" and "languages:skill-4:settlement-scholastics" both belong
// to what is chosen in slot "skill-4".
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Whether a slot (or the home of a choice) is inside what slot `home` holds, however deep. */
export const isInside = (id, home) => id !== home && new RegExp(`^(languages:)?(granted:)*${escaped(home)}(:|$)`).test(id)
