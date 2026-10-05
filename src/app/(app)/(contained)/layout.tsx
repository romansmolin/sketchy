export default function ContainedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return <main className="container mx-auto p-4">{children}</main>
}
