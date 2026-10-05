'use client'

import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useRef, useState } from 'react'
import { Group, Layer, Rect, Shape, Stage, Transformer } from 'react-konva'
import type { CanvasElement } from '@/entities/canvas'
import { cn } from '@/shared/lib/css/utils'
import { CanvasExportError } from '../../model/canvas-export-error'
import { computeFit, type ViewFit } from '../../model/compute-fit'
import type { CanvasRendererApi, CanvasViewportProps } from '../../model/contracts'
import { exportArtboardPng } from '../../model/export-artboard-png'
import { computeArtboardExportRect, isExportTooLarge } from '../../model/export-rect'
import { limitTransformBox, MIN_ELEMENT_SIZE, normalizeTransform } from '../../model/normalize-transform'
import { RenderReadiness } from '../../model/render-readiness'
import { getTransformerConfig } from '../../model/transformer-config'
import { useCanvasKeyboard } from '../../model/use-canvas-keyboard'
import { useContainerSize } from '../../model/use-container-size'
import { useFontsReady } from '../../model/use-fonts-ready'
import type { LoadedImageStatus } from '../../model/use-loaded-image'
import { CanvasElementNode } from './canvas-element-node'

const VIEW_PADDING = 32
const ARTBOARD_NAME = 'artboard'
/** How long export waits for images to finish loading. */
const EXPORT_IMAGE_TIMEOUT_MS = 20_000

// Konva paints on a canvas, so theme CSS variables can't be used here.
const FRAME_FILL = '#ffffff'
const FRAME_SHADOW = 'rgba(0, 0, 0, 0.18)'
const CHECKER_LIGHT = '#ffffff'
const CHECKER_DARK = '#e5e7eb'
/** Checker square size in screen pixels. */
const CHECKER_SIZE = 8

let checkerTile: HTMLCanvasElement | null = null

function getCheckerTile(): HTMLCanvasElement {
    if (checkerTile) return checkerTile
    const tile = window.document.createElement('canvas')
    tile.width = CHECKER_SIZE * 2
    tile.height = CHECKER_SIZE * 2
    const context = tile.getContext('2d')
    if (context) {
        context.fillStyle = CHECKER_LIGHT
        context.fillRect(0, 0, tile.width, tile.height)
        context.fillStyle = CHECKER_DARK
        context.fillRect(0, 0, CHECKER_SIZE, CHECKER_SIZE)
        context.fillRect(CHECKER_SIZE, CHECKER_SIZE, CHECKER_SIZE, CHECKER_SIZE)
    }
    checkerTile = tile
    return tile
}

function drawCheckerboard(context: Konva.Context, shape: Konva.Shape) {
    const pattern = context.createPattern(getCheckerTile(), 'repeat')
    if (!pattern) return
    context.setAttr('fillStyle', pattern)
    context.fillRect(0, 0, shape.width(), shape.height())
}

type LatestRenderState = { document: CanvasViewportProps['document']; fit: ViewFit | null }

