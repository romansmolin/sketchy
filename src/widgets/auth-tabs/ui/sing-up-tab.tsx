import { SignUpForm } from '@/features/auth/auth-sign-up/ui/sign-up-form'
import { GoogleSignInButton } from '@/features/auth/ui/google-sign-in-button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/ui/card'

export const SignUpTab = () => {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Create Account</CardTitle>
                <CardDescription>Enter your details to create a new account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <SignUpForm />
                <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">
                            Or continue with
                        </span>
                    </div>
                </div>
                <GoogleSignInButton />
            </CardContent>
        </Card>
    )
}
