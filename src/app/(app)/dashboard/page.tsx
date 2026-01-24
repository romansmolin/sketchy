import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function DashboardPage() {
    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold">Dashboard</h2>
                <p className="text-muted-foreground">Welcome to your protected dashboard</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle>Welcome</CardTitle>
                        <CardDescription>You are successfully authenticated</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm">
                            This is a protected page that requires authentication.
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Getting Started</CardTitle>
                        <CardDescription>Learn how to use the app</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm">
                            Explore the features and customize your experience.
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Support</CardTitle>
                        <CardDescription>Need help?</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm">Contact support for assistance with your account.</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