export function CanvasStage({
    document,
    selectedId,
    onSelect,
    onChangeElement,
    onDeleteElement,
    onSyncTextHeight,
    repositioningId = null,
    readOnly = false,
    viewPadding = VIEW_PADDING,
    resolveImageSrc,
    onRendererReady,
    className,
}: CanvasViewportProps) {
    const { ref: containerRef, size } = useContainerSize<HTMLDivElement>()
    const stageRef = useRef<Konva.Stage>(null)
    const backdropLayerRef = useRef<Konva.Layer>(null)
    const contentLayerRef = useRef<Konva.Layer>(null)
    const chromeLayerRef = useRef<Konva.Layer>(null)
    const transformerRef = useRef<Konva.Transformer>(null)
    const latestRef = useRef<LatestRenderState>({ document, fit: null })
    const [readiness] = useState(() => new RenderReadiness())
    const fontsReady = useFontsReady()

    const fit = size
        ? computeFit({
              containerWidth: size.width,
              containerHeight: size.height,
              artboardWidth: document.width,
              artboardHeight: document.height,
              padding: viewPadding,
          })
        : null

    // A selection whose element is gone (removed / document replaced) is treated as none.
    const selectedElement: CanvasElement | null = selectedId && !readOnly
        ? (document.elements.find((element) => element.id === selectedId) ?? null)
        : null
    const activeSelectedId = selectedElement?.id ?? null
    const locked = !!selectedElement?.locked
    const transformerConfig = getTransformerConfig(selectedElement?.type ?? 'image', locked)

    useEffect(() => {
        latestRef.current = { document, fit }
    })

    // Attach the single Transformer imperatively. Re-runs on selection change,
    // every document update (new element identity) and view changes, so it
    // re-attaches after the Stage (re)mounts and tracks auto-sized text.
    useEffect(() => {
        const transformer = transformerRef.current
        const stage = stageRef.current
        if (!transformer || !stage) return

        const node = activeSelectedId
            ? stage.findOne((candidate: Konva.Node) => candidate.id() === activeSelectedId)
            : undefined
        transformer.nodes(node ? [node] : [])
        transformer.forceUpdate()
        stage.batchDraw()
    }, [activeSelectedId, selectedElement, locked, document, fit?.scale, fit?.offsetX, fit?.offsetY])

    useEffect(() => {
        if (fontsReady) readiness.setFontsApplied()
    }, [fontsReady, readiness])

    useCanvasKeyboard({ selectedElement, onSelect, onChangeElement, onDeleteElement })

    const [renderer] = useState<CanvasRendererApi>(() => ({
        async exportPng({ pixelRatio }) {
            const initial = latestRef.current
            if (!initial.fit) throw new CanvasExportError('failed')
            const preflight = computeArtboardExportRect({
                fit: initial.fit,
                artboardWidth: initial.document.width,
                artboardHeight: initial.document.height,
                pixelRatio,
            })
            if (!preflight) throw new CanvasExportError('failed')
            if (isExportTooLarge(preflight)) throw new CanvasExportError('too-large')

            try {
                await window.document.fonts?.ready
            } catch {
                // Font loading failures fall back to the system stack; still exportable.
            }

            const imageIds = initial.document.elements.filter((element) => element.type === 'image').map((element) => element.id)
            try {
                await readiness.whenReady(imageIds, EXPORT_IMAGE_TIMEOUT_MS)
            } catch (error) {
                throw new CanvasExportError('failed', { cause: error })
            }

            const { document: current, fit: currentFit } = latestRef.current
            const contentLayer = contentLayerRef.current
            if (!contentLayer || !currentFit) throw new CanvasExportError('failed')

            return exportArtboardPng({
                contentLayer,
                chromeLayers: [backdropLayerRef.current, chromeLayerRef.current],
                fit: currentFit,
                artboardWidth: current.width,
                artboardHeight: current.height,
                pixelRatio,
            })
        },
    }))

    useEffect(() => {
        if (!onRendererReady) return
        onRendererReady(renderer)
        return () => onRendererReady(null)
    }, [onRendererReady, renderer])

    const handleSyncTextHeight = (id: string, height: number) => {
        if (onSyncTextHeight) onSyncTextHeight(id, height)
        else onChangeElement(id, { height })
    }

    const handleStagePointerDown = (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
        if (readOnly) return
        const target = event.target
        if (target === target.getStage() || target.name() === ARTBOARD_NAME) onSelect(null)
    }

    const handleImageStatus = (id: string, status: LoadedImageStatus | null) => {
        if (status) readiness.setImageStatus(id, status)
        else readiness.removeImage(id)
    }

    const handleDragEnd = (id: string, node: Konva.Node) => {
        onChangeElement(id, { x: node.x(), y: node.y() })
    }

    const handleTransformEnd = (id: string, node: Konva.Node) => {
        const element = document.elements.find((candidate) => candidate.id === id)
        if (!element) return

        if (element.type === 'text') {
            // Width only; height follows from the reflowed text (auto-height write-back).
            const width = Math.max(MIN_ELEMENT_SIZE, node.width() * Math.abs(node.scaleX()))
            node.setAttrs({ scaleX: 1, scaleY: 1, width })
            onChangeElement(id, { x: node.x(), y: node.y(), width, rotation: node.rotation() })
            return
        }

        const patch = normalizeTransform({
            x: node.x(),
            y: node.y(),
            width: node.width(),
            height: node.height(),
            rotation: node.rotation(),
            scaleX: node.scaleX(),
            scaleY: node.scaleY(),
        })
        node.setAttrs({ scaleX: 1, scaleY: 1, width: patch.width, height: patch.height })
        onChangeElement(id, patch)
    }

    const background = document.background

    return (
        <div
            ref={containerRef}
            data-testid="canvas-stage"
            data-selected-element-id={activeSelectedId ?? ''}
            data-element-count={document.elements.length}
            className={cn('relative h-full min-h-0 w-full overflow-hidden bg-muted', className)}
        >
            {size && fit ? (
                <Stage
                    ref={stageRef}
                    width={size.width}
                    height={size.height}
                    onMouseDown={handleStagePointerDown}
                    onTouchStart={handleStagePointerDown}
                >
                    {/* On-screen only: frame shadow + transparency checkerboard. Never exported. */}
                    <Layer ref={backdropLayerRef} listening={false}>
                        <Rect
                            x={fit.offsetX}
                            y={fit.offsetY}
                            width={document.width * fit.scale}
                            height={document.height * fit.scale}
                            fill={FRAME_FILL}
                            shadowColor={FRAME_SHADOW}
                            shadowBlur={24}
                            shadowOffsetY={4}
                            shadowForStrokeEnabled={false}
                        />
                        {background.type === 'transparent' ? (
                            <Shape
                                x={fit.offsetX}
                                y={fit.offsetY}
                                width={document.width * fit.scale}
                                height={document.height * fit.scale}
                                sceneFunc={drawCheckerboard}
                            />
                        ) : null}
                    </Layer>
                    {/* Exported content: artboard background + elements, in artboard units. */}
                    <Layer ref={contentLayerRef} listening={!readOnly}>
                        <Group x={fit.offsetX} y={fit.offsetY} scaleX={fit.scale} scaleY={fit.scale}>
                            <Rect
                                name={ARTBOARD_NAME}
                                width={document.width}
                                height={document.height}
                                fill={background.type === 'solid' ? background.color : 'transparent'}
                            />
                            <Group clipX={0} clipY={0} clipWidth={document.width} clipHeight={document.height}>
                                {document.elements.map((element) => (
                                    <CanvasElementNode
                                        key={element.id}
                                        element={element}
                                        fontsReady={fontsReady}
                                        repositioning={!readOnly && element.id === repositioningId}
                                        resolveImageSrc={resolveImageSrc}
                                        onSelect={onSelect}
                                        onDragEnd={handleDragEnd}
                                        onTransformEnd={handleTransformEnd}
                                        onChangeElement={onChangeElement}
                                        onSyncTextHeight={handleSyncTextHeight}
                                        onImageStatus={handleImageStatus}
                                    />
                                ))}
                            </Group>
                        </Group>
                    </Layer>
                    {/* Selection chrome. */}
                    <Layer ref={chromeLayerRef}>
                        <Transformer
                            ref={transformerRef}
                            keepRatio={transformerConfig.keepRatio}
                            rotateEnabled={transformerConfig.rotateEnabled}
                            resizeEnabled={!locked}
                            enabledAnchors={transformerConfig.enabledAnchors}
                            flipEnabled={false}
                            ignoreStroke
                            boundBoxFunc={limitTransformBox}
                        />
                    </Layer>
                </Stage>
            ) : null}
        </div>
    )
}
