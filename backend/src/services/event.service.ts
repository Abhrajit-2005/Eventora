import type {
    Event,
    CreateEventInput,
    EventSearchFilters,
    UpdateEventInput
} from '../models/event.model.js';

import type {
    EventRepository
} from '../interfaces/event.repository.js';

import { AppError } from '../errors/app.error.js';
import { DuplicateEventCodeError } from
    '../errors/duplicate-event-code.error.js';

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

        this.validateRequiredField(input.name, 'Name');

        this.validateRequiredField(input.venue, 'Venue');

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
            this.eventRepository.findByCode(
                input.eventCode
            );

        if (existingEvent) {
            throw new AppError(
                409,
                'DUPLICATE_EVENT_CODE',
                'An event with this code already exists'
            );
        }

        return this.executeWithConflictHandling(() =>
            this.eventRepository.create({
                eventCode: input.eventCode,
                name: input.name,
                venue: input.venue,
                category: input.category,
                eventDateTime,
                ticketPricePaise: input.ticketPricePaise,
                seatsAvailable: input.seatsAvailable,
                createdAt: new Date().toISOString()
            })
        );
    }

    findUpcoming(): Event[] {
        return this.eventRepository.findUpcoming(
            new Date().toISOString()
        );
    }

    findById(id: number): Event {
        this.validateEventId(id);

        const event = this.eventRepository.findById(id);

        if (!event || event.deletedAt !== null) {
            throw new AppError(
                404,
                'EVENT_NOT_FOUND',
                'Event not found'
            );
        }

        return event;
    }

    search(filters: EventSearchFilters): Event[] {
        const normalized: EventSearchFilters = {};

        if (filters.name !== undefined) {
            this.validateRequiredField(
                filters.name,
                'Event name'
            );

            normalized.name = filters.name;
        }

        if (filters.venue !== undefined) {
            this.validateRequiredField(
                filters.venue,
                'Venue'
            );

            normalized.venue = filters.venue;
        }

        if (filters.category !== undefined) {
            this.validateRequiredField(
                filters.category,
                'Category'
            );

            normalized.category = filters.category;
        }

        if (filters.startDate !== undefined) {
            normalized.startDate = this.normalizeDate(
                filters.startDate
            );
        }

        if (filters.endDate !== undefined) {
            normalized.endDate = this.normalizeDate(
                filters.endDate
            );
        }

        if (
            normalized.startDate !== undefined &&
            normalized.endDate !== undefined &&
            Date.parse(normalized.startDate) >
            Date.parse(normalized.endDate)
        ) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                'Start date must not be after end date'
            );
        }

        if (filters.minPricePaise !== undefined) {
            this.validateNonNegativeInteger(
                filters.minPricePaise,
                'Minimum price'
            );

            normalized.minPricePaise =
                filters.minPricePaise;
        }

        if (filters.maxPricePaise !== undefined) {
            this.validateNonNegativeInteger(
                filters.maxPricePaise,
                'Maximum price'
            );

            normalized.maxPricePaise =
                filters.maxPricePaise;
        }

        if (
            normalized.minPricePaise !== undefined &&
            normalized.maxPricePaise !== undefined &&
            normalized.minPricePaise >
            normalized.maxPricePaise
        ) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                'Minimum price must not exceed maximum price'
            );
        }

        return this.eventRepository.search(
            normalized,
            new Date().toISOString()
        );
    }

    update(
        id: number,
        input: UpdateEventInput
    ): Event {
        const event = this.findById(id);

        const changes: UpdateEventInput = {};

        if (input.eventCode !== undefined) {
            this.validateRequiredField(
                input.eventCode,
                'Event code'
            );

            changes.eventCode = input.eventCode;
        }

        if (input.name !== undefined) {
            this.validateRequiredField(
                input.name,
                'Event name'
            );

            changes.name = input.name;
        }

        if (input.venue !== undefined) {
            this.validateRequiredField(
                input.venue,
                'Venue'
            );

            changes.venue = input.venue;
        }

        if (input.category !== undefined) {
            this.validateRequiredField(
                input.category,
                'Category'
            );

            changes.category = input.category;
        }

        if (input.eventDateTime !== undefined) {
            changes.eventDateTime = this.normalizeDate(
                input.eventDateTime
            );
        }

        if (input.ticketPricePaise !== undefined) {
            this.validateNonNegativeInteger(
                input.ticketPricePaise,
                'Ticket price'
            );

            changes.ticketPricePaise =
                input.ticketPricePaise;
        }

        if (Object.keys(changes).length === 0) {
            return event;
        }

        if (
            changes.eventCode !== undefined &&
            changes.eventCode !== event.eventCode
        ) {
            const existingEvent =
                this.eventRepository.findByCode(
                    changes.eventCode
                );

            if (existingEvent && existingEvent.id !== id) {
                throw new AppError(
                    409,
                    'DUPLICATE_EVENT_CODE',
                    'An event with this code already exists'
                );
            }
        }

        const updatedEvent =
            this.executeWithConflictHandling(() =>
                this.eventRepository.update(id, changes)
            );

        if (!updatedEvent) {
            throw new AppError(
                404,
                'EVENT_NOT_FOUND',
                'Event not found'
            );
        }

        return updatedEvent;
    }

    delete(id: number): void {
        this.findById(id);

        const deleted = this.eventRepository.softDelete(
            id,
            new Date().toISOString()
        );

        if (!deleted) {
            throw new AppError(
                404,
                'EVENT_NOT_FOUND',
                'Event not found'
            );
        }
    }

    private validateEventId(id: number): void {
        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new AppError(
                400,
                'VALIDATION_ERROR',
                'Event ID must be a positive integer'
            );
        }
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

    private executeWithConflictHandling<T>(
        operation: () => T
    ): T {
        try {
            return operation();
        } catch (error) {
            if (error instanceof DuplicateEventCodeError) {
                throw new AppError(
                    409,
                    'DUPLICATE_EVENT_CODE',
                    'An event with this code already exists'
                );
            }

            throw error;
        }
    }
}