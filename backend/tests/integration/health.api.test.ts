import { describe, it, expect } from 'vitest';
import request from 'supertest';

import { createApp } from '../../src/app.js';

describe('Health Check API', () => {
    it('should return HTTP 200 when the application is healthy', async () => {
        const app = createApp();

        const response = await request(app)
            .get('/api/health');

        expect(response.status).toBe(200);
    });

    it('should return a healthy status in JSON format', async () => {
        const app = createApp();

        const response = await request(app)
            .get('/api/health');

        expect(response.headers['content-type'])
            .toMatch(/application\/json/);

        expect(response.body).toEqual({
            status: 'ok',
        });
    });

    it('should allow health checks without authentication', async () => {
        const app = createApp();

        const response = await request(app)
            .get('/api/health');

        expect(response.status).toBe(200);
    });
});