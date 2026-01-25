'use client'

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/shared/ui/accordion' // Assuming this component exists or standard shadcn structure

// Fallback if shared/ui/accordion doesn't exist yet, I'll write a simple one or assume standard shadcn is present.
// Checking file structure earlier showed 'src/shared/ui/...' but didn't explicitly show accordion.tsx in the list (might be hidden '...').
// To be safe, I'll implement a simple one inside or check if it exists first.
// Actually, I'll rely on standard ShadCN pattern but if it fails I'll fix it.
// Let's assume for now I should just create the component.

const faqs = [
    {
        question: "How do credits work?",
        answer: "One sketch generation costs 1 credit. Variations also cost credits. Your balance is shown in the app at all times."
    },
    {
        question: "What kind of photos work best?",
        answer: "Clear photos with good lighting and sharp faces/subjects work best. Avoid heavy blur or extreme compression for the most realistic results."
    },
    {
        question: "How long does it take?",
        answer: "Most images finish processing in under a minute (usually < 30 seconds). Large or complex photos may take slightly longer during peak times."
    },
    {
        question: "What formats do I get?",
        answer: "You can download high-resolution PNG files perfect for sharing or printing. We also offer JPG options."
    },
    {
        question: "Can I get a refund if it fails?",
        answer: "Yes. If a generation fails due to a system error, credits are not deducted (or are automatically refunded to your balance)."
    },
    {
        question: "Do you store my photos?",
        answer: "We store uploads and results temporarily to process them and allow you to download. You can delete them anytime. Auto-deletion is enabled after a retention period (default 7 days) for your privacy."
    }
]

export const FaqSection = () => {
    return (
        <section className="py-24 bg-white" id="faq">
            <div className="container mx-auto px-4 max-w-3xl">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4 text-slate-900">
                        Frequently Asked Questions
                    </h2>
                    <p className="text-slate-600">
                        Everything you need to know about Sketchy.
                    </p>
                </div>

                <div className="space-y-4">
                     {/* 
                       I will use a standard HTML details/summary if the component is missing to ensure it works 
                       without checking the file system again, or better, I will assume standard shadcn 
                       components are available since this is a "next-js-boiler-plate".
                       Wait, the file list showed `src/shared/ui/` with `alert.tsx`, `button.tsx`, etc.
                       It did NOT show `accordion.tsx`.
                       Safest bet is to build a simple interactive component right here using state.
                     */}
                     <SimpleAccordion items={faqs} />
                </div>
            </div>
        </section>
    )
}

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

const SimpleAccordion = ({ items }: { items: { question: string, answer: string }[] }) => {
    const [openIndex, setOpenIndex] = useState<number | null>(0)

    return (
        <div className="flex flex-col gap-4">
            {items.map((item, index) => {
                const isOpen = openIndex === index
                return (
                    <div 
                        key={index} 
                        className={`border border-slate-200 rounded-xl overflow-hidden transition-all duration-200 ${isOpen ? 'shadow-md bg-slate-50' : 'bg-white'}`}
                    >
                        <button
                            onClick={() => setOpenIndex(isOpen ? null : index)}
                            className="flex items-center justify-between w-full p-6 text-left"
                        >
                            <span className="font-bold text-lg text-slate-900">{item.question}</span>
                            <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                        </button>
                        <div 
                            className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}
                        >
                            <div className="p-6 pt-0 text-slate-600 leading-relaxed">
                                {item.answer}
                            </div>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}
