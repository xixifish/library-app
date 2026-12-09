import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
    throw new Error('DATABASE_URL is not set (see .env.local)');
}

export const db = createClient({
    url,
    authToken
});
