import { notFound } from 'next/navigation'
import { requireAdmin } from '@/shared/lib/auth/require-admin'
import { AdminPage } from '@/views/admin-page'

export default async function AdminPageRoute() {
    // 404, not 403, so the page's existence is not revealed.
    await requireAdmin().catch(() => notFound())

    return <AdminPage />
}
