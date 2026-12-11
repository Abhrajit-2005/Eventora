import "dotenv/config";

import { resolve } from "node:path";

import { provisionAdmin } from "./provision-admin.js";

async function main(): Promise<void> {
    const databasePath = resolve(
        process.env.DATABASE_PATH ??
        "./data/event-ticket-booking.sqlite",
    );

    const result = await provisionAdmin(databasePath);

    if (result.status === "created") {
        console.log(
            `Administrator created successfully. User ID: ${result.userId}`,
        );
    } else {
        console.log(
            `Administrator already exists. User ID: ${result.userId}`,
        );

        console.log(
            "Existing credentials remain unchanged.",
        );
    }
}

main().catch(() => {
    console.error(
        "Administrator provisioning failed. Check administrator credentials, bcrypt configuration, existing account conflicts and database access.",
    );

    process.exitCode = 1;
});