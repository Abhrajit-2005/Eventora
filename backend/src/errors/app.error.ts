export type ErrorStatusCode =
    | 400
    | 401
    | 403
    | 404
    | 409
    | 500;

export class AppError extends Error {
    constructor(
        public readonly statusCode: ErrorStatusCode,
        public readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = "AppError";
    }
}