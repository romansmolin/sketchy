import { ReactNode } from "react"

export type HowItWorksVariant = "variant-01"

export interface HowItWorksStep {
  title: string
  description: string
  icon?: ReactNode
}

export interface HowItWorksSectionProps {
  variant?: HowItWorksVariant
  title?: string
  subtitle?: string
  steps?: HowItWorksStep[]
  className?: string
}
