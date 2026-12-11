export interface Event {
    id: number;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDateTime: string;
    ticketPricePaise: number;
    seatsAvailable: number;
    createdAt: string;
    deletedAt: string | null;
}

export type CreateEventInput = Omit<
    Event,
    'id' | 'deletedAt'
>;

export type UpdateEventInput = Partial<
    Pick<
        Event,
        | 'eventCode'
        | 'name'
        | 'venue'
        | 'category'
        | 'eventDateTime'
        | 'ticketPricePaise'
    >
>;

export interface EventSearchFilters {
    name?: string;
    venue?: string;
    category?: string;
    startDate?: string;
    endDate?: string;
    minPricePaise?: number;
    maxPricePaise?: number;
}