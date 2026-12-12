import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
    vi,
} from 'vitest';

import request from 'supertest';

import {
    createApplication,
    type ApplicationContext,
} from '../../src/bootstrap.js';

describe('Environment-based CORS configuration', () => {
    const frontendUrl = 'https://eventora.example.com';

    let context: ApplicationContext | undefined;

    beforeEach(() => {
        vi.stubEnv('FRONTEND_URL', frontendUrl);
    });

    afterEach(() => {
        try {
            context?.database.close();
        } finally {
            context = undefined;
            vi.unstubAllEnvs();
        }
    });

    it('should allow requests from the configured frontend origin', async () => {
        context = createApplication(':memory:');

        const response = await request(context.app)
            .get('/api/health')
            .set('Origin', frontendUrl);

        expect(response.status).toBe(200);

        expect(
            response.headers['access-control-allow-origin']
        ).toBe(frontendUrl);
    });

    it('should not grant CORS permission to an unknown origin', async () => {
        context = createApplication(':memory:');

        const response = await request(context.app)
            .get('/api/health')
            .set('Origin', 'https://unknown.example.com');

        expect(
            response.headers['access-control-allow-origin']
        ).toBeUndefined();
    });

    it('should support requests without an origin header', async () => {
        context = createApplication(':memory:');

        const response = await request(context.app)
            .get('/api/health');

        expect(response.status).toBe(200);

        expect(response.body).toEqual({
            status: 'ok',
        });
    });

    it('should support preflight requests from the configured frontend', async () => {
        context = createApplication(':memory:');

        const response = await request(context.app)
            .options('/api/events')
            .set('Origin', frontendUrl)
            .set('Access-Control-Request-Method', 'POST')
            .set(
                'Access-Control-Request-Headers',
                'authorization,content-type'
            );

        expect(response.status).toBe(204);

        expect(
            response.headers['access-control-allow-origin']
        ).toBe(frontendUrl);

        expect(
            response.headers['access-control-allow-methods']
        ).toContain('POST');

        expect(
            response.headers['access-control-allow-headers']
        ).toContain('authorization');

        expect(
            response.headers['access-control-allow-headers']
        ).toContain('content-type');
    });

    it('should not grant preflight permission to an unknown origin', async () => {
        context = createApplication(':memory:');

        const response = await request(context.app)
            .options('/api/events')
            .set('Origin', 'https://unknown.example.com')
            .set('Access-Control-Request-Method', 'POST');

        expect(
            response.headers['access-control-allow-origin']
        ).toBeUndefined();
    });

    it('should default to the local frontend origin when FRONTEND_URL is missing', async () => {
        vi.stubEnv('FRONTEND_URL', undefined);

        context = createApplication(':memory:');

        const response = await request(context.app)
            .get('/api/health')
            .set('Origin', 'http://localhost:5173');

        expect(
            response.headers['access-control-allow-origin']
        ).toBe('http://localhost:5173');
    });
});