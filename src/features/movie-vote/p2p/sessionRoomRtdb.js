/** RTDB room children removed when a new host claims an idle suffix (not on resume/reconnect). */
export const ROOM_CLAIM_RESET_PATHS = Object.freeze([
  'inbox',
  'welcome',
  'guestOnline',
  'state',
  'ended',
  'hostVisible',
  // Debug log flag belongs to one room; a new claim starts with logging off unless the host opts in.
  'debugLog',
  // Vote generation survives host store loss, so stale guest drafts stay rejectable.
  'resetEpoch',
])
