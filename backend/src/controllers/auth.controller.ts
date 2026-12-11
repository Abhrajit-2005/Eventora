
import type { RequestHandler } from "express";

import type { AuthService } from "../services/auth.service.js";

import type {
    RegisterInput,
    LoginInput,
} from "../models/auth.model.js";

export class AuthController {
    constructor(
        private readonly authService: AuthService,
    ) { }

    readonly register: RequestHandler = async (
        req,
        res,
        next,
    ) => {
        try {
            const input = req.body as RegisterInput;

            const user = await this.authService.register(
                input,
            );

            res.status(201).json({
                user,
            });
        } catch (error) {
            next(error);
        }
    };

    readonly login: RequestHandler = async (
        req,
        res,
        next,
    ) => {
        try {
            const input = req.body as LoginInput;

            const result = await this.authService.login(
                input,
            );

            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    };
}
