import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    CardFooter,
} from '@/shared/ui/card'
import { ReactNode } from 'react'

interface GenericCardProps {
    cardTitle: string
    cardContent: ReactNode
    cardDescripiton?: string
    cardFooter?: ReactNode
}

export const GenericCard = ({
    cardTitle,
    cardContent,
    cardDescripiton,
    cardFooter,
}: GenericCardProps) => {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{cardTitle}</CardTitle>
                <CardDescription>{cardDescripiton}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">{cardContent}</CardContent>
            {cardFooter && <CardFooter>{cardFooter}</CardFooter>}
        </Card>
    )
}
