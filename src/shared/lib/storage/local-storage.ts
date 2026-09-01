import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'

const s3 = new S3Client({
    region: process.env.AWS_S3_REGION!,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
})

const BUCKET = process.env.AWS_S3_BUCKET!

function getContentType(extension: string): string {
    const types: Record<string, string> = {
        '.jpeg': 'image/jpeg',
        '.jpg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
    }
    return types[extension] || 'application/octet-stream'
}

function getPublicUrl(key: string): string {
    return `https://${BUCKET}.s3.${process.env.AWS_S3_REGION}.amazonaws.com/${key}`
}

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
        const filename = `input${extension}`
        const key = `generations/${userId}/${generationId}/${filename}`

        await s3.send(
            new PutObjectCommand({
                Bucket: BUCKET,
                Key: key,
                Body: file,
                ContentType: getContentType(extension),
            }),
        )

        return getPublicUrl(key)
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
        const filename = `output${extension}`
        const key = `generations/${userId}/${generationId}/${filename}`

        await s3.send(
            new PutObjectCommand({
                Bucket: BUCKET,
                Key: key,
                Body: file,
                ContentType: getContentType(extension),
            }),
        )

        return getPublicUrl(key)
    }

    /**
     * Delete generation files
     */
    static async deleteGeneration(userId: string, generationId: string): Promise<void> {
        const prefixes = ['input', 'output']
        const extensions = ['.jpeg', '.png', '.webp']

        for (const prefix of prefixes) {
            for (const ext of extensions) {
                try {
                    await s3.send(
                        new DeleteObjectCommand({
                            Bucket: BUCKET,
                            Key: `generations/${userId}/${generationId}/${prefix}${ext}`,
                        }),
                    )
                } catch {
                    // Ignore - file may not exist with this extension
                }
            }
        }
    }

    /**
     * Save a chat-editor version image. Key: projects/<userId>/<projectId>/<versionId>.<ext>
     */
    static async saveProjectImage(
        userId: string,
        projectId: string,
        versionId: string,
        buffer: Buffer,
        extension: string,
    ): Promise<string> {
        const key = `projects/${userId}/${projectId}/${versionId}${extension}`

        await s3.send(
            new PutObjectCommand({
                Bucket: BUCKET,
                Key: key,
                Body: buffer,
                ContentType: getContentType(extension),
            }),
        )

        return getPublicUrl(key)
    }

    /**
     * Delete an object addressed by its public bucket URL. URLs outside this
     * bucket and already-missing objects are ignored.
     */
    static async deleteObjectByUrl(url: string): Promise<void> {
        const prefix = `https://${BUCKET}.s3.${process.env.AWS_S3_REGION}.amazonaws.com/`
        if (!url.startsWith(prefix)) return

        const key = url.slice(prefix.length)
        try {
            await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }))
        } catch {
            // Ignore — object may already be gone
        }
    }
}
