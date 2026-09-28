/**
 * Pricing for the chat photo editor. Shared by the server (billing) and the
 * client (cost badge on the send button).
 */
export const EDIT_COST_CREDITS = 10

/**
 * Pricing and bounds for the AI collage tool (merges several source photos
 * into one). Shared by the server (billing/validation) and the client (cost
 * badge, upload limit).
 */
export const COLLAGE_COST_CREDITS = 15
export const MIN_COLLAGE_IMAGES = 2
export const MAX_COLLAGE_IMAGES = 6
