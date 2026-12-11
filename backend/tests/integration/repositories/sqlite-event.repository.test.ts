import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from "vitest";

import type { DatabaseSync } from "node:sqlite";

import { openDatabase } from "../../../src/database/connection.js";
import { initializeDatabase } from "../../../src/database/initialize.js";
import { SqliteEventRepository } from "../../../src/repositories/sqlite-event.repository.ts";

import type { CreateEventInput } from "../../../src/models/event.model.js";

import { createTestDatabase } from "../../helpers/testDatabase.js";
import { DuplicateEventCodeError } from
    '../../../src/errors/duplicate-event-code.error.js';

describe("SqliteEventRepository", () => {
    let database: DatabaseSync;
    let repository: SqliteEventRepository;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const eventInput: CreateEventInput = {
        eventCode: "EVT001",
        name: "Rock Music Festival",
        venue: "Kolkata",
        category: "Music",
        eventDateTime: "2030-06-15T18:00:00.000Z",
        ticketPricePaise: 150000,
        seatsAvailable: 100,
        createdAt: "2030-01-01T10:00:00.000Z"
    };

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(testDatabase.databasePath);

        initializeDatabase(database);

        repository = new SqliteEventRepository(database);
    });

    afterEach(() => {
        database?.close();
        testDatabase?.cleanup();
    });

    describe("create", () => {
        it("should create an event with a generated ID", () => {
            const event = repository.create(eventInput);

            expect(event.id).toBeGreaterThan(0);

            expect(event).toEqual({
                id: expect.any(Number),
                ...eventInput,
                deletedAt: null
            });
        });

        it("should persist all event fields in the database", () => {
            const event = repository.create(eventInput);

            const row = database.prepare(`
                SELECT *
                FROM events
                WHERE id = ?
            `).get(event.id);

            expect(row).toMatchObject({
                id: event.id,
                event_code: eventInput.eventCode,
                name: eventInput.name,
                venue: eventInput.venue,
                category: eventInput.category,
                event_date_time: eventInput.eventDateTime,
                ticket_price_paise: eventInput.ticketPricePaise,
                seats_available: eventInput.seatsAvailable,
                created_at: eventInput.createdAt,
                deleted_at: null
            });
        });

        it("should reject duplicate event codes", () => {
            repository.create(eventInput);

            expect(() => {
                repository.create({
                    ...eventInput,
                    name: "Another Music Festival"
                });
            }).toThrow();
        });

        it("should generate distinct IDs for different events", () => {
            const first = repository.create(eventInput);

            const second = repository.create({
                ...eventInput,
                eventCode: "EVT002"
            });

            expect(first.id).not.toBe(second.id);
        });
    });

    describe("findById", () => {
        it("should return an event matching the given ID", () => {
            const created = repository.create(eventInput);

            const found = repository.findById(created.id);

            expect(found).toEqual(created);
        });

        it("should return null when the event ID does not exist", () => {
            const found = repository.findById(99999);

            expect(found).toBeNull();
        });
    });

    describe("findByCode", () => {
        it("should return an event matching the event code", () => {
            const created = repository.create(eventInput);

            const found = repository.findByCode("EVT001");

            expect(found).toEqual(created);
        });

        it("should return null when the event code does not exist", () => {
            const found = repository.findByCode("INVALID");

            expect(found).toBeNull();
        });
    });

    describe("findUpcoming", () => {
        const now = "2030-06-01T10:00:00.000Z";

        it("should return upcoming events", () => {
            const event = repository.create({
                ...eventInput,
                eventDateTime: "2030-06-15T18:00:00.000Z"
            });

            expect(repository.findUpcoming(now)).toEqual([event]);
        });

        it("should exclude past events", () => {
            repository.create({
                ...eventInput,
                eventCode: "PAST001",
                eventDateTime: "2030-05-31T18:00:00.000Z"
            });

            const upcoming = repository.create({
                ...eventInput,
                eventCode: "FUTURE001",
                eventDateTime: "2030-06-15T18:00:00.000Z"
            });

            expect(repository.findUpcoming(now)).toEqual([upcoming]);
        });

        it("should exclude soft-deleted events", () => {
            const deleted = repository.create({
                ...eventInput,
                eventCode: "DELETED001"
            });

            database.prepare(`
            UPDATE events
            SET deleted_at = ?
            WHERE id = ?
        `).run(now, deleted.id);

            const active = repository.create({
                ...eventInput,
                eventCode: "ACTIVE001"
            });

            expect(repository.findUpcoming(now)).toEqual([active]);
        });

        it("should include events occurring exactly at the given time", () => {
            const event = repository.create({
                ...eventInput,
                eventDateTime: now
            });

            expect(repository.findUpcoming(now)).toEqual([event]);
        });

        it("should return events in chronological order", () => {
            const third = repository.create({
                ...eventInput,
                eventCode: "EVT003",
                eventDateTime: "2030-06-30T18:00:00.000Z"
            });

            const first = repository.create({
                ...eventInput,
                eventCode: "EVT001",
                eventDateTime: "2030-06-10T18:00:00.000Z"
            });

            const second = repository.create({
                ...eventInput,
                eventCode: "EVT002",
                eventDateTime: "2030-06-20T18:00:00.000Z"
            });

            expect(repository.findUpcoming(now)).toEqual([
                first,
                second,
                third
            ]);
        });

        it("should return an empty array when no events exist", () => {
            expect(repository.findUpcoming(now)).toEqual([]);
        });

        it("should return an empty array when all events are in the past", () => {
            repository.create({
                ...eventInput,
                eventDateTime: "2030-05-01T18:00:00.000Z"
            });

            expect(repository.findUpcoming(now)).toEqual([]);
        });

        it("should include sold-out upcoming events", () => {
            const event = repository.create({
                ...eventInput,
                seatsAvailable: 0
            });

            expect(repository.findUpcoming(now)).toEqual([event]);
        });
    });

    describe("search", () => {
        const now = "2030-06-01T10:00:00.000Z";

        function seedEvents() {
            const tech = repository.create({
                ...eventInput,
                eventCode: "TECH001",
                name: "Tech Conference",
                venue: "Bengaluru",
                category: "Technology",
                eventDateTime: "2030-06-30T18:00:00.000Z",
                ticketPricePaise: 0
            });

            const rock = repository.create({
                ...eventInput,
                eventCode: "MUSIC001",
                name: "Rock Music Festival",
                venue: "Kolkata",
                category: "Music",
                eventDateTime: "2030-06-10T18:00:00.000Z",
                ticketPricePaise: 150000
            });

            const classical = repository.create({
                ...eventInput,
                eventCode: "MUSIC002",
                name: "Classical Music Night",
                venue: "New Town, Kolkata",
                category: "Music",
                eventDateTime: "2030-06-20T18:00:00.000Z",
                ticketPricePaise: 250000
            });

            return { rock, classical, tech };
        }

        it("should search events by partial name", () => {
            const { rock, classical } = seedEvents();

            expect(
                repository.search({ name: "Music" }, now)
            ).toEqual([rock, classical]);
        });

        it("should search event names case-insensitively", () => {
            const { rock } = seedEvents();

            expect(
                repository.search({ name: "rOcK" }, now)
            ).toEqual([rock]);
        });

        it("should search events by partial venue", () => {
            const { rock, classical } = seedEvents();

            expect(
                repository.search({ venue: "kolkata" }, now)
            ).toEqual([rock, classical]);
        });

        it("should filter events by category case-insensitively", () => {
            const { rock, classical } = seedEvents();

            expect(
                repository.search({ category: "music" }, now)
            ).toEqual([rock, classical]);
        });

        it("should require an exact category match", () => {
            seedEvents();

            expect(
                repository.search({ category: "mus" }, now)
            ).toEqual([]);
        });

        it("should filter events by an inclusive start date", () => {
            const { classical, tech } = seedEvents();

            expect(
                repository.search({
                    startDate: "2030-06-20T18:00:00.000Z"
                }, now)
            ).toEqual([classical, tech]);
        });

        it("should filter events by an inclusive end date", () => {
            const { rock, classical } = seedEvents();

            expect(
                repository.search({
                    endDate: "2030-06-20T18:00:00.000Z"
                }, now)
            ).toEqual([rock, classical]);
        });

        it("should filter events within a date range", () => {
            const { classical } = seedEvents();

            expect(
                repository.search({
                    startDate: "2030-06-15T00:00:00.000Z",
                    endDate: "2030-06-25T23:59:59.999Z"
                }, now)
            ).toEqual([classical]);
        });

        it("should filter events by inclusive minimum price", () => {
            const { rock, classical } = seedEvents();

            expect(
                repository.search({
                    minPricePaise: 150000
                }, now)
            ).toEqual([rock, classical]);
        });

        it("should filter events by inclusive maximum price", () => {
            const { rock, tech } = seedEvents();

            expect(
                repository.search({
                    maxPricePaise: 150000
                }, now)
            ).toEqual([rock, tech]);
        });

        it("should filter events within a price range", () => {
            const { classical } = seedEvents();

            expect(
                repository.search({
                    minPricePaise: 200000,
                    maxPricePaise: 300000
                }, now)
            ).toEqual([classical]);
        });

        it("should support zero as a maximum price", () => {
            const { tech } = seedEvents();

            expect(
                repository.search({
                    maxPricePaise: 0
                }, now)
            ).toEqual([tech]);
        });

        it("should combine multiple search filters using AND", () => {
            const { rock } = seedEvents();

            expect(
                repository.search({
                    name: "Music",
                    venue: "Kolkata",
                    category: "Music",
                    startDate: "2030-06-10T18:00:00.000Z",
                    endDate: "2030-06-20T18:00:00.000Z",
                    minPricePaise: 100000,
                    maxPricePaise: 200000
                }, now)
            ).toEqual([rock]);
        });

        it("should return all upcoming events when filters are empty", () => {
            const { rock, classical, tech } = seedEvents();

            expect(
                repository.search({}, now)
            ).toEqual([rock, classical, tech]);
        });

        it("should exclude past events even when filters match", () => {
            const { rock, classical } = seedEvents();

            repository.create({
                ...eventInput,
                eventCode: "PAST001",
                name: "Past Music Festival",
                eventDateTime: "2030-05-01T18:00:00.000Z"
            });

            expect(
                repository.search({ name: "Music" }, now)
            ).toEqual([rock, classical]);
        });

        it("should exclude soft-deleted events", () => {
            const { rock, classical } = seedEvents();

            const deleted = repository.create({
                ...eventInput,
                eventCode: "DELETED001",
                name: "Deleted Music Festival"
            });

            database.prepare(`
            UPDATE events
            SET deleted_at = ?
            WHERE id = ?
        `).run(now, deleted.id);

            expect(
                repository.search({ name: "Music" }, now)
            ).toEqual([rock, classical]);
        });

        it("should return matching sold-out events", () => {
            const event = repository.create({
                ...eventInput,
                name: "Sold Out Concert",
                seatsAvailable: 0
            });

            expect(
                repository.search({ name: "Concert" }, now)
            ).toEqual([event]);
        });

        it("should return events in chronological order", () => {
            const { rock, classical, tech } = seedEvents();

            const results = repository.search({}, now);

            expect(results.map(event => event.id)).toEqual([
                rock.id,
                classical.id,
                tech.id
            ]);
        });

        it("should return an empty array when no events match", () => {
            seedEvents();

            expect(
                repository.search({ name: "Nonexistent" }, now)
            ).toEqual([]);
        });

        it("should safely handle SQL injection attempts", () => {
            seedEvents();

            expect(
                repository.search({
                    name: "' OR 1=1 --"
                }, now)
            ).toEqual([]);

            expect(repository.findUpcoming(now)).toHaveLength(3);
        });
    });

    describe("update", () => {
        it("should update all permitted event fields", () => {
            const event = repository.create(eventInput);

            const changes = {
                eventCode: "UPDATED001",
                name: "Updated Music Festival",
                venue: "Mumbai",
                category: "Entertainment",
                eventDateTime: "2030-07-15T18:00:00.000Z",
                ticketPricePaise: 200000
            };

            const updated = repository.update(event.id, changes);

            expect(updated).toEqual({
                ...event,
                ...changes
            });

            expect(repository.findById(event.id)).toEqual({
                ...event,
                ...changes
            });
        });

        it("should support partial event updates", () => {
            const event = repository.create(eventInput);

            const updated = repository.update(event.id, {
                name: "New Event Name"
            });

            expect(updated).toEqual({
                ...event,
                name: "New Event Name"
            });
        });

        it("should return the unchanged event for empty input", () => {
            const event = repository.create(eventInput);

            expect(
                repository.update(event.id, {})
            ).toEqual(event);
        });

        it("should return null for a nonexistent event", () => {
            expect(
                repository.update(99999, {
                    name: "Updated Event"
                })
            ).toBeNull();
        });

        it("should not update a soft-deleted event", () => {
            const event = repository.create(eventInput);
            const deletedAt = "2030-06-01T10:00:00.000Z";

            database.prepare(`
            UPDATE events
            SET deleted_at = ?
            WHERE id = ?
        `).run(deletedAt, event.id);

            expect(
                repository.update(event.id, {
                    name: "Modified Deleted Event"
                })
            ).toBeNull();

            expect(repository.findById(event.id)).toEqual({
                ...event,
                deletedAt
            });
        });

        it("should reject duplicate event codes during updates", () => {
            repository.create(eventInput);

            const second = repository.create({
                ...eventInput,
                eventCode: "EVT002"
            });

            expect(() => {
                repository.update(second.id, {
                    eventCode: eventInput.eventCode
                });
            }).toThrow();

            expect(
                repository.findById(second.id)
            ).toEqual(second);
        });

        it("should allow updating an event code to its existing value", () => {
            const event = repository.create(eventInput);

            expect(
                repository.update(event.id, {
                    eventCode: event.eventCode
                })
            ).toEqual(event);
        });

        it("should support updating the ticket price to zero", () => {
            const event = repository.create(eventInput);

            const updated = repository.update(event.id, {
                ticketPricePaise: 0
            });

            expect(updated?.ticketPricePaise).toBe(0);
        });

        it("should preserve immutable fields during updates", () => {
            const event = repository.create(eventInput);

            const changes = {
                name: "Updated Event",
                id: 99999,
                seatsAvailable: 999,
                createdAt: "2040-01-01T00:00:00.000Z",
                deletedAt: "2030-06-01T10:00:00.000Z"
            };

            const updated = repository.update(event.id, changes);

            expect(updated).toEqual({
                ...event,
                name: "Updated Event"
            });

            expect(repository.findById(event.id)).toEqual({
                ...event,
                name: "Updated Event"
            });
        });

        it("should persist the updated event code", () => {
            const event = repository.create(eventInput);

            repository.update(event.id, {
                eventCode: "NEW001"
            });

            expect(
                repository.findByCode(eventInput.eventCode)
            ).toBeNull();

            expect(
                repository.findByCode("NEW001")
            ).toEqual({
                ...event,
                eventCode: "NEW001"
            });
        });

        it("should persist updated fields directly in the database", () => {
            const event = repository.create(eventInput);

            repository.update(event.id, {
                name: "Updated Festival",
                ticketPricePaise: 50000
            });

            const row = database.prepare(`
            SELECT name, ticket_price_paise
            FROM events
            WHERE id = ?
        `).get(event.id);

            expect(row).toMatchObject({
                name: "Updated Festival",
                ticket_price_paise: 50000
            });
        });
    });

    describe("softDelete", () => {
        const deletedAt = "2030-06-01T10:00:00.000Z";

        it("should successfully soft-delete an existing event", () => {
            const event = repository.create(eventInput);

            expect(
                repository.softDelete(event.id, deletedAt)
            ).toBe(true);
        });

        it("should persist the deletion timestamp", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            const row = database.prepare(`
            SELECT deleted_at
            FROM events
            WHERE id = ?
        `).get(event.id);

            expect(row).toMatchObject({
                deleted_at: deletedAt
            });
        });

        it("should preserve the original event record", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(repository.findById(event.id)).toEqual({
                ...event,
                deletedAt
            });
        });

        it("should allow internal lookup of deleted events by code", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(
                repository.findByCode(event.eventCode)
            ).toEqual({
                ...event,
                deletedAt
            });
        });

        it("should return false when deleting a nonexistent event", () => {
            expect(
                repository.softDelete(99999, deletedAt)
            ).toBe(false);
        });

        it("should return false when deleting an already deleted event", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(
                repository.softDelete(
                    event.id,
                    "2030-06-02T10:00:00.000Z"
                )
            ).toBe(false);
        });

        it("should preserve the original deletion timestamp", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            repository.softDelete(
                event.id,
                "2030-06-02T10:00:00.000Z"
            );

            expect(
                repository.findById(event.id)?.deletedAt
            ).toBe(deletedAt);
        });

        it("should exclude deleted events from upcoming events", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(
                repository.findUpcoming(deletedAt)
            ).toEqual([]);
        });

        it("should exclude deleted events from search results", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(
                repository.search({
                    category: event.category
                }, deletedAt)
            ).toEqual([]);
        });

        it("should retain unique event code constraints after deletion", () => {
            const event = repository.create(eventInput);

            repository.softDelete(event.id, deletedAt);

            expect(() => {
                repository.create(eventInput);
            }).toThrow();
        });
    });

    describe("increaseAvailableSeats", () => {
        it("should increase the available seats of an event", () => {
            const event = repository.create(eventInput);

            const result = repository.increaseAvailableSeats(
                event.id,
                20
            );

            expect(result).toBe(true);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(120);
        });

        it("should increase seats for a sold-out event", () => {
            const event = repository.create({
                ...eventInput,
                seatsAvailable: 0
            });

            expect(
                repository.increaseAvailableSeats(event.id, 10)
            ).toBe(true);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(10);
        });

        it("should return false for a nonexistent event", () => {
            expect(
                repository.increaseAvailableSeats(99999, 10)
            ).toBe(false);
        });

        it("should not increase seats for a soft-deleted event", () => {
            const event = repository.create(eventInput);

            repository.softDelete(
                event.id,
                "2030-06-01T10:00:00.000Z"
            );

            expect(
                repository.increaseAvailableSeats(event.id, 10)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(event.seatsAvailable);
        });

        it("should support consecutive seat increments", () => {
            const event = repository.create(eventInput);

            expect(
                repository.increaseAvailableSeats(event.id, 10)
            ).toBe(true);

            expect(
                repository.increaseAvailableSeats(event.id, 20)
            ).toBe(true);

            const row = database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(event.id);

            expect(row).toMatchObject({
                seats_available: 130
            });
        });

        it.each([
            0,
            -10,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])("should reject invalid seat increment %s", (seats) => {
            const event = repository.create(eventInput);

            expect(
                repository.increaseAvailableSeats(event.id, seats)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(event.seatsAvailable);
        });

        it("should prevent seat availability from exceeding safe integer limits", () => {
            const event = repository.create(eventInput);

            expect(
                repository.increaseAvailableSeats(
                    event.id,
                    Number.MAX_SAFE_INTEGER
                )
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(event.seatsAvailable);
        });
    });

    describe("decreaseAvailableSeats", () => {
        it("should decrease the available seats of an event", () => {
            const event = repository.create(eventInput);

            const result = repository.decreaseAvailableSeats(
                event.id,
                20
            );

            expect(result).toBe(true);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(80);
        });

        it("should allow booking all remaining seats", () => {
            const event = repository.create(eventInput);

            expect(
                repository.decreaseAvailableSeats(
                    event.id,
                    event.seatsAvailable
                )
            ).toBe(true);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(0);
        });

        it("should reject requests exceeding available seats", () => {
            const event = repository.create({
                ...eventInput,
                seatsAvailable: 5
            });

            expect(
                repository.decreaseAvailableSeats(event.id, 6)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(5);
        });

        it("should reject seat deductions for sold-out events", () => {
            const event = repository.create({
                ...eventInput,
                seatsAvailable: 0
            });

            expect(
                repository.decreaseAvailableSeats(event.id, 1)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(0);
        });

        it("should return false for a nonexistent event", () => {
            expect(
                repository.decreaseAvailableSeats(99999, 10)
            ).toBe(false);
        });

        it("should not decrease seats for a soft-deleted event", () => {
            const event = repository.create(eventInput);

            repository.softDelete(
                event.id,
                "2030-06-01T10:00:00.000Z"
            );

            expect(
                repository.decreaseAvailableSeats(event.id, 10)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(event.seatsAvailable);
        });

        it("should prevent overbooking across consecutive requests", () => {
            const event = repository.create({
                ...eventInput,
                seatsAvailable: 5
            });

            expect(
                repository.decreaseAvailableSeats(event.id, 3)
            ).toBe(true);

            expect(
                repository.decreaseAvailableSeats(event.id, 3)
            ).toBe(false);

            const row = database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(event.id);

            expect(row).toMatchObject({
                seats_available: 2
            });
        });

        it.each([
            0,
            -10,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])("should reject invalid seat decrement %s", (seats) => {
            const event = repository.create(eventInput);

            expect(
                repository.decreaseAvailableSeats(event.id, seats)
            ).toBe(false);

            expect(
                repository.findById(event.id)?.seatsAvailable
            ).toBe(event.seatsAvailable);
        });

        it("should not modify the inventory of unrelated events", () => {
            const first = repository.create(eventInput);

            const second = repository.create({
                ...eventInput,
                eventCode: "EVT002"
            });

            expect(
                repository.decreaseAvailableSeats(first.id, 20)
            ).toBe(true);

            expect(
                repository.findById(first.id)?.seatsAvailable
            ).toBe(80);

            expect(
                repository.findById(second.id)?.seatsAvailable
            ).toBe(100);
        });
    });

    describe('Database-level duplicate event code handling', () => {
        it('should throw DuplicateEventCodeError when creating a duplicate event', () => {
            const originalEvent = repository.create(eventInput);

            expect(() => {
                repository.create({
                    ...eventInput,
                    name: 'Another Music Festival'
                });
            }).toThrow(DuplicateEventCodeError);

            expect(
                repository.findByCode(eventInput.eventCode)
            ).toEqual(originalEvent);
        });

        it('should throw DuplicateEventCodeError when updating to an existing code', () => {
            const first = repository.create(eventInput);

            const second = repository.create({
                ...eventInput,
                eventCode: 'EVT002',
                name: 'Tech Conference'
            });

            expect(() => {
                repository.update(second.id, {
                    eventCode: first.eventCode
                });
            }).toThrow(DuplicateEventCodeError);

            expect(
                repository.findById(first.id)
            ).toEqual(first);

            expect(
                repository.findById(second.id)
            ).toEqual(second);
        });

        it('should preserve uniqueness for soft-deleted events', () => {
            const event = repository.create(eventInput);

            repository.softDelete(
                event.id,
                '2030-06-01T10:00:00.000Z'
            );

            expect(() => {
                repository.create({
                    ...eventInput,
                    name: 'New Music Festival'
                });
            }).toThrow(DuplicateEventCodeError);
        });

        it('should not translate unrelated constraint violations into duplicate code errors', () => {
            const invalidInput = {
                ...eventInput,
                name: null as unknown as string
            };

            let capturedError: unknown;

            try {
                repository.create(invalidInput);
            } catch (error) {
                capturedError = error;
            }

            expect(capturedError).toBeInstanceOf(Error);

            expect(capturedError)
                .not.toBeInstanceOf(DuplicateEventCodeError);

            expect(
                repository.findByCode(eventInput.eventCode)
            ).toBeNull();
        });
    });
});