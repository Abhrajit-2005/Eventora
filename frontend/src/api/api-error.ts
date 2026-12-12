import axios from 'axios';

export class ApiError extends Error {
    readonly status: number;
    readonly code: string;

    constructor(
        message: string,
        status: number,
        code: string,
    ) {
        super(message);

        this.name = 'ApiError';
        this.status = status;
        this.code = code;
    }
}

interface BackendErrorResponse {
    error?: {
        code?: string;
        message?: string;
    };
}

function getDefaultMessage(status: number): string {
    switch (status) {
        case 400:
            return 'Please check the information you entered.';

        case 401:
            return 'Authentication is required.';

        case 403:
            return 'You do not have permission to perform this action.';

        case 404:
            return 'The requested resource was not found.';

        case 409:
            return 'The request conflicts with the current data.';

        case 429:
            return 'Too many requests. Please try again later.';

        default:
            return 'Something went wrong. Please try again.';
    }
}

export function normalizeApiError(
    error: unknown,
): ApiError {
    if (error instanceof ApiError) {
        return error;
    }

    if (axios.isCancel(error)) {
        return new ApiError(
            'Request cancelled.',
            0,
            'REQUEST_CANCELLED',
        );
    }

    if (!axios.isAxiosError<BackendErrorResponse>(error)) {
        return new ApiError(
            'An unexpected error occurred.',
            0,
            'UNKNOWN_ERROR',
        );
    }

    if (
        error.code === 'ECONNABORTED' ||
        error.code === 'ETIMEDOUT'
    ) {
        return new ApiError(
            'The request timed out. Please check before retrying.',
            0,
            'REQUEST_TIMEOUT',
        );
    }

    if (!error.response) {
        return new ApiError(
            'Unable to communicate with the server. Please check your connection.',
            0,
            'NETWORK_ERROR',
        );
    }

    const status = error.response.status;

    const backendError = error.response.data?.error;

    if (status >= 500) {
        return new ApiError(
            'The server encountered an error. Please try again later.',
            status,
            'SERVER_ERROR',
        );
    }

    const message =
        typeof backendError?.message === 'string' &&
            backendError.message.trim()
            ? backendError.message
            : getDefaultMessage(status);

    const code =
        typeof backendError?.code === 'string'
            ? backendError.code
            : `HTTP_${status}`;

    return new ApiError(
        message,
        status,
        code,
    );
}

export function getApiErrorMessage(
    error: unknown,
): string {
    return normalizeApiError(error).message;
}