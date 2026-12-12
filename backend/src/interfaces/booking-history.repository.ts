import type {
    BookingDetails,
} from '../models/booking.model.js';

export interface BookingHistoryRepository {
    findDetailsByUserId(userId: number): BookingDetails[];
}