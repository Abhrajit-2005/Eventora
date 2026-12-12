import {
    Music2,
    Trophy,
    Mic,
    Drama,
    Palette,
    Laugh,
    CalendarDays,
    type LucideIcon,
} from 'lucide-react';

interface ArtworkStyle {
    icon: LucideIcon;
    classes: string;
}

function getArtworkStyle(
    category: string,
): ArtworkStyle {
    const value = category.toLowerCase().trim();

    if (/music|concert|festival/.test(value)) {
        return {
            icon: Music2,
            classes: 'bg-violet-100 text-violet-700',
        };
    }

    if (/sport|cricket|football|fitness/.test(value)) {
        return {
            icon: Trophy,
            classes: 'bg-emerald-100 text-emerald-700',
        };
    }

    if (/conference|tech|seminar|workshop/.test(value)) {
        return {
            icon: Mic,
            classes: 'bg-blue-100 text-blue-700',
        };
    }

    if (/theatre|theater|drama/.test(value)) {
        return {
            icon: Drama,
            classes: 'bg-pink-100 text-pink-700',
        };
    }

    if (/art|exhibition/.test(value)) {
        return {
            icon: Palette,
            classes: 'bg-amber-100 text-amber-700',
        };
    }

    if (/comedy|stand-up|standup/.test(value)) {
        return {
            icon: Laugh,
            classes: 'bg-orange-100 text-orange-700',
        };
    }

    return {
        icon: CalendarDays,
        classes: 'bg-indigo-100 text-indigo-700',
    };
}

interface EventArtworkProps {
    category: string;
}

export function EventArtwork({
    category,
}: EventArtworkProps) {
    const {
        icon: Icon,
        classes,
    } = getArtworkStyle(category);

    return (
        <div
            className={`relative flex h-44 items-center justify-center overflow-hidden ${classes}`}
            aria-hidden="true"
        >

            <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full border-2 border-current opacity-10" />

            <div className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full border-2 border-current opacity-10" />

            <div className="absolute h-32 w-32 rounded-full bg-white/30" />

            <Icon
                size={72}
                strokeWidth={1.5}
                className="relative transition-transform duration-300 group-hover:scale-110"
            />

        </div>
    );
}