'use client'

import { Zap, Shield, Image as ImageIcon, Download, Palette, Layers } from 'lucide-react'

const features = [
    {
        icon: Zap,
        title: 'Lightning Fast',
        description:
            'Get your high-quality sketch in under 60 seconds. Powered by optimized AI models.',
    },
    {
        icon: Palette,
        title: '3 Premium Styles',
        description:
            'Choose from Graphite, Charcoal, or Ink styles to match your creative vision perfectly.',
    },
    {
        icon: Shield,
        title: 'Privacy First',
        description:
            'Your photos are yours. We auto-delete uploads and results after 7 days (or sooner if you choose).',
    },
    {
        icon: Download,
        title: 'High-Res Export',
        description:
            'Download crisp PNGs ready for social media, printing, or professional design work.',
    },
    {
        icon: Layers,
        title: 'No Subscriptions',
        description:
            'Pay only for what you generate with our flexible credit packs. No monthly commitments.',
    },
    {
        icon: ImageIcon,
        title: 'Realistic Details',
        description:
            'Not a cheap filter. Our AI understands texture and shading for a truly hand-drawn look.',
    },
]

export const FeatureSectionVariant02 = () => {
    return (
        <section className="py-24 bg-white text-slate-900" id="features">
            <div className="container mx-auto px-4 max-w-6xl">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-primary">
                        Why Choose UseSketch?
                    </h2>
                    <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                        We&apos;ve optimized every part of the process to give you the best
                        photo-to-sketch experience on the web.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className="group p-8 rounded-3xl bg-primary/50 border border-slate-100 hover:border-slate-200 hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300"
                        >
                            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                <feature.icon className="w-6 h-6 text-white" />
                            </div>
                            <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                            <p className="text-slate-600 leading-relaxed">{feature.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
