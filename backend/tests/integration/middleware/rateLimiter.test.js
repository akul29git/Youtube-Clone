import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { generalLimiter, loginLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);
const REGISTER_URL = "/api/v1/user/register";
const LOGIN_URL = "/api/v1/user/login";

describe("rate limiters", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    afterEach(async () => {
        await cleanupTestDB();
        generalLimiter.resetKey("127.0.0.1");
        loginLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    it("allows requests below the registration limit", async () => {
        const responses = await Promise.all(
            Array.from({ length: 5 }, () => api.post(REGISTER_URL).send({}))
        );

        assert.ok(responses.every((response) => response.status === 400));
    });

    it("returns 429 after the registration request limit", async () => {
        const responses = await Promise.all(
            Array.from({ length: 101 }, () => api.post(REGISTER_URL).send({}))
        );
        const limitedResponses = responses.filter((response) => response.status === 429);

        assert.equal(responses.length, 101);
        assert.equal(limitedResponses.length, 1);
    });

    it("returns 429 after the login failure limit", async () => {
        await User.create(validUser);

        const responses = await Promise.all(
            Array.from({ length: 6 }, () =>
                api.post(LOGIN_URL).send({
                    email: validUser.email,
                    password: "WrongPassword123!",
                })
            )
        );
        const limitedResponses = responses.filter((response) => response.status === 429);
        const unauthorizedResponses = responses.filter((response) => response.status === 401);

        assert.equal(limitedResponses.length, 1);
        assert.equal(unauthorizedResponses.length, 5);
    });
});
