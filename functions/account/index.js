'use strict'

const { HttpsError } = require('firebase-functions/v2/https')
const logger = require('firebase-functions/logger')
const admin = require('firebase-admin')
const { callerToDelete, deleteAccount, Refusal } = require('./deleteAccount')

/** The callable's handler. Takes no data: the account is the one that calls. */
async function deleteAccountHandler(request) {
  let uid
  try {
    uid = callerToDelete(request.auth)
  } catch (error) {
    if (error instanceof Refusal) throw new HttpsError(error.code, error.message)
    throw error
  }
  // Ask for the default app by name: checking the caller's sign-in creates a named app of its own first (not in the
  // emulator), so "is there any app?" says yes while the default one is still missing.
  if (!admin.apps.some((app) => app?.name === '[DEFAULT]')) admin.initializeApp()
  try {
    await deleteAccount({ db: admin.firestore(), auth: admin.auth(), uid })
  } catch (error) {
    // `message` would be overwritten by the logger's own text.
    logger.error('deleteAccount failed', { uid, code: error.code, reason: error.message })
    throw new HttpsError('internal', 'The account was not fully deleted.')
  }
  logger.info('account deleted', { uid })
  return {}
}

module.exports = { deleteAccountHandler }
