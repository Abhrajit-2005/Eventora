export function getTokenExpiry(
    token: string,
): number | null {
    try {
        const parts = token.split('.');

        if (
            parts.length !== 3 ||
            parts.some((part) => !part)
        ) {
            return null;
        }

        const base64 = parts[1]
            .replace(/-/g, '+')
            .replace(/_/g, '/');

        const decoded = Uint8Array.from(
            atob(base64),
            (char) => char.charCodeAt(0),
        );

        const payload = JSON.parse(
            new TextDecoder().decode(decoded),
        );

        if (
            typeof payload.exp !== 'number' ||
            !Number.isSafeInteger(payload.exp) ||
            payload.exp <= 0
        ) {
            return null;
        }

        const expiry = payload.exp * 1000;

        return Number.isSafeInteger(expiry)
            ? expiry
            : null;
    } catch {
        return null;
    }
}

export function isTokenExpired(
    token: string,
    now: number = Date.now(),
): boolean {
    const expiry = getTokenExpiry(token);

    return expiry === null || expiry <= now;
}