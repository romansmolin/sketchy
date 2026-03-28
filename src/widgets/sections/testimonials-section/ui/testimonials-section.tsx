import { Sparkles, ArrowRight, Palette, Clock, ImageDown, Repeat } from 'lucide-react'

const features = [
    {
        title: 'Comics & Drawing Styles',
        description:
            'Switch between bold comic-book lines and soft pencil-drawn shading with a single click. Each style is tuned to preserve the character of your original photo.',
        icon: Palette,
        className: 'md:col-span-4 md:row-span-2',
        highlight: true,
    },
    {
        title: 'Instant Processing',
        description: 'Most sketches are ready in under 10 seconds — no queue, no waiting.',
        icon: Clock,
        className: 'md:col-span-2',
    },
    {
        title: 'High-Res Downloads',
        description: 'Export at full resolution, ready for print or social media.',
        icon: ImageDown,
        className: 'md:col-span-2',
    },
    {
        title: 'Before & After Preview',
        description:
            'See your original photo side-by-side with the sketch so you can compare and fine-tune before downloading.',
        icon: Repeat,
        className: 'md:col-span-4',
    },
    {
        title: 'Edge & Shading Detection',
        description:
            'Our engine reads contours, lighting, and contrast to produce sketches that feel hand-drawn — not filtered.',
        icon: Sparkles,
        className: 'md:col-span-2',
    },
]

export const InterestingFeatureSection = () => {
    return (
        <section className="py-24 bg-slate-50 border-y border-slate-200" id="interesting-features">
            <div className="container mx-auto px-4 max-w-6xl">
                <div className="text-center mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 bg-white text-slate-700 text-sm font-semibold mb-6">
                        <Sparkles className="w-4 h-4 text-primary" />
                        <span>What Makes Us Different</span>
                    </div>

                    <h2 className="text-4xl md:text-6xl font-bold text-slate-900 tracking-tight mb-4">
                        Features that{' '}
                        <span className="text-primary font-serif italic relative">
                            stand out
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
                        More than a filter — UseSketch understands your photo and recreates it as real
                        sketch art.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className={`
                                ${feature.className}
                                group relative rounded-3xl border bg-white
                                ${feature.highlight ? 'border-primary shadow-lg shadow-pink-100/40 p-10' : 'border-slate-200 p-8'}
                                hover:border-primary hover:shadow-md hover:shadow-pink-100/30
                                transition-all duration-300 flex flex-col items-start
                            `}
                        >
                            <div
                                className={`
                                    w-12 h-12 rounded-2xl flex items-center justify-center mb-6
                                    ${feature.highlight ? 'bg-primary/10 border border-primary' : 'bg-slate-100 border border-slate-200'}
                                    group-hover:scale-110 transition-transform duration-300
                                `}
                            >
                                <feature.icon
                                    className={`w-6 h-6 ${feature.highlight ? 'text-primary' : 'text-slate-600 group-hover:text-primary'} transition-colors duration-300`}
                                />
                            </div>

                            <h3
                                className={`font-bold text-slate-900 mb-3 ${feature.highlight ? 'text-2xl md:text-3xl' : 'text-xl'}`}
                            >
                                {feature.title}
                            </h3>

                            <p
                                className={`text-slate-600 leading-relaxed ${feature.highlight ? 'text-lg' : ''}`}
                            >
                                {feature.description}
                            </p>

                            {feature.highlight && (
                                <div className="mt-8 inline-flex items-center gap-2 text-primary font-semibold text-sm group-hover:gap-3 transition-all duration-300">
                                    <span>Try it now</span>
                                    <ArrowRight className="w-4 h-4" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
