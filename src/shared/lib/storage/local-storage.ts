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
}
