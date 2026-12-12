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