const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

export function formatCurrency(paise: number): string {
    if (!Number.isSafeInteger(paise) || paise < 0) {
        throw new Error('Invalid monetary amount');
    }

    const amount = BigInt(paise);
    const rupees = amount / 100n;
    const fraction = (amount % 100n)
        .toString()
        .padStart(2, '0');

    return formatter
        .formatToParts(rupees)
        .map((part) =>
            part.type === 'fraction'
                ? fraction
                : part.value,
        )
        .join('');
}

export function rupeesToPaise(value: string): number {
    const input = value.trim();

    if (!/^\d+(\.\d{1,2})?$/.test(input)) {
        throw new Error('Enter a valid price with up to two decimal places');
    }

    const [whole, fraction = ''] = input.split('.');

    const paise =
        BigInt(whole) * 100n +
        BigInt(fraction.padEnd(2, '0'));

    if (paise > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error('Price exceeds the supported limit');
    }

    return Number(paise);
}

export function paiseToRupees(paise: number): string {
    if (!Number.isSafeInteger(paise) || paise < 0) {
        throw new Error('Invalid monetary amount');
    }

    const amount = BigInt(paise);

    const whole = amount / 100n;
    const fraction = (amount % 100n)
        .toString()
        .padStart(2, '0');

    return `${whole}.${fraction}`;
}

export function calculateTotalPrice(
    pricePaise: number,
    tickets: number,
): number {
    if (
        !Number.isSafeInteger(pricePaise) ||
        pricePaise < 0
    ) {
        throw new Error('Invalid ticket price');
    }

    if (
        !Number.isSafeInteger(tickets) ||
        tickets < 1
    ) {
        throw new Error('Invalid ticket quantity');
    }

    const total = pricePaise * tickets;

    if (!Number.isSafeInteger(total)) {
        throw new Error('Total price exceeds the supported limit');
    }

    return total;
}