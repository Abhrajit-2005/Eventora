export class DuplicateEmailError extends Error {
    constructor() {
        super("Email address is already registered");
        this.name = "DuplicateEmailError";
    }
}