import { Star, Twitter } from 'lucide-react'

const ProductHuntIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
            d="M8 16C12.4183 16 16 12.4183 16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16Z"
            fill="#FF6154"
        />
        <path
            d="M10.2 8.4H8.6V10.4H7V5.6H10.2C11.08 5.6 11.8 6.23 11.8 7C11.8 7.77 11.08 8.4 10.2 8.4Z"
            fill="white"
        />
    </svg>
)

interface Testimonial {
    content: React.ReactNode
    author: string
    handle: string
    avatar: string
    platform: 'twitter' | 'producthunt'
    image?: string
}

const testimonials: Testimonial[] = [
    {
        content: (
            <>
                Finally, a photo-to-sketch tool that{' '}
                <span className="bg-yellow-100 px-0.5 rounded">actually looks professional</span>.
                Thanks Sketchy!
            </>
        ),
        author: 'David',
        handle: '@ninthdensity',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=David',
        platform: 'twitter',
        image: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=500&auto=format&fit=crop&q=60',
    },
    {
        content: (
            <>
                Sketchy is the{' '}
                <span className="bg-yellow-100 px-0.5 rounded">best investment I've made</span> for
                my design assets this month. It's simple and works exactly as promised.
            </>
        ),
        author: 'Fer',
        handle: '@fer_chvs',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Fer',
        platform: 'twitter',
    },
    {
        content: (
            <>
                The charcoal style has slowly been becoming my favorite.{' '}
                <span className="bg-yellow-100 px-0.5 rounded">Saved me so much time</span> not
                having to draw these by hand.
            </>
        ),
        author: 'Patty',
        handle: '@pattybuilds',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Patty',
        platform: 'twitter',
    },
    {
        content: (
            <>
                Best <span className="bg-yellow-100 px-0.5 rounded">price/quality</span> of all
                platforms of this kind by far.
            </>
        ),
        author: 'Yorgo Hoebeke',
        handle: '@yorgohoebeke',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Yorgo',
        platform: 'twitter',
    },
    {
        content: (
            <>
                Time is money, and using Sketchy daily has been{' '}
                <span className="bg-yellow-100 px-0.5 rounded">saving me both</span> for the last
                two weeks 🔥
            </>
        ),
        author: 'Soto Montero',
        handle: '@thesotomontero',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Soto',
        platform: 'twitter',
    },
    {
        content: (
            <>
                We use Sketchy to keep our social content unique. Thank you for helping us grow our
                startup.{' '}
                <span className="bg-yellow-100 px-0.5 rounded">We gained more engagement</span>{' '}
                immediately.
            </>
        ),
        author: 'Santy Gegenschatz',
        handle: '@santygegen',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Santy',
        platform: 'twitter',
    },
    {
        content: (
            <>
                Amazing tool at an{' '}
                <span className="bg-yellow-100 px-0.5 rounded">amazing price</span> 🔥🔥
            </>
        ),
        author: 'Andrei Bogdan',
        handle: '@TheAndreiBogdan',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Andrei',
        platform: 'producthunt',
    },
    {
        content: (
            <>
                Super impressed by the UX. I went from 0 experience to a{' '}
                <span className="bg-yellow-100 px-0.5 rounded">
                    completed sketch in less than 5 mins
                </span>
                . Very smooth.
            </>
        ),
        author: 'Alien',
        handle: '@aliwndrhlm',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alien',
        platform: 'twitter',
    },
    {
        content: (
            <>
                Literally no easier way to create ink avatars. Similar pricing is 10x cheaper
                elsewhere.{' '}
                <span className="bg-yellow-100 px-0.5 rounded">
                    Every creator should be using this
                </span>
                .
            </>
        ),
        author: 'Noah Solomon',
        handle: '@noah_solomon1',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Noah',
        platform: 'producthunt',
    },
    {
        content: (
            <>
                First posts made on YT and TT with Sketchy assets. So happy I finally took the step
                to prioritizing visual consistency.{' '}
                <span className="bg-yellow-100 px-0.5 rounded">Jack built an amazing app</span>{' '}
                here.
            </>
        ),
        author: 'Max Blade',
        handle: '@_MaxBlade',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Max',
        platform: 'twitter',
    },
]

export const TestimonialsSection = () => {
    return (
        <section className="py-24 bg-slate-50 border-y border-slate-200" id="testimonials">
            <div className="container mx-auto px-4 max-w-7xl">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-slate-900 max-w-3xl mx-auto leading-tight">
                        Sketchy is loved by <span className="text-primary">1,283 users</span>.
                        <br />
                        Here&apos;s what they are saying.
                    </h2>
                </div>

                <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
                    {testimonials.map((testimonial, index) => (
                        <div
                            key={index}
                            className="break-inside-avoid bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow duration-300"
                        >
                            {testimonial.image && (
                                <div className="mb-4 rounded-xl overflow-hidden">
                                    <img
                                        src={testimonial.image}
                                        alt="User result"
                                        className="w-full h-auto object-cover"
                                    />
                                </div>
                            )}

                            <div className="flex gap-0.5 text-yellow-400 mb-4">
                                {[...Array(5)].map((_, i) => (
                                    <Star key={i} className="w-4 h-4 fill-current" />
                                ))}
                            </div>

                            <p className="text-slate-700 text-[15px] leading-relaxed mb-6 font-medium">
                                "{testimonial.content}"
                            </p>

                            <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-50">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={testimonial.avatar}
                                        alt={testimonial.author}
                                        className="w-10 h-10 rounded-full bg-slate-100"
                                    />
                                    <div className="flex flex-col">
                                        <span className="font-bold text-slate-900 text-sm">
                                            {testimonial.author}
                                        </span>
                                        <span className="text-xs text-slate-400">
                                            {testimonial.handle}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-slate-400">
                                    {testimonial.platform === 'twitter' ? (
                                        <Twitter className="w-4 h-4 fill-current text-blue-400" />
                                    ) : (
                                        <ProductHuntIcon />
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
