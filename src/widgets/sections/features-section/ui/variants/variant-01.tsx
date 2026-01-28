import { Zap, Shield, Wand2, Layers, Printer, Coins, Heart } from 'lucide-react'

const features = [
    {
        title: 'Photo-to-Sketch Engine',
        description:
            'We extract edges, shading, and contrast to turn everyday photos into polished sketches.',
        icon: Wand2,
        className: 'md:col-span-3',
    },
    {
        title: 'Your Photos Stay Yours',
        description:
            'Uploads are handled securely so you can sketch family moments, portraits, and pets with peace of mind.',
        icon: Shield,
        className: 'md:col-span-3',
    },
    {
        title: 'Fast Results',
        description: 'Get crisp sketch outputs in seconds with no waiting queue.',
        icon: Zap,
        className: 'md:col-span-2',
    },
    {
        title: 'Two Signature Styles',
        description: 'Choose between comics and drawing styles with one click.',
        icon: Layers,
        className: 'md:col-span-2',
    },
    {
        title: 'Ready to Share',
        description: 'Download your sketch and post it anywhere instantly.',
        icon: Printer,
        className: 'md:col-span-2',
    },
    {
        title: 'Simple Credits',
        description:
            'Pay as you go with flexible credit packs. No subscriptions, just clean pricing.',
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
                        <span>Why People Love UseSketch</span>
                    </div>

                    <h2 className="text-4xl md:text-6xl font-bold text-slate-900 tracking-tight mb-4">
                        Built for{' '}
                        <span className="text-primary font-serif italic relative">
                            Photo Sketches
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
                        Turn portraits, pets, and everyday moments into clean sketch art that feels
                        hand-drawn.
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
