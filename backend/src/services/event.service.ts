import type {
    Event,
    CreateEventInput,
    EventSearchFilters
} from '../models/event.model.js';

import type {
    EventRepository
} from '../interfaces/event.repository.js';

import { AppError } from '../errors/app.error.js';

export type CreateEventRequest = Omit<
    CreateEventInput,
    'createdAt'
>;

export class EventService {
    constructor(
        private readonly eventRepository: EventRepository
    ) { }

    create(input: CreateEventRequest): Event {
        this.validateRequiredField(
            input.eventCode,
            'Event code'
        );

        this.validateRequiredField(
            input.name,
            'Event name'
        );

        this.validateRequiredField(
            input.venue,
            'Venue'
        );

        this.validateRequiredField(
            input.category,
            'Category'
        );

        const eventDateTime = this.normalizeDate(
            input.eventDateTime
        );

        this.validateNonNegativeInteger(
            input.ticketPricePaise,
            'Ticket price'
        );

        this.validateNonNegativeInteger(
            input.seatsAvailable,
            'Available seats'
        );

        const existingEvent =
            this.eventRepository.findByCode(input.eventCode);

        if (existingEvent) {
            throw new AppError(
                409,
                'DUPLICATE_EVENT_CODE',
                'An event with this code already exists'
            );
        }

        return this.eventRepository.create({
            eventCode: input.eventCode,
            name: input.name,
            venue: input.venue,
            category: input.category,
            eventDateTime,
            ticketPricePaise: input.ticketPricePaise,
            seatsAvailable: input.seatsAvailable,
            createdAt: new Date().toISOString()
        });
    }

    findUpcoming(): Event[] {
        throw new Error('Method not implemented');
    }

    findById(_id: number): Event {
        throw new Error('Method not implemented');
    }

    search(_filters: EventSearchFilters): Event[] {
        throw new Error('Method not implemented');
    }

    private validateRequiredField(
        value: string,
        field: string
    ): void {
        if (
            typeof value !== 'string' ||
            value.trim().length === 0
        ) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                `${field} is required`
            );
        }
    }

    private validateNonNegativeInteger(
        value: number,
        field: string
    ): void {
        if (
            !Number.isSafeInteger(value) ||
            value < 0
        ) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                `${field} must be a non-negative integer`
            );
        }
    }

    private normalizeDate(value: string): string {
        if (
            typeof value !== 'string' ||
            value.trim().length === 0
        ) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                'Invalid event date and time'
            );
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                'Invalid event date and time'
            );
        }

        return date.toISOString();
    }
}