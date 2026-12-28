// Copied from the CritCrafter editor (github.com/enmaku/critcrafter) so that firestore.rules, deployed from this repo, stays
// tested against the writes a real client makes. Keep in step when the editor's storage changes.
// #754: a viewer link. critcrafterShares/{key} holds nothing but the native document, as text, and anyone who knows the key can
// read it; critcrafterShareOwners/{key} says privately whose it is. cloudStore.js writes both with the character.
import { doc, getDoc } from 'firebase/firestore'

export const SHARES = 'critcrafterShares'
export const SHARE_OWNERS = 'critcrafterShareOwners'
const KEY = /^[0-9a-f]{40}$/

const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')

/**
 * A new key, 160 bits of a SHA-256 over the owner's uid and 256 random bits. firestore.rules checks that, so nobody else can
 * ever publish under a key, even after its owner has removed it.
 */
export async function newShareKey(uid) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid + nonce))
  return { key: hex(digest).slice(0, 40), nonce }
}

/** The shared character's document, or null when the link leads nowhere. Throws when the cloud doesn't answer. */
export async function readShare(db, key) {
  if (!KEY.test(key)) return null
  const found = await getDoc(doc(db, SHARES, key))
  return found.exists() ? JSON.parse(found.data().json) : null
}
