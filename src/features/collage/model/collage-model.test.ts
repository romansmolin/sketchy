import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    AI_BLEND_PRESET_ID,
    COLLAGE_LAYOUT_PRESETS,
    COLLAGE_PRESETS,
    DEFAULT_COLLAGE_PRESET_ID,
    getCollagePreset,
    presetOrientation,
    resolveCollagePresets,
    slotCount,
    validateCollagePreset,
    type CollageLayoutPreset,
} from './collage-presets'
import { computeCollageLayout, coverCrop } from './collage-layout'
import { collageReducer, createCollageState, trayImageIds, type CollageState } from './collage-state'

const layoutPreset = (id: string) => {
    const preset = getCollagePreset(id)
    if (preset.kind !== 'layout') throw new Error(`${id} is not a layout preset`)
    return preset
}

/** State on `presetId` with photos a, b, c… added in order. */
function stateWith(presetId: string, ids: string[]): CollageState {
    return collageReducer(createCollageState(presetId), { type: 'ADD_IMAGES', ids })
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('collage presets', () => {
    it('ships only valid layout presets with unique ids', () => {
        expect(COLLAGE_LAYOUT_PRESETS.length).toBeGreaterThanOrEqual(8)
        for (const preset of COLLAGE_LAYOUT_PRESETS) expect(validateCollagePreset(preset)).toBeNull()
        const ids = COLLAGE_PRESETS.map((preset) => preset.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('covers the required layouts', () => {
        expect(slotCount(layoutPreset('split-vertical'))).toBe(2)
        expect(slotCount(layoutPreset('split-horizontal'))).toBe(2)
        expect(slotCount(layoutPreset('feature-left-2'))).toBe(3)
        expect(slotCount(layoutPreset('columns-3'))).toBe(3)
        expect(slotCount(layoutPreset('grid-2x2'))).toBe(4)
        expect(presetOrientation(layoutPreset('split-vertical'))).toBe('landscape')
        expect(presetOrientation(layoutPreset('split-horizontal'))).toBe('portrait')
        expect(presetOrientation(layoutPreset('grid-2x2'))).toBe('square')
    })

    it('rejects invalid preset configuration', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        const base = layoutPreset('grid-2x2')
        const outside: CollageLayoutPreset = { ...base, id: 'outside', slots: [{ x: 0.8, y: 0, w: 0.5, h: 1 }] }
        const empty: CollageLayoutPreset = { ...base, id: 'empty', slots: [] }
        const badRatio: CollageLayoutPreset = { ...base, id: 'ratio', aspectRatio: 0 }

        expect(validateCollagePreset(outside)).toMatch(/outside/)
        expect(validateCollagePreset(empty)).toBe('no slots')
        expect(validateCollagePreset(badRatio)).toBe('invalid aspect ratio')
        expect(resolveCollagePresets([base, outside, empty, badRatio, base]).map((preset) => preset.id)).toEqual([
            'grid-2x2',
        ])
    })

    it('falls back to the default preset for a missing or unknown id', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        expect(getCollagePreset('does-not-exist').id).toBe(DEFAULT_COLLAGE_PRESET_ID)
        expect(getCollagePreset(undefined).id).toBe(DEFAULT_COLLAGE_PRESET_ID)
        expect(getCollagePreset(AI_BLEND_PRESET_ID).kind).toBe('ai-blend')
    })
})

describe('computeCollageLayout', () => {
    it('generates one rect per slot with equal gaps', () => {
        const layout = computeCollageLayout(layoutPreset('grid-2x2'), 1000)
        expect(layout).toMatchObject({ width: 1000, height: 1000 })
        expect(layout.slots).toHaveLength(4)
        // gap = 2% of 1000 = 20px outside, 10px + 10px between cells.
        expect(layout.slots[0]).toEqual({ x: 20, y: 20, width: 470, height: 470 })
        expect(layout.slots[3]).toEqual({ x: 510, y: 510, width: 470, height: 470 })
        expect(layout.slots[1].x - (layout.slots[0].x + layout.slots[0].width)).toBe(20)
    })

    it('derives the sheet height from the aspect ratio', () => {
        const layout = computeCollageLayout(layoutPreset('split-horizontal'), 800)
        expect(layout.height).toBe(1000)
        expect(layout.slots.every((slot) => slot.width > 0 && slot.height > 0)).toBe(true)
    })

    it('computes a centred cover crop', () => {
        // 2:1 image into a square cell: crop the middle square.
        expect(coverCrop({ width: 2000, height: 1000 }, { width: 500, height: 500 })).toEqual({
            sx: 500,
            sy: 0,
            sw: 1000,
            sh: 1000,
        })
    })
})

describe('collageReducer', () => {
    it('starts on the default preset with empty slots', () => {
        const state = createCollageState()
        expect(state.presetId).toBe(DEFAULT_COLLAGE_PRESET_ID)
        expect(state.slots).toEqual([null, null, null, null])
    })

    it('selects a preset and marks it active', () => {
        const state = collageReducer(createCollageState(), { type: 'SELECT_PRESET', presetId: 'columns-3' })
        expect(state.presetId).toBe('columns-3')
        expect(state.slots).toHaveLength(3)
    })

    it('fills slots in order and keeps extra photos in the tray', () => {
        const state = stateWith('split-vertical', ['a', 'b', 'c'])
        expect(state.slots).toEqual(['a', 'b'])
        expect(trayImageIds(state)).toEqual(['c'])
    })

    it('keeps photos when switching to a preset with fewer slots', () => {
        const state = collageReducer(stateWith('grid-2x2', ['a', 'b', 'c', 'd']), {
            type: 'SELECT_PRESET',
            presetId: 'split-vertical',
        })
        expect(state.slots).toEqual(['a', 'b'])
        expect(trayImageIds(state)).toEqual(['c', 'd'])
        expect(state.imageIds).toEqual(['a', 'b', 'c', 'd'])
    })

    it('leaves extra slots empty when switching to a preset with more slots', () => {
        const state = collageReducer(stateWith('split-vertical', ['a', 'b']), {
            type: 'SELECT_PRESET',
            presetId: 'grid-2x2',
        })
        expect(state.slots).toEqual(['a', 'b', null, null])
    })

    it('is deterministic across repeated switching', () => {
        let state = stateWith('grid-2x2', ['a', 'b', 'c', 'd'])
        state = collageReducer(state, { type: 'PLACE_IMAGE', id: 'd', slotIndex: 0 }) // swap a <-> d
        expect(state.slots).toEqual(['d', 'b', 'c', 'a'])

        state = collageReducer(state, { type: 'SELECT_PRESET', presetId: 'split-vertical' })
        expect(state.slots).toEqual(['d', 'b'])
        state = collageReducer(state, { type: 'SELECT_PRESET', presetId: 'grid-2x2' })
        expect(state.slots).toEqual(['d', 'b', 'a', 'c'])
        const again = collageReducer(
            collageReducer(state, { type: 'SELECT_PRESET', presetId: 'split-vertical' }),
            { type: 'SELECT_PRESET', presetId: 'grid-2x2' }
        )
        expect(again.slots).toEqual(state.slots)
    })

    it('keeps partially filled collages partially filled', () => {
        let state = stateWith('grid-2x2', ['a', 'b', 'c', 'd'])
        state = collageReducer(state, { type: 'UNPLACE_SLOT', slotIndex: 1 })
        expect(state.slots).toEqual(['a', null, 'c', 'd'])
        expect(trayImageIds(state)).toEqual(['b'])

        state = collageReducer(state, { type: 'SELECT_PRESET', presetId: 'grid-3x2' })
        expect(state.slots).toEqual(['a', 'c', 'd', 'b', null, null])
    })

    it('removes a photo without moving the others', () => {
        const state = collageReducer(stateWith('grid-2x2', ['a', 'b', 'c']), { type: 'REMOVE_IMAGE', id: 'a' })
        expect(state.slots).toEqual([null, 'b', 'c', null])
        expect(state.imageIds).toEqual(['b', 'c'])
    })

    it('fills a chosen empty slot first, then other empty slots', () => {
        let state = stateWith('grid-2x2', ['a'])
        state = collageReducer(state, { type: 'ADD_IMAGES', ids: ['x', 'y'], targetSlot: 3 })
        expect(state.slots).toEqual(['a', 'y', null, 'x'])
    })

    it('places a tray photo into the first empty slot and replaces an occupied slot', () => {
        let state = stateWith('split-vertical', ['a', 'b', 'c'])
        // No empty slot and no target: nothing changes.
        expect(collageReducer(state, { type: 'PLACE_IMAGE', id: 'c' })).toBe(state)

        state = collageReducer(state, { type: 'PLACE_IMAGE', id: 'c', slotIndex: 0 })
        expect(state.slots).toEqual(['c', 'b'])
        expect(trayImageIds(state)).toEqual(['a'])

        state = collageReducer(state, { type: 'UNPLACE_SLOT', slotIndex: 1 })
        state = collageReducer(state, { type: 'PLACE_IMAGE', id: 'a' })
        expect(state.slots).toEqual(['c', 'a'])
    })

    it('keeps every photo in the tray for AI blend and restores the layout afterwards', () => {
        let state = stateWith('grid-2x2', ['a', 'b', 'c'])
        state = collageReducer(state, { type: 'SELECT_PRESET', presetId: AI_BLEND_PRESET_ID })
        expect(state.slots).toEqual([])
        expect(trayImageIds(state)).toEqual(['a', 'b', 'c'])

        state = collageReducer(state, { type: 'SELECT_PRESET', presetId: 'grid-2x2' })
        expect(state.slots).toEqual(['a', 'b', 'c', null])
    })

    it('ignores invalid actions', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        const state = stateWith('split-vertical', ['a'])
        expect(collageReducer(state, { type: 'UNPLACE_SLOT', slotIndex: 7 })).toBe(state)
        expect(collageReducer(state, { type: 'PLACE_IMAGE', id: 'missing' })).toBe(state)
        expect(collageReducer(state, { type: 'ADD_IMAGES', ids: ['a'] })).toBe(state)
        expect(collageReducer(state, { type: 'SELECT_PRESET', presetId: 'nope' }).presetId).toBe(
            DEFAULT_COLLAGE_PRESET_ID
        )
    })
})
