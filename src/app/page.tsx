import {
    HeroSection,
    FeatureSection,
    TestimonialsSection,
    FaqSection,
    HowItWorksSection,
} from '@/widgets/sections'

export default function Home() {
    return (
        <main className="flex flex-col min-h-screen">
            <HeroSection variant="variant-02" />
            <FeatureSection variant="variant-01" />
            <HowItWorksSection />
            <TestimonialsSection />
            <FaqSection />

            <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-800">
                <div className="container mx-auto px-4 text-center">
                    <p className="mb-4 text-sm">© 2026 Sketchy. All rights reserved.</p>
                    <div className="flex justify-center gap-6 text-sm font-medium">
                        <a href="#" className="hover:text-white transition-colors">
                            Privacy Policy
                        </a>
                        <a href="#" className="hover:text-white transition-colors">
                            Terms of Service
                        </a>
                        <a href="#" className="hover:text-white transition-colors">
                            Contact
                        </a>
                    </div>
                </div>
            </footer>
        </main>
    )
}
