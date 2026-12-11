import type {
    Event,
    CreateEventInput
} from '../models/event.model.js';

import type {
    EventRepository
} from '../interfaces/event.repository.js';

export type CreateEventRequest = Omit<
    CreateEventInput,
    'createdAt'
>;

export class EventService {
    constructor(
        private readonly eventRepository: EventRepository
    ) { }

    create(_input: CreateEventRequest): Event {
        throw new Error('Method not implemented');
    }
}