import fs from 'fs/promises'
import path from 'path'

/**
 * Local filesystem storage for generations
 * Stores files in public/storage/generations/{userId}/{generationId}/
 */

const STORAGE_BASE = path.join(process.cwd(), 'public', 'storage', 'generations')

export class LocalStorage {
    /**
     * Save uploaded file to input path
     */
    static async saveInput(
        userId: string,
        generationId: string,
        file: Buffer,
        extension: string,
    ): Promise<string> {
        const dir = path.join(STORAGE_BASE, userId, generationId)
        await fs.mkdir(dir, { recursive: true })

        const filename = `input${extension}`
        const filepath = path.join(dir, filename)
        await fs.writeFile(filepath, file)

        // Return public URL path
        return `/storage/generations/${userId}/${generationId}/${filename}`
    }

    /**
     * Save processed output image
     */
    static async saveOutput(
        userId: string,
        generationId: string,
        file: Buffer,
        extension: string,
    ): Promise<string> {
        const dir = path.join(STORAGE_BASE, userId, generationId)
        await fs.mkdir(dir, { recursive: true })

        const filename = `output${extension}`
        const filepath = path.join(dir, filename)
        await fs.writeFile(filepath, file)

        // Return public URL path
        return `/storage/generations/${userId}/${generationId}/${filename}`
    }

    /**
     * Read file from storage
     */
    static async readFile(publicUrl: string): Promise<Buffer> {
        // Convert public URL to filesystem path
        const relativePath = publicUrl.replace('/storage/generations/', '')
        const filepath = path.join(STORAGE_BASE, relativePath)
        return await fs.readFile(filepath)
    }

    /**
     * Delete generation files
     */
    static async deleteGeneration(userId: string, generationId: string): Promise<void> {
        const dir = path.join(STORAGE_BASE, userId, generationId)
        await fs.rm(dir, { recursive: true, force: true })
    }
}
