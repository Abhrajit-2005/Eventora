export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
    id: number;
    userId: number;
    eventId: number;
    tickets: number;
    totalPricePaise: number;
    bookedAt: string;
    status: BookingStatus;
}

export type CreateBookingInput = Omit<
    Booking,
    'id' | 'status'
>;