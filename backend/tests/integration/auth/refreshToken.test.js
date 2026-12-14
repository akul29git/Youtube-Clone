import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { renewAccessTokenLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);
const LOGIN_URL = "/api/v1/user/login";
const REFRESH_URL = "/api/v1/user/renew-access-token";
let refreshToken;

describe("POST /api/v1/user/renew-access-token", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    beforeEach(async () => {
        await User.create(validUser);
        const response = await api.post(LOGIN_URL).send({
            email: validUser.email,
            password: validUser.password,
        });

        assert.equal(response.status, 200);
        refreshToken = response.body.response.data.refreshToken;
    });

    afterEach(async () => {
        await cleanupTestDB();
        renewAccessTokenLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    it("rotates tokens and stores the new refresh token", async () => {
        const response = await api.post(REFRESH_URL).send({ refreshToken });
        const newRefreshToken = response.body.data?.refreshToken;
        const user = await User.findOne({ email: validUser.email });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.ok(response.body.data.accessToken);
        assert.ok(newRefreshToken);
        assert.notEqual(newRefreshToken, refreshToken);
        assert.equal(user.refreshtoken, newRefreshToken);

        const cookies = response.headers["set-cookie"] ?? [];
        assert.ok(cookies.some((cookie) => cookie.startsWith("accessToken=")));
        assert.ok(cookies.some((cookie) => cookie.startsWith("refreshToken=")));
    });

    it("rejects a refresh token after it has been rotated", async () => {
        const rotated = await api.post(REFRESH_URL).send({ refreshToken });
        assert.equal(rotated.status, 200);

        const staleTokenResponse = await api.post(REFRESH_URL).send({ refreshToken });
        assert.equal(staleTokenResponse.status, 401);
        assert.equal(staleTokenResponse.body.success, false);
    });

    it("rejects a malformed refresh token with 401", async () => {
        const response = await api.post(REFRESH_URL).send({ refreshToken: "not-a-jwt" });

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });
});
