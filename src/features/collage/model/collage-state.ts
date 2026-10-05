import { getCollagePreset, slotCount } from './collage-presets'

/**
 * Which photo sits in which slot. Pure and id-based (files live in the hook),
 * so every transition is deterministic and unit-testable.
 *
 * Photos are never dropped by layout changes: a photo that is not in a slot
 * sits in the tray ("Not in layout") until it is placed again or deleted.
 */
export interface CollageState {
    presetId: string
    /** Every photo, in upload order. */
    imageIds: string[]
    /** One entry per slot of the active preset; `null` is an empty slot. */
    slots: (string | null)[]
}

export type CollageAction =
    | { type: 'SELECT_PRESET'; presetId: string }
    /** New photos: `targetSlot` (if empty) gets the first one, then empty slots in order, then the tray. */
    | { type: 'ADD_IMAGES'; ids: string[]; targetSlot?: number }
    /** Deletes a photo entirely; its slot becomes empty (others don't move). */
    | { type: 'REMOVE_IMAGE'; id: string }
    /** Takes the photo out of a slot and back to the tray. */
    | { type: 'UNPLACE_SLOT'; slotIndex: number }
    /** Puts a photo into `slotIndex` (or the first empty slot); a displaced photo swaps or goes to the tray. */
    | { type: 'PLACE_IMAGE'; id: string; slotIndex?: number }

export function createCollageState(presetId?: string): CollageState {
    const preset = getCollagePreset(presetId)
    return { presetId: preset.id, imageIds: [], slots: Array(slotCount(preset)).fill(null) }
}

/** Photos not placed in any slot, in upload order. */
export function trayImageIds(state: CollageState): string[] {
    const placed = new Set(state.slots)
    return state.imageIds.filter((id) => !placed.has(id))
}

/** Fills `slots` from `ids` in order, only into empty cells. Returns the ids that did not fit. */
function fillEmpty(slots: (string | null)[], ids: string[]): string[] {
    const queue = [...ids]
    for (let index = 0; index < slots.length && queue.length > 0; index++) {
        if (slots[index] === null) slots[index] = queue.shift() ?? null
    }
    return queue
}

const isSlotIndex = (state: CollageState, index: number | undefined): index is number =>
    index !== undefined && Number.isInteger(index) && index >= 0 && index < state.slots.length

export function collageReducer(state: CollageState, action: CollageAction): CollageState {
    switch (action.type) {
        case 'SELECT_PRESET': {
            const preset = getCollagePreset(action.presetId)
            if (preset.id === state.presetId) return state
            // Deterministic carry-over: photos in slot order first, then the tray in upload order.
            const order = [...state.slots.filter((id): id is string => id !== null), ...trayImageIds(state)]
            const slots: (string | null)[] = Array(slotCount(preset)).fill(null)
            fillEmpty(slots, order)
            return { ...state, presetId: preset.id, slots }
        }

        case 'ADD_IMAGES': {
            const ids = action.ids.filter((id) => !state.imageIds.includes(id))
            if (ids.length === 0) return state
            const slots = [...state.slots]
            let queue = ids
            if (isSlotIndex(state, action.targetSlot) && slots[action.targetSlot] === null) {
                slots[action.targetSlot] = queue[0]
                queue = queue.slice(1)
            }
            fillEmpty(slots, queue)
            return { ...state, imageIds: [...state.imageIds, ...ids], slots }
        }

        case 'REMOVE_IMAGE': {
            if (!state.imageIds.includes(action.id)) return state
            return {
                ...state,
                imageIds: state.imageIds.filter((id) => id !== action.id),
                slots: state.slots.map((id) => (id === action.id ? null : id)),
            }
        }

        case 'UNPLACE_SLOT': {
            if (!isSlotIndex(state, action.slotIndex) || state.slots[action.slotIndex] === null) return state
            const slots = [...state.slots]
            slots[action.slotIndex] = null
            return { ...state, slots }
        }

        case 'PLACE_IMAGE': {
            if (!state.imageIds.includes(action.id)) return state
            const from = state.slots.indexOf(action.id)
            const target = isSlotIndex(state, action.slotIndex) ? action.slotIndex : state.slots.indexOf(null)
            if (target === -1 || target === from) return state

            const slots = [...state.slots]
            const displaced = slots[target]
            slots[target] = action.id
            // Moving between slots swaps; a photo coming from the tray sends the occupant to the tray.
            if (from !== -1) slots[from] = displaced
            return { ...state, slots }
        }

        default: {
            const unhandled: never = action
            void unhandled
            return state
        }
    }
}
