import { AdminPage } from '@/views/admin-page'

// Open to any signed-in user: the page only hosts the browser-side demo generator.
// The real lookup/receipt APIs under /api/admin still enforce requireAdmin.
export default function AdminPageRoute() {
    return <AdminPage />
}
