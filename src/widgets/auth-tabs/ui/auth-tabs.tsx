import { SignInTab } from './sign-in-tab'
import { SignUpTab } from './sing-up-tab'
import { GenericTabs, TabsListItem } from '@/shared/components'

const authTabsItems: TabsListItem[] = [
    {
        value: 'sign-in',
        lable: 'Sign In',
        component: <SignInTab />,
        dataTestId: 'sign-in-tab',
    },
    {
        value: 'sign-up',
        lable: 'Sign Up',
        component: <SignUpTab />,
        dataTestId: 'sign-up-tab',
    },
]

export function AuthTabs() {
    return <GenericTabs defaultValue={'sign-in'} tabsList={authTabsItems} />
}
