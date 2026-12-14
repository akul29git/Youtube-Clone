import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { loginLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);
let accessToken;

describe("POST /api/v1/user/logout", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    beforeEach(async () => {
        await User.create(validUser);
        const response = await api.post("/api/v1/user/login").send({
            email: validUser.email,
            password: validUser.password,
        });

        assert.equal(response.status, 200);
        accessToken = response.body.response.data.accessToken;
    });

    afterEach(async () => {
        await cleanupTestDB();
        loginLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    it("invalidates the refresh token and clears authentication cookies", async () => {
        const response = await api
            .post("/api/v1/user/logout")
            .set("Authorization", `Bearer ${accessToken}`);
        const user = await User.findOne({ email: validUser.email });

        assert.equal(response.status, 200);
        assert.equal(response.body.response.success, true);
        assert.equal(response.body.response.message, "User logged out successfully");
        assert.equal(user.refreshtoken, null);

        const cookies = response.headers["set-cookie"] ?? [];
        assert.ok(cookies.some((cookie) => cookie.startsWith("accessToken=;")));
        assert.ok(cookies.some((cookie) => cookie.startsWith("refreshToken=;")));
    });

    it("rejects logout without an authentication token", async () => {
        const response = await api.post("/api/v1/user/logout");

        assert.equal(response.status, 401);
        assert.equal(response.body.response.success, false);
    });
});
