export function formatDateTime(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Invalid date';
    }

    return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

export function formatDate(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Invalid date';
    }

    return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

export function formatTime(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Invalid time';
    }

    return new Intl.DateTimeFormat('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    }).format(date);
}

export function toDateTimeLocal(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const pad = (n: number) =>
        String(n).padStart(2, '0');

    const year = String(date.getFullYear())
        .padStart(4, '0');

    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());

    return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function localDateTimeToISO(value: string): string {
    const date = new Date(value);

    if (
        Number.isNaN(date.getTime()) ||
        toDateTimeLocal(value) !== value
    ) {
        throw new Error('Invalid date or time');
    }

    return date.toISOString();
}

export function hasEventStarted(
    eventDateTime: string,
    now: number = Date.now(),
): boolean {
    const start = new Date(eventDateTime).getTime();

    if (Number.isNaN(start)) {
        return true;
    }

    return start <= now;
}