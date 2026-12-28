const { onCall, onRequest } = require('firebase-functions/v2/https')
const { defineSecret } = require('firebase-functions/params')
const { bggSearchHandler } = require('./bgg/bggSearch')
const { bggThingHandler } = require('./bgg/bggThing')
const { bggThumbHandler } = require('./bgg/bggThumb')

const gameManagerApiKey = defineSecret('GAME_MANAGER_API_KEY')

const region = 'us-central1'

exports.bggSearch = onRequest(
  {
    cors: true,
    region,
    memory: '512MiB',
    secrets: [gameManagerApiKey],
  },
  bggSearchHandler,
)

exports.bggThing = onRequest(
  {
    cors: true,
    secrets: [gameManagerApiKey],
    region,
  },
  bggThingHandler,
)

exports.bggThumb = onRequest(
  {
    cors: true,
    secrets: [gameManagerApiKey],
    region,
  },
  bggThumbHandler,
)

// The site's "Delete my account": callable, so the caller's sign-in is verified for us (functions/account).
exports.deleteAccount = onCall({ region, timeoutSeconds: 540, maxInstances: 5 }, (request) =>
  require('./account').deleteAccountHandler(request),
)
