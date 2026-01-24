'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SignInForm } from '@/features/auth/auth-sign-in/ui/sign-in-form'
import { SignUpForm } from '@/features/auth/auth-sign-up/ui/sign-up-form'
import { GoogleSignInButton } from '@/features/auth/ui/google-sign-in-button'

export function AuthTabs() {
    return (
        <Tabs defaultValue="sign-in" className="w-full max-w-md">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="sign-in" data-testid="sign-in-tab">
                    Sign In
                </TabsTrigger>
                <TabsTrigger value="sign-up" data-testid="sign-up-tab">
                    Sign Up
                </TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in">
                <Card>
                    <CardHeader>
                        <CardTitle>Sign In</CardTitle>
                        <CardDescription>
                            Enter your credentials to access your account
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <SignInForm />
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
            </TabsContent>

            <TabsContent value="sign-up">
                <Card>
                    <CardHeader>
                        <CardTitle>Create Account</CardTitle>
                        <CardDescription>
                            Enter your details to create a new account
                        </CardDescription>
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
            </TabsContent>
        </Tabs>
    )
}
