import { cn } from '@/shared/lib/css/utils'
import React from 'react'

type LogoProps = React.SVGProps<SVGSVGElement>

export const Logo = ({ className, width = 24, height = 24, ...props }: LogoProps) => {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={width}
            height={height}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            focusable="false"
            className={cn(className, 'size-12 rounded-2xl bg-primary p-2')}
            {...props}
        >
            <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="hsl(var(--primary))" />
            <path
                d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                d="m15 5 4 4"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    )
}
