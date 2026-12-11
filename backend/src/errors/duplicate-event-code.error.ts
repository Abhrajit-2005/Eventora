export class DuplicateEventCodeError extends Error {
    constructor() {
        super('An event with this code already exists');

        this.name = 'DuplicateEventCodeError';
    }
}