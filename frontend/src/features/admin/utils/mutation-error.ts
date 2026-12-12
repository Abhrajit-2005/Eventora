import {
    normalizeApiError,
} from '../../../api/api-error';

export function getMutationFailure(
    error: unknown,
) {
    const apiError = normalizeApiError(error);

    const uncertain =
        apiError.status === 0 ||
        apiError.status >= 500 ||
        apiError.code === 'INVALID_RESPONSE';

    return {
        uncertain,

        message: uncertain
            ? 'The operation result could not be confirmed. Refresh and check the latest event data before retrying.'
            : apiError.message,
    };
}