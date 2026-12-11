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
});