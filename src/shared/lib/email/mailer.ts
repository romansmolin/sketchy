import 'server-only'

type SendPaymentSuccessEmailInput = {
    email: string
    credits: number
}

// Sketchy has no email infrastructure yet. This is a no-op so the payment
// success path still compiles; swap in a real implementation when SMTP lands.
export const sendPaymentSuccessEmail = async (_input: SendPaymentSuccessEmailInput): Promise<void> => {
    return
}
