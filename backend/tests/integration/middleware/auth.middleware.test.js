import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { loginLimiter, renewAccessTokenLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);

describe("authentication middleware and protected routes", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    afterEach(async () => {
        await cleanupTestDB();
        loginLimiter.resetKey("127.0.0.1");
        renewAccessTokenLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    it("rejects protected requests without a token", async () => {
        const response = await api.post("/api/v1/user/logout");

        assert.equal(response.status, 401);
        assert.equal(response.body.response.success, false);
    });

    it("rejects a malformed access token", async () => {
        const response = await api
            .post("/api/v1/user/logout")
            .set("Authorization", "Bearer invalid-token");

        assert.equal(response.status, 401);
        assert.equal(response.body.response.message, "Invalid token");
    });

    it("rejects an expired access token", async () => {
        const expiredToken = jwt.sign(
            { _id: "507f1f77bcf86cd799439011" },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: -1 }
        );
        const response = await api
            .post("/api/v1/user/logout")
            .set("Authorization", `Bearer ${expiredToken}`);

        assert.equal(response.status, 401);
        assert.equal(response.body.response.message, "Token expired, please login again");
    });

    it("rejects a session after logout revokes its refresh token", async () => {
        await User.create(validUser);
        const loginResponse = await api.post("/api/v1/user/login").send({
            email: validUser.email,
            password: validUser.password,
        });
        const { accessToken, refreshToken } = loginResponse.body.response.data;

        const logoutResponse = await api
            .post("/api/v1/user/logout")
            .set("Authorization", `Bearer ${accessToken}`);
        assert.equal(logoutResponse.status, 200);

        const refreshResponse = await api
            .post("/api/v1/user/renew-access-token")
            .send({ refreshToken });

        assert.equal(refreshResponse.status, 401);
        assert.equal(refreshResponse.body.success, false);
    });
});
