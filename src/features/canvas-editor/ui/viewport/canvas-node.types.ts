import type Konva from 'konva'
import type { CanvasElementPatch } from '@/entities/canvas'
import type { LoadedImageStatus } from '../../model/use-loaded-image'

/** Callbacks every element node receives from the stage. */
export type CanvasNodeHandlers = {
    onSelect: (id: string) => void
    onDragEnd: (id: string, node: Konva.Node) => void
    onTransformEnd: (id: string, node: Konva.Node) => void
    onChangeElement: (id: string, patch: CanvasElementPatch) => void
    /** Text nodes write their measured height back through this (never an undo step). */
    onSyncTextHeight: (id: string, height: number) => void
    /** Image nodes report their load state (for export readiness); `null` on unmount. */
    onImageStatus: (id: string, status: LoadedImageStatus | null) => void
}
