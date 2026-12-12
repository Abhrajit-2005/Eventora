import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import request from 'supertest';

import {
    createApplication,
} from '../../src/bootstrap.js';

import {
    createTestDatabase,
} from '../helpers/testDatabase.js';

describe('Booking management application integration', () => {
    let context: ReturnType<typeof createApplication>;

    let testDatabase:
        ReturnType<typeof createTestDatabase>;

    let customerId: number;
    let otherCustomerId: number;
    let adminId: number;

    let customerToken: string;
    let otherCustomerToken: string;
    let adminToken: string;

    const eventId = 1;

    const password = 'StrongPassword123!';

    async function createUser(
        name: string,
        email: string,
        admin = false,
    ): Promise<{
        id: number;
        token: string;
    }> {
        const registration = await request(context.app)
            .post('/api/auth/register')
            .send({
                name,
                email,
                password,
            })
            .expect(201);

        const id = registration.body.user.id;

        if (admin) {
            context.database.prepare(`
                UPDATE users
                SET role = 'admin'
                WHERE id = ?
            `).run(id);
        }

        const login = await request(context.app)
            .post('/api/auth/login')
            .send({
                email,
                password,
            })
            .expect(200);

        expect(login.body.token)
            .toEqual(expect.any(String));

        expect(login.body.user.role)
            .toBe(admin ? 'admin' : 'customer');

        return {
            id,
            token: login.body.token,
        };
    }

    function getAvailableSeats(): number {
        const row = context.database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(eventId);

        return Number(row?.seats_available);
    }

    function getBookingCount(): number {
        const row = context.database.prepare(`
            SELECT COUNT(*) AS count
            FROM bookings
        `).get();

        return Number(row?.count);
    }

    function getStoredBooking(id: number) {
        return context.database.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id);
    }

    function seedBooking(userId: number): number {
        const result = context.database.prepare(`
            INSERT INTO bookings (
                user_id,
                event_id,
                tickets,
                total_price_paise,
                booked_at,
                status
            )
            VALUES (?, ?, ?, ?, ?, 'confirmed')
        `).run(
            userId,
            eventId,
            2,
            100000,
            new Date().toISOString(),
        );

        context.database.prepare(`
            UPDATE events
            SET seats_available = seats_available - 2
            WHERE id = ?
        `).run(eventId);

        return Number(result.lastInsertRowid);
    }

    beforeEach(async () => {
        vi.stubEnv(
            'JWT_SECRET',
            'test-only-jwt-secret-at-least-32-bytes-long',
        );

        vi.stubEnv('JWT_EXPIRES_IN', '2h');

        vi.stubEnv('BCRYPT_SALT_ROUNDS', '4');

        testDatabase = createTestDatabase();

        context = createApplication(
            testDatabase.databasePath
        );

        const customer = await createUser(
            'Alice',
            'alice@example.com',
        );

        customerId = customer.id;
        customerToken = customer.token;

        const otherCustomer = await createUser(
            'Bob',
            'bob@example.com',
        );

        otherCustomerId = otherCustomer.id;
        otherCustomerToken = otherCustomer.token;

        const admin = await createUser(
            'Administrator',
            'admin@example.com',
            true,
        );

        adminId = admin.id;
        adminToken = admin.token;

        const now = new Date();

        const futureEventDate = new Date(
            now.getTime() + 7 * 24 * 60 * 60 * 1000
        );

        context.database.prepare(`
            INSERT INTO events (
                id,
                event_code,
                name,
                venue,
                category,
                event_date_time,
                ticket_price_paise,
                seats_available,
                created_at,
                deleted_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            eventId,
            'EVT-001',
            'Music Concert',
            'City Auditorium',
            'concert',
            futureEventDate.toISOString(),
            50000,
            10,
            now.toISOString(),
            null,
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

    it('should create a booking and persist the correct seat deduction and price', async () => {
        const response = await request(context.app)
            .post(`/api/events/${eventId}/book`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .send({ tickets: 3 })
            .expect(201);

        expect(response.body.booking).toMatchObject({
            id: expect.any(Number),
            userId: customerId,
            eventId,
            tickets: 3,
            totalPricePaise: 150000,
            bookedAt: expect.any(String),
            status: 'confirmed',
        });

        expect(getAvailableSeats()).toBe(7);

        expect(getBookingCount()).toBe(1);

        const stored = getStoredBooking(
            response.body.booking.id
        );

        expect(stored).toMatchObject({
            user_id: customerId,
            event_id: eventId,
            tickets: 3,
            total_price_paise: 150000,
            status: 'confirmed',
        });
    });

    it('should allow an administrator to add available seats', async () => {
        const response = await request(context.app)
            .post(`/api/events/${eventId}/add-seats`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .send({ seats: 20 })
            .expect(200);

        expect(response.body.event).toMatchObject({
            id: eventId,
            seatsAvailable: 30,
            ticketPricePaise: 50000,
        });

        expect(getAvailableSeats()).toBe(30);

        expect(getBookingCount()).toBe(0);
    });

    it('should reject customer seat additions without modifying inventory', async () => {
        await request(context.app)
            .post(`/api/events/${eventId}/add-seats`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .send({ seats: 20 })
            .expect(403);

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);
    });

    it('should return only the authenticated user booking history', async () => {
        const firstBookingId = seedBooking(customerId);

        const secondBookingId =
            seedBooking(otherCustomerId);

        const response = await request(context.app)
            .get('/api/bookings/me')
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .expect(200);

        expect(response.body.bookings)
            .toHaveLength(1);

        expect(response.body.bookings[0])
            .toMatchObject({
                id: firstBookingId,
                userId: customerId,
                eventId,
                tickets: 2,
                totalPricePaise: 100000,
                status: 'confirmed',

                event: {
                    id: eventId,
                    name: 'Music Concert',
                    venue: 'City Auditorium',
                },
            });

        expect(
            response.body.bookings.map(
                (booking: { id: number }) => booking.id
            )
        ).not.toContain(secondBookingId);

        const otherResponse = await request(context.app)
            .get('/api/bookings/me')
            .set(
                'Authorization',
                `Bearer ${otherCustomerToken}`,
            )
            .expect(200);

        expect(otherResponse.body.bookings)
            .toHaveLength(1);

        expect(otherResponse.body.bookings[0].id)
            .toBe(secondBookingId);
    });

    it('should cancel a booking and restore its original seats exactly once', async () => {
        const bookingId = seedBooking(customerId);

        const originalBooking =
            getStoredBooking(bookingId);

        expect(getAvailableSeats()).toBe(8);

        const response = await request(context.app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .expect(200);

        expect(response.body.booking).toMatchObject({
            id: bookingId,
            userId: customerId,
            tickets: 2,
            totalPricePaise: 100000,
            status: 'cancelled',
        });

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(1);

        expect(getStoredBooking(bookingId))
            .toEqual({
                ...originalBooking,
                status: 'cancelled',
            });

        await request(context.app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .expect(409);

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(1);
    });

    it('should prevent other customers and administrators from cancelling another user booking', async () => {
        const bookingId = seedBooking(customerId);

        for (const token of [
            otherCustomerToken,
            adminToken,
        ]) {
            await request(context.app)
                .post(`/api/bookings/${bookingId}/cancel`)
                .set(
                    'Authorization',
                    `Bearer ${token}`,
                )
                .expect(403);
        }

        expect(getAvailableSeats()).toBe(8);

        expect(getStoredBooking(bookingId))
            .toMatchObject({
                user_id: customerId,
                status: 'confirmed',
            });
    });

    it('should reject invalid booking quantities without modifying the database', async () => {
        await request(context.app)
            .post(`/api/events/${eventId}/book`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .send({ tickets: -2 })
            .expect(400);

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);
    });

    it('should reject bookings exceeding available inventory without modifying the database', async () => {
        await request(context.app)
            .post(`/api/events/${eventId}/book`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .send({ tickets: 11 })
            .expect(409);

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);
    });

    it('should preserve booking history and permit cancellation of a soft-deleted future event', async () => {
        const bookingId = seedBooking(customerId);

        const deletedAt = new Date().toISOString();

        context.database.prepare(`
            UPDATE events
            SET deleted_at = ?
            WHERE id = ?
        `).run(deletedAt, eventId);

        await request(context.app)
            .post(`/api/events/${eventId}/book`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .send({ tickets: 1 })
            .expect(404);

        await request(context.app)
            .post(`/api/events/${eventId}/add-seats`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .send({ seats: 5 })
            .expect(404);

        expect(getAvailableSeats()).toBe(8);

        await request(context.app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .expect(200);

        expect(getAvailableSeats()).toBe(10);

        const response = await request(context.app)
            .get('/api/bookings/me')
            .set(
                'Authorization',
                `Bearer ${customerToken}`,
            )
            .expect(200);

        expect(response.body.bookings)
            .toHaveLength(1);

        expect(response.body.bookings[0])
            .toMatchObject({
                id: bookingId,
                status: 'cancelled',
                totalPricePaise: 100000,

                event: {
                    id: eventId,
                    deletedAt,
                },
            });
    });

    it('should support the complete booking lifecycle for an authenticated user', async () => {
        const bookingResponse = await request(context.app)
            .post(`/api/events/${eventId}/book`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .send({ tickets: 4 })
            .expect(201);

        const bookingId =
            bookingResponse.body.booking.id;

        expect(bookingResponse.body.booking.userId)
            .toBe(adminId);

        expect(getAvailableSeats()).toBe(6);

        await request(context.app)
            .post(`/api/events/${eventId}/add-seats`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .send({ seats: 5 })
            .expect(200);

        expect(getAvailableSeats()).toBe(11);

        await request(context.app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .expect(200);

        expect(getAvailableSeats()).toBe(15);

        const history = await request(context.app)
            .get('/api/bookings/me')
            .set(
                'Authorization',
                `Bearer ${adminToken}`,
            )
            .expect(200);

        expect(history.body.bookings)
            .toHaveLength(1);

        expect(history.body.bookings[0])
            .toMatchObject({
                id: bookingId,
                userId: adminId,
                tickets: 4,
                totalPricePaise: 200000,
                status: 'cancelled',
            });
    });
});
