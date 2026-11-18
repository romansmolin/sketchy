/**
 * Pricing for the canvas editor's premium actions. Shared by the server
 * (billing) and the client (cost badges). Standard export and all editing
 * are free.
 */
export const CANVAS_HD_EXPORT_COST_CREDITS = 5

/** HD export pixel ratio relative to artboard pixels (standard export is 1). */
export const CANVAS_HD_EXPORT_PIXEL_RATIO = 2

export const CANVAS_REMOVE_BACKGROUND_COST_CREDITS = 20

/** AI Redesign: one paid run returns up to this many alternative layouts. */
export const CANVAS_AI_REDESIGN_COST_CREDITS = 30
export const CANVAS_AI_REDESIGN_VARIANT_COUNT = 3
/** A run with fewer valid variants than this fails and is not charged. */
export const CANVAS_AI_REDESIGN_MIN_VARIANTS = 2

/** Creative series: one source image → one canvas per selected format. Charged per format. */
export const CANVAS_SERIES_COST_PER_FORMAT_CREDITS = 6

/** Upper bound of canvases (creatives) in one project. */
export const CANVAS_MAX_CANVASES_PER_PROJECT = 30
