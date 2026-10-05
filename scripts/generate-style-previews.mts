/**
 * Regenerates the style preview thumbnails under `public/style-previews/`.
 *
 * Generates one neutral base portrait with the image model, then runs it through
 * every prompt in the style catalog and writes a compressed JPEG per style.
 *
 * Run: `node --env-file=.env scripts/generate-style-previews.mts`
 * Needs GEMINI_API_KEY.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GoogleGenAI, type Part } from '@google/genai'
import sharp from 'sharp'
import { GENERATION_STYLES } from '../src/shared/config/generation-styles.ts'

const MODEL = 'gemini-3.1-flash-image-preview'
const MAX_ATTEMPTS = 4
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../public/style-previews')
const BASE_CACHE_PATH = resolve(OUT_DIR, '.base-cache.png')
const PREVIEW_SIZE = 512

/** Optional: only regenerate these style ids, e.g. `node ... pixel-art low-poly` */
const onlyIds = new Set(process.argv.slice(2))

const BASE_PROMPT =
    'A photorealistic waist-up portrait of a young woman with shoulder-length curly hair, ' +
    'wearing a plain grey t-shirt, standing outdoors in a city park on an overcast day, ' +
    'neutral expression, soft even lighting, sharp focus, plain background.'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const firstImage = (parts: Part[]): { data: string; mimeType: string } | null => {
    const part = parts.find((p) => p?.inlineData?.data)
    if (!part?.inlineData?.data) return null
    return {
        data: part.inlineData.data,
        mimeType: part.inlineData.mimeType ?? 'image/png',
    }
}

async function generate(label: string, contents: unknown): Promise<Buffer> {
    let lastReason = 'UNKNOWN'
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: contents as any,
        })
        const candidate = response?.candidates?.[0]
        const image = firstImage(candidate?.content?.parts ?? [])
        if (image) return Buffer.from(image.data, 'base64')

        lastReason = candidate?.finishReason ?? 'UNKNOWN'
        console.warn(
            `  ${label}: no image (finishReason=${lastReason}), attempt ${attempt}/${MAX_ATTEMPTS}`,
        )
        if (attempt < MAX_ATTEMPTS) await sleep(600 * attempt)
    }
    throw new Error(`${label}: gave up after ${MAX_ATTEMPTS} attempts (finishReason=${lastReason})`)
}

async function main() {
    await mkdir(OUT_DIR, { recursive: true })

    let basePng: Buffer
    try {
        basePng = await readFile(BASE_CACHE_PATH)
        console.log('Reusing cached base portrait.')
    } catch {
        console.log('Generating base portrait...')
        const baseRaw = await generate('base', BASE_PROMPT)
        basePng = await sharp(baseRaw).resize(768, 768, { fit: 'cover' }).png().toBuffer()
        await writeFile(BASE_CACHE_PATH, basePng)
    }
    const baseB64 = basePng.toString('base64')

    const styles =
        onlyIds.size > 0 ? GENERATION_STYLES.filter((s) => onlyIds.has(s.id)) : GENERATION_STYLES

    for (const style of styles) {
        console.log(`Styling: ${style.id}`)
        const raw = await generate(style.id, [
            {
                role: 'user',
                parts: [
                    { inlineData: { data: baseB64, mimeType: 'image/png' } },
                    { text: style.prompt },
                ],
            },
        ])
        let styled = raw

        // Mirror the deterministic post-processing that runs on real generations
        // (see src/shared/lib/ai/style-post-process.ts) so the preview matches.
        if (style.postProcess === 'pixelate') {
            const blocks = 96
            const small = await sharp(styled)
                .resize(blocks, blocks, { fit: 'cover', kernel: 'nearest' })
                .png({ palette: true, colours: 24, dither: 0 })
                .toBuffer()
            styled = await sharp(small)
                .resize(PREVIEW_SIZE, PREVIEW_SIZE, { kernel: 'nearest' })
                .png()
                .toBuffer()
        }

        const jpg = await sharp(styled)
            .resize(PREVIEW_SIZE, PREVIEW_SIZE, { fit: 'cover' })
            .jpeg({ quality: 78, mozjpeg: true })
            .toBuffer()
        const outPath = resolve(OUT_DIR, `${style.id}.jpg`)
        await writeFile(outPath, jpg)
        console.log(`  wrote ${outPath} (${(jpg.length / 1024).toFixed(0)} KB)`)
    }

    console.log('\nDone.')
}

main().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
