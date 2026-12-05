import Autoplay from "embla-carousel-autoplay";
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, type CarouselApi } from "./ui/carousel";
import * as react from "react"
import { motion } from 'framer-motion'
import { TransitionLink } from "./motion/TransitionLink";
import { PosterSkeleton, SkeletonGroup, TmdbImage } from "./loading";

type CarouselCardProps = {
    autoplay?: boolean;
    item: any[];
    seeMore?: boolean
    useNext?: boolean;
    onLoadMore?: () => void;
    hasMore?: boolean;
    isLoadingMore?: boolean
}

const LazyCarouseItem = ({ item }: { item: any; index: number }) => {
    const [isVisible, setIsVisible] = react.useState(false)
    const imgRef = react.useRef<HTMLDivElement>(null)

    react.useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setIsVisible(true)
                        observer.disconnect()
                    }
                })
            }, {
            rootMargin: '50px',
            threshold: 0.01
        }
        )

        if (imgRef.current) observer.observe(imgRef.current);

        return () => observer.disconnect()
    }, [])

    return (
        <div ref={imgRef}>
            {!isVisible ? (
                <PosterSkeleton showMeta={false} posterClassName="h-80 aspect-auto" />
            ) : (
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-3"
                >
                    <TmdbImage
                        path={item.poster_path}
                        size="card"
                        alt={item.title || "Movie poster"}
                        className="w-56 h-80 rounded-lg border-0"
                        imgClassName="hover:scale-105 transition-transform duration-300"
                    />
                    <h2 className="text-lg font-semibold leading-relaxed">{item.title}</h2>
                </motion.div>
            )}
        </div>
    )
}

const CarouselCard: react.FC<CarouselCardProps> = ({ autoplay = false, item, seeMore = false, useNext = false,
    onLoadMore,
    hasMore = false,
    isLoadingMore = false
}) => {

    const [api, setApi] = react.useState<CarouselApi>()
    const [currentIndex, setCurrentIndex] = react.useState(0)
    const hasTriggeredLoadMore = react.useRef(false)
    const plugin = react.useRef(
        Autoplay({ delay: 3000, stopOnInteraction: true })
    )

    const handlerMouseEnter = react.useCallback(() => {
        if (autoplay) {
            plugin.current.stop()
        }
    }, [autoplay])

    const handlerMouseLeave = react.useCallback(() => {
        if (autoplay) {
            plugin.current.reset()
        }
    }, [autoplay])

    react.useEffect(() => {
        if (!api) return

        const onSelect = () => {
            const selected = api.selectedScrollSnap()
            setCurrentIndex(selected)
        }

        api.on('select', onSelect)
        onSelect() // Set initial index

        return () => {
            api.off('select', onSelect)
        }
    }, [api])

    react.useEffect(() => {
        const totalItems = item.length
        const threshold = Math.max(totalItems - 5, 0) // Trigger 5 item sebelum akhir

        // Reset flag ketika item bertambah (setelah fetch)
        if (hasTriggeredLoadMore.current && totalItems > threshold) {
            hasTriggeredLoadMore.current = false
        }

        // Trigger load more
        if (
            currentIndex >= threshold &&
            hasMore &&
            !isLoadingMore &&
            !hasTriggeredLoadMore.current &&
            onLoadMore
        ) {
            hasTriggeredLoadMore.current = true
            onLoadMore()
        }
    }, [currentIndex, item.length, hasMore, isLoadingMore, onLoadMore])

    return (
        <Carousel
            setApi={setApi}
            plugins={autoplay ? [plugin.current] : undefined}
            onMouseEnter={handlerMouseEnter}
            onMouseLeave={handlerMouseLeave}
        >
            <CarouselContent className={`mx-6 ${seeMore ? 'flex items-center' : ''}`}>
                {item.map((item, index) => (
                    <CarouselItem className="max-w-58 py-3" key={`${item.id}-${index}`}>
                        <TransitionLink
                            to={`/movie/${item.id}/${encodeURIComponent(item.title)}`}
                            transitionLabel={item.title}
                            transitionBackdrop={item.backdrop_path}
                        >
                            <LazyCarouseItem index={index} item={item} />
                        </TransitionLink>
                    </CarouselItem>
                ))}

                {isLoadingMore && (
                    <CarouselItem className="max-w-58 py-3">
                        <SkeletonGroup label="Fetching additional titles">
                            <PosterSkeleton showMeta={false} posterClassName="h-80 aspect-auto" />
                        </SkeletonGroup>
                    </CarouselItem>
                )}
            </CarouselContent>
            {useNext && (
                <>
                    <CarouselNext disabled={isLoadingMore} />
                    <CarouselPrevious />
                </>
            )}
        </Carousel>
    )
}

export default react.memo(CarouselCard);