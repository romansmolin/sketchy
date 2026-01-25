import { Zap, Shield, Wand2, Layers, Printer, Coins, Heart } from 'lucide-react'

const features = [
    {
        title: 'Smart AI Analysis',
        description:
            'Our engine analyzes depth, lighting, and texture to replicate human hand-drawing techniques perfectly.',
        icon: Wand2,
        className: 'md:col-span-3',
    },
    {
        title: '100% Private & Secure',
        description:
            'Your photos are yours. We automatically delete all uploads and results from our servers after 24 hours.',
        icon: Shield,
        className: 'md:col-span-3',
    },
    {
        title: 'Instant Results',
        description: 'Get high-quality sketches in under 5 seconds. No queues.',
        icon: Zap,
        className: 'md:col-span-2',
    },
    {
        title: '3 Unique Styles',
        description: 'Switch between Graphite, Charcoal, and Ink instantly.',
        icon: Layers,
        className: 'md:col-span-2',
    },
    {
        title: 'Print Ready',
        description: 'Download in 4K resolution. Perfect for framing or gifts.',
        icon: Printer,
        className: 'md:col-span-2',
    },
    {
        title: 'Simple Pricing',
        description:
            'Pay as you go with flexible credit packs. No monthly subscriptions, no hidden fees, just pure creativity.',
        icon: Coins,
        className: 'md:col-span-6',
    },
]

export const FeatureSectionVariant01 = () => {
    return (
        <section className="py-24 bg-white" id="features">
            <div className="container mx-auto px-4 max-w-6xl">
                <div className="text-center mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary bg-primary/20 text-primary text-sm font-semibold mb-6">
                        <Heart className="w-4 h-4 fill-current" />
                        <span>Why Choose Sketchy?</span>
                    </div>

                    <h2 className="text-4xl md:text-6xl font-bold text-slate-900 tracking-tight mb-4">
                        Made for{' '}
                        <span className="text-primary font-serif italic relative">
                            Creativity
                            <svg
                                className="absolute -bottom-2 left-0 w-full h-3 text-pink-300 -z-10"
                                viewBox="0 0 100 10"
                                preserveAspectRatio="none"
                            >
                                <path
                                    d="M0 5 Q 50 10 100 5"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    fill="none"
                                />
                            </svg>
                        </span>
                    </h2>
                    <p className="text-lg text-slate-500 max-w-2xl mx-auto mt-6">
                        Experience the most advanced photo-to-sketch engine designed for creators,
                        designers, and art lovers.
                    </p>
                </div>

                {/* Grid */}
                <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className={`
                                ${feature.className}
                                group relative p-8 rounded-4xl border border-primary bg-primary/20
                                hover:border-dashed hover:rotate-2 hover:shadow-xl hover:shadow-pink-100/50 
                                transition-all duration-300 flex flex-col items-start
                            `}
                        >
                            <div className="w-12 h-12 rounded-2xl bg-white border border-primary border-dashed flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform duration-300">
                                <feature.icon className="w-6 h-6 text-primary" />
                            </div>

                            <h3 className="text-xl md:text-2xl font-bold text-slate-900 mb-3">
                                {feature.title}
                            </h3>

                            <p className="text-slate-600 leading-relaxed">{feature.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
