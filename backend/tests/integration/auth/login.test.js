import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { loginLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app as createTestApp } from "#tests/helpers/createTestApp.js";

const api = supertest(createTestApp().app);
const LOGIN_URL = "/api/v1/user/login";

async function createUser() {
    return User.create(validUser);
}

function login(credentials) {
    return api.post(LOGIN_URL).send(credentials);
}

function loginData(response) {
    return response.body.response?.data ?? response.body.data ?? {};
}

function findCookie(response, name) {
    const cookies = response.headers["set-cookie"] ?? [];
    return cookies.find((cookie) => cookie.startsWith(`${name}=`));
}

function isJwtShaped(token) {
    return typeof token === "string" && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token);
}

describe("POST /api/v1/user/login", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    afterEach(async () => {
        await cleanupTestDB();
        loginLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    describe("with valid credentials", () => {
        it("returns 200 with a success message and tokens", async () => {
            await createUser();

            const response = await login({
                email: validUser.email,
                password: validUser.password,
            });
            const data = loginData(response);

            assert.equal(response.status, 200);
            assert.equal(response.body.response.success, true);
            assert.equal(response.body.response.message, "User logged in successfully");
            assert.ok(isJwtShaped(data.accessToken), "accessToken should be a JWT");
            assert.ok(isJwtShaped(data.refreshToken), "refreshToken should be a JWT");
        });

        it("sets HttpOnly access and refresh token cookies", async () => {
            await createUser();

            const response = await login({
                email: validUser.email,
                password: validUser.password,
            });

            for (const name of ["accessToken", "refreshToken"]) {
                const cookie = findCookie(response, name);
                assert.ok(cookie, `${name} cookie should be set`);
                assert.match(cookie, /HttpOnly/i, `${name} cookie should be HttpOnly`);
            }
        });

        it("does not leak the password or its hash in the response", async () => {
            const user = await createUser();

            const response = await login({
                email: validUser.email,
                password: validUser.password,
            });
            const body = JSON.stringify(response.body);

            assert.ok(!body.includes(validUser.password), "plain password leaked");
            assert.ok(!body.includes(user.password), "password hash leaked");
            assert.ok(!/"password"\s*:/i.test(body), "password field present in response");
        });
    });

    describe("with invalid credentials", () => {
        it("rejects an incorrect password with 401 and sets no cookies", async () => {
            await createUser();

            const response = await login({
                email: validUser.email,
                password: "WrongPassword123!",
            });

            assert.equal(response.status, 401);
            assert.equal(response.body.success, false);
            assert.ok(response.body.message, "error message should be present");
            assert.equal(response.headers["set-cookie"], undefined);
            assert.equal(loginData(response).accessToken, undefined);
            assert.equal(loginData(response).refreshToken, undefined);
        });

        it("rejects a nonexistent user with 401", async () => {
            const response = await login({
                email: "nonexistent@example.com",
                password: "WrongPassword123!",
            });

            assert.equal(response.status, 401);
            assert.equal(response.body.success, false);
            assert.equal(response.headers["set-cookie"], undefined);
        });

        it("does not reveal whether an email is registered", async () => {
            await createUser();

            const wrongPassword = await login({
                email: validUser.email,
                password: "WrongPassword123!",
            });
            const unknownUser = await login({
                email: "nonexistent@example.com",
                password: "WrongPassword123!",
            });

            assert.equal(wrongPassword.status, unknownUser.status);
            assert.equal(wrongPassword.body.message, unknownUser.body.message);
        });
    });

    describe("input validation", () => {
        const invalidPayloads = [
            { name: "missing email", payload: { password: "Password123!" } },
            { name: "missing password", payload: { email: "user@example.com" } },
            { name: "empty body", payload: {} },
            { name: "malformed email", payload: { email: "not-an-email", password: "Password123!" } },
            { name: "empty strings", payload: { email: "", password: "" } },
            { name: "non-string password", payload: { email: "user@example.com", password: 12345 } },
        ];

        for (const { name, payload } of invalidPayloads) {
            it(`rejects ${name} with 400`, async () => {
                const response = await login(payload);

                assert.equal(response.status, 400);
                assert.equal(response.body.success, false);
                assert.ok(response.body.message, "error message should be present");
            });
        }
    });
});
