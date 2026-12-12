import axios from 'axios';

import { apiConfig } from './config';

import { normalizeApiError } from './api-error';

import { sessionStore } from '../features/auth/storage/session';

const options = {
    baseURL: apiConfig.baseURL,
    timeout: apiConfig.timeout,

    headers: {
        Accept: 'application/json',
    },
};

export const publicClient = axios.create(options);

export const apiClient = axios.create(options);

apiClient.interceptors.request.use(
    (config) => {
        const token = sessionStore.getToken();

        if (token) {
            config.headers.set(
                'Authorization',
                `Bearer ${token}`,
            );
        }

        return config;
    },

    (error: unknown) => {
        return Promise.reject(normalizeApiError(error));
    },
);

publicClient.interceptors.response.use(
    (response) => response,

    (error: unknown) => {
        return Promise.reject(
            normalizeApiError(error),
        );
    },
);

apiClient.interceptors.response.use(
    (response) => response,

    (error: unknown) => {
        if (
            axios.isAxiosError(error) &&
            error.response?.status === 401
        ) {
            const requestAuthorization =
                error.config?.headers.get('Authorization');

            const currentToken = sessionStore.getToken();

            if (
                currentToken &&
                requestAuthorization === `Bearer ${currentToken}`
            ) {
                sessionStore.clearSession();
            }
        }

        return Promise.reject(
            normalizeApiError(error),
        );
    },
);