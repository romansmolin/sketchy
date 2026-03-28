import {
    HeroSection,
    FeatureSection,
    InterestingFeatureSection,
    FaqSection,
    HowItWorksSection,
} from '@/widgets/sections'

export default function Home() {
    return (
        <main className="flex flex-col min-h-screen">
            <HeroSection variant="variant-02" />
            <FeatureSection variant="variant-01" />
            <HowItWorksSection />
            <InterestingFeatureSection />
            <FaqSection />
        </main>
    )
}
