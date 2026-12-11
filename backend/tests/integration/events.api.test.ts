import request from 'supertest';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { createApplication } from
    '../../src/bootstrap.js';

import { createTestDatabase } from
    '../helpers/testDatabase.js';

describe('Events API - End-to-End', () => {
    let context: ReturnType<typeof createApplication>;

    let testDatabase:
        ReturnType<typeof createTestDatabase>;

    let adminToken: string;
    let customerToken: string;

    const eventInput = {
        eventCode: 'EVT001',
        name: 'Rock Music Festival',
        venue: 'Kolkata',
        category: 'Music',
        eventDateTime: '2099-06-15T18:00:00.000Z',
        ticketPricePaise: 150000,
        seatsAvailable: 100
    };

    async function createUserAndLogin(
        name: string,
        email: string,
        role: 'admin' | 'customer'
    ): Promise<string> {
        const password = 'SecurePass123';

        const registration = await request(context.app)
            .post('/api/auth/register')
            .send({ name, email, password });

        expect(registration.status).toBe(201);

        // Test fixture only: provision the administrator
        // directly inside the isolated test database.
        if (role === 'admin') {
            const result = context.database.prepare(`
                UPDATE users
                SET role = 'admin'
                WHERE id = ?
            `).run(registration.body.user.id);

            expect(result.changes).toBe(1);
        }

        const login = await request(context.app)
            .post('/api/auth/login')
            .send({ email, password });

        expect(login.status).toBe(200);
        expect(login.body.user.role).toBe(role);
        expect(typeof login.body.token).toBe('string');

        return login.body.token;
    }

    beforeEach(async () => {
        vi.stubEnv(
            'JWT_SECRET',
            'test-only-jwt-secret-at-least-32-bytes-long'
        );

        vi.stubEnv('JWT_EXPIRES_IN', '2h');
        vi.stubEnv('BCRYPT_SALT_ROUNDS', '4');

        testDatabase = createTestDatabase();

        context = createApplication(
            testDatabase.databasePath
        );

        adminToken = await createUserAndLogin(
            'Test Admin',
            'admin@example.com',
            'admin'
        );

        customerToken = await createUserAndLogin(
            'Test Customer',
            'customer@example.com',
            'customer'
        );
    });

    afterEach(() => {
        try {
            context?.database.close();
        } finally {
            try {
                testDatabase?.cleanup();
            } finally {
                vi.unstubAllEnvs();
            }
        }
    });

    function createEvent(
        overrides: Partial<typeof eventInput> = {}
    ) {
        return request(context.app)
            .post('/api/events')
            .set(
                'Authorization',
                `Bearer ${adminToken}`
            )
            .send({
                ...eventInput,
                ...overrides
            });
    }

    function getEvents() {
        return request(context.app)
            .get('/api/events')
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            );
    }

    function updateEvent(
        id: number,
        changes: Record<string, unknown>
    ) {
        return request(context.app)
            .put(`/api/events/${id}`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`
            )
            .send(changes);
    }

    function deleteEvent(id: number) {
        return request(context.app)
            .delete(`/api/events/${id}`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`
            );
    }

    it('should create and persist an event', async () => {
        const response = await createEvent();

        expect(response.status).toBe(201);

        expect(response.body.event).toMatchObject(
            eventInput
        );

        const row = context.database.prepare(`
            SELECT *
            FROM events
            WHERE id = ?
        `).get(response.body.event.id);

        expect(row).toMatchObject({
            event_code: 'EVT001',
            name: 'Rock Music Festival',
            ticket_price_paise: 150000,
            seats_available: 100,
            deleted_at: null
        });

        const events = await getEvents();

        expect(events.status).toBe(200);

        expect(events.body.events).toEqual([
            response.body.event
        ]);
    });

    it('should reject duplicate event creation', async () => {
        expect((await createEvent()).status).toBe(201);

        const duplicate = await createEvent();

        expect(duplicate.status).toBe(409);

        expect(duplicate.body.error.code)
            .toBe('DUPLICATE_EVENT_CODE');

        const events = await getEvents();

        expect(events.body.events).toHaveLength(1);
    });

    it('should prevent unauthorized event modifications', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        const id = created.body.event.id;

        const creation = await request(context.app)
            .post('/api/events')
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            )
            .send({
                ...eventInput,
                eventCode: 'EVT002'
            });

        const update = await request(context.app)
            .put(`/api/events/${id}`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            )
            .send({ name: 'Unauthorized Update' });

        const deletion = await request(context.app)
            .delete(`/api/events/${id}`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            );

        expect(creation.status).toBe(403);
        expect(update.status).toBe(403);
        expect(deletion.status).toBe(403);

        const events = await getEvents();

        expect(events.body.events).toEqual([
            created.body.event
        ]);
    });

    it('should reject unauthenticated event requests', async () => {
        const response = await request(context.app)
            .get('/api/events');

        expect(response.status).toBe(401);
    });

    it('should exclude past events from upcoming results', async () => {
        const upcoming = await createEvent();

        const past = await createEvent({
            eventCode: 'EVT002',
            eventDateTime: '2000-01-01T10:00:00.000Z'
        });

        expect(upcoming.status).toBe(201);
        expect(past.status).toBe(201);

        const response = await getEvents();

        expect(response.status).toBe(200);

        expect(response.body.events).toEqual([
            upcoming.body.event
        ]);
    });

    it('should search using combined event filters', async () => {
        const music = await createEvent();

        expect(music.status).toBe(201);

        const tech = await createEvent({
            eventCode: 'EVT002',
            name: 'Tech Conference',
            category: 'Technology',
            venue: 'Mumbai',
            ticketPricePaise: 300000
        });

        expect(tech.status).toBe(201);

        const response = await request(context.app)
            .get('/api/events/search')
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            )
            .query({
                name: 'rock',
                venue: 'kolkata',
                category: 'music',
                minPricePaise: '100000',
                maxPricePaise: '200000',
                startDate: '2099-06-01',
                endDate: '2099-06-30'
            });

        expect(response.status).toBe(200);

        expect(response.body.events).toEqual([
            music.body.event
        ]);
    });

    it('should reject invalid search price ranges', async () => {
        const response = await request(context.app)
            .get('/api/events/search')
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            )
            .query({
                minPricePaise: '200000',
                maxPricePaise: '100000'
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code)
            .toBe('VALIDATION_ERROR');
    });

    it('should update permitted event details', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        const response = await updateEvent(
            created.body.event.id,
            {
                name: 'Updated Music Festival',
                ticketPricePaise: 200000
            }
        );

        expect(response.status).toBe(200);

        expect(response.body.event).toMatchObject({
            name: 'Updated Music Festival',
            ticketPricePaise: 200000,
            seatsAvailable: 100
        });

        const events = await getEvents();

        expect(events.body.events).toEqual([
            response.body.event
        ]);
    });

    it('should reject conflicting event code updates', async () => {
        const first = await createEvent();

        const second = await createEvent({
            eventCode: 'EVT002'
        });

        expect(first.status).toBe(201);
        expect(second.status).toBe(201);

        const response = await updateEvent(
            second.body.event.id,
            { eventCode: 'EVT001' }
        );

        expect(response.status).toBe(409);

        expect(response.body.error.code)
            .toBe('DUPLICATE_EVENT_CODE');

        const row = context.database.prepare(`
            SELECT event_code
            FROM events
            WHERE id = ?
        `).get(second.body.event.id);

        expect(row).toMatchObject({
            event_code: 'EVT002'
        });
    });

    it('should reject direct modification of available seats', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        const response = await updateEvent(
            created.body.event.id,
            { seatsAvailable: 500 }
        );

        expect(response.status).toBe(400);

        const events = await getEvents();

        expect(events.body.events[0].seatsAvailable)
            .toBe(100);
    });

    it('should soft-delete events and hide them from search', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        const id = created.body.event.id;

        const deletion = await deleteEvent(id);

        expect(deletion.status).toBe(204);

        const row = context.database.prepare(`
            SELECT deleted_at
            FROM events
            WHERE id = ?
        `).get(id);

        expect(row).toMatchObject({
            deleted_at: expect.any(String)
        });

        const events = await getEvents();

        expect(events.body.events).toEqual([]);

        const search = await request(context.app)
            .get('/api/events/search?name=Rock')
            .set(
                'Authorization',
                `Bearer ${customerToken}`
            );

        expect(search.status).toBe(200);
        expect(search.body.events).toEqual([]);
    });

    it('should reject modifications to deleted events', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        const id = created.body.event.id;

        expect((await deleteEvent(id)).status)
            .toBe(204);

        const update = await updateEvent(id, {
            name: 'Deleted Event Update'
        });

        const deletion = await deleteEvent(id);

        expect(update.status).toBe(404);
        expect(deletion.status).toBe(404);
    });

    it('should preserve event code uniqueness after deletion', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        expect(
            (await deleteEvent(created.body.event.id))
                .status
        ).toBe(204);

        const duplicate = await createEvent();

        expect(duplicate.status).toBe(409);

        expect(duplicate.body.error.code)
            .toBe('DUPLICATE_EVENT_CODE');
    });

    it('should preserve persisted events after application restart', async () => {
        const created = await createEvent();

        expect(created.status).toBe(201);

        context.database.close();

        context = createApplication(
            testDatabase.databasePath
        );

        const response = await getEvents();

        expect(response.status).toBe(200);

        expect(response.body.events).toEqual([
            created.body.event
        ]);
    });
});