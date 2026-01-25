import { ArrowRight, Upload, Palette, Download, Zap } from 'lucide-react'

const steps = [
    {
        number: '01',
        title: 'Upload Photo',
        description: 'Drag & drop any portrait or object. We support JPG, PNG, and WEBP.',
        icon: Upload,
        color: 'from-blue-500 to-cyan-400',
    },
    {
        number: '02',
        title: 'Choose Style',
        description: 'Select from Graphite, Charcoal, or Ink. Adjust intensity instantly.',
        icon: Palette,
        color: 'from-purple-500 to-pink-500',
    },
    {
        number: '03',
        title: 'Get Sketch',
        description: 'Download your high-resolution artwork in seconds. Ready to print.',
        icon: Download,
        color: 'from-orange-500 to-red-500',
    },
]

export const HowItWorksSection = () => {
    return (
        <section
            className="py-32 bg-[#020617] text-white relative overflow-hidden"
            id="how-it-works"
        >
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[20%] left-[10%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px]" />
                <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[100px]" />
                {/* Grid Pattern */}
                <div
                    className="absolute inset-0 opacity-[0.03]"
                    style={{
                        backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
                        backgroundSize: '40px 40px',
                    }}
                />
            </div>

            <div className="container mx-auto px-4 max-w-7xl relative z-10">
                <div className="text-center mb-24">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sm font-medium text-purple-300 mb-6">
                        <Zap className="w-4 h-4" />
                        <span>Simple 3-Step Process</span>
                    </div>
                    <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
                        How it works
                    </h2>
                    <p className="text-lg text-slate-400 max-w-2xl mx-auto">
                        No complex tools or learning curves. Just upload and create.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
                    <div className="hidden md:block absolute top-25 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-blue-500/30 via-purple-500/30 to-orange-500/30" />

                    {steps.map((step, index) => (
                        <div key={index} className="relative group">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-white/0 rounded-[32px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl" />

                            <div className="relative p-8 rounded-[32px] border border-white/10 bg-white/5 backdrop-blur-sm hover:bg-white/10 transition-colors duration-300 h-full flex flex-col items-center text-center">
                                {/* Icon Container */}
                                <div
                                    className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${step.color} p-0.5 mb-8 shadow-lg relative group-hover:scale-110 transition-transform duration-500`}
                                >
                                    <div className="w-full h-full bg-[#0A0F1E] rounded-[14px] flex items-center justify-center">
                                        <step.icon className="w-8 h-8 text-white" />
                                    </div>
                                    {/* Number Badge */}
                                    <div className="absolute -top-3 -right-3 w-8 h-8 bg-white text-slate-900 rounded-full flex items-center justify-center font-bold text-sm shadow-lg">
                                        {step.number}
                                    </div>
                                </div>

                                <h3 className="text-2xl font-bold mb-4">{step.title}</h3>
                                <p className="text-slate-400 leading-relaxed">{step.description}</p>

                                {/* Connector Arrow for Mobile */}
                                {index < steps.length - 1 && (
                                    <div className="md:hidden mt-8 text-white/20">
                                        <ArrowRight className="w-6 h-6 rotate-90" />
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
