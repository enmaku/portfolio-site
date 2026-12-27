// #1005: what the two delete dialogs count, and the verbs and pronouns around a count, which have to agree with it:
// "1 saved in this browser stays", "1 CritCrafter cloud character and its viewer link". They used to say "stay" and
// "their viewer links" whatever the count. Here so they read without a browser.

/** "1 cloud character", "2 cloud characters": the noun agrees with its count. */
export const count = (n, one) => `${n} ${agrees(n, one, `${one}s`)}`

/** The wording the count takes: the singular for one, the plural for any other. */
const agrees = (n, one, many) => (n === 1 ? one : many)

/**
 * The line under "Delete N cloud characters?": what goes, and what stays.
 * @param {number} cloud how many cloud characters go
 * @param {number} browser how many characters saved in this browser stay
 */
export function deleteCharsNote(cloud, browser) {
  const gone = agrees(cloud, 'It is deleted for good, on every device, and its viewer link stops working.', 'They are deleted for good, on every device, and their viewer links stop working.')
  return `${gone} ${browser} saved in this browser ${agrees(browser, 'stays', 'stay')}, and so does your account.`
}

/**
 * The first thing "Delete your account?" lists: the cloud characters, with their viewer links.
 * @param {number} n how many cloud characters go
 */
export const deleteAccountChars = (n) => `${count(n, 'CritCrafter cloud character')} and ${agrees(n, 'its viewer link', 'their viewer links')}`
