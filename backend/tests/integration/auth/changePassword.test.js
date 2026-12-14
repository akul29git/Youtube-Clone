import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { User } from "#src/modles/user.js";
import { loginLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser } from "#tests/fixtures/user.fixture.js";
import { app as createTestApp } from "#tests/helpers/createTestApp.js";

const api = supertest(createTestApp().app);
const CHANGE_PASSWORD_URL = "/api/v1/user/change-password";

async function createAuthenticatedUser() {
    await User.create(validUser);

    const response = await api.post("/api/v1/user/login").send({
        email: validUser.email,
        password: validUser.password,
    });

    assert.equal(response.status, 200);
    return response.body.response.data.accessToken;
}

describe("POST /api/v1/user/change-password", () => {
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

    describe("authentication", () => {
        it("rejects unauthenticated requests with 401", async () => {
            const response = await api.post(CHANGE_PASSWORD_URL).send({
                oldPassword: "OldPass123!",
                newPassword: "NewPass123!",
            });

            assert.equal(response.status, 401);
            assert.equal(response.body.response.success, false);
            assert.ok(response.body.response.message, "error message should be present");
        });
    });

    describe("input validation", () => {
        let accessToken;

        beforeEach(async () => {
            accessToken = await createAuthenticatedUser();
        });

        it("rejects missing oldPassword with 400", async () => {
            const response = await api.post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    newPassword: "NewPass123!",
                });

            assert.equal(response.status, 400);
            assert.equal(response.body.success, false);
            assert.ok(response.body.message, "error message should be present");
        });

        it("rejects missing newPassword with 400", async () => {
            const response = await api.post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: "OldPass123!",
                });

            assert.equal(response.status, 400);
            assert.equal(response.body.success, false);
            assert.ok(response.body.message, "error message should be present");
        });

        it("rejects empty oldPassword with 400", async () => {
            const response = await api.post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: "",
                    newPassword: "NewPass123!",
                });

            assert.equal(response.status, 400);
            assert.equal(response.body.success, false);
            assert.ok(response.body.message, "error message should be present");
        });

        it("rejects empty newPassword with 400", async () => {
            const response = await api.post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: "OldPass123!",
                    newPassword: "",
                });

            assert.equal(response.status, 400);
            assert.equal(response.body.success, false);
            assert.ok(response.body.message, "error message should be present");
        });
    });

    describe("password change flow", () => {
        let accessToken;

        beforeEach(async () => {
            accessToken = await createAuthenticatedUser();
        });

        it("changes password with valid old and new passwords", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: validUser.password,
                    newPassword: "ChangedPass456!",
                });

            assert.equal(changePassResponse.status, 200);
            assert.equal(changePassResponse.body.success, true);
            assert.ok(
                changePassResponse.body.message.includes("changed successfully")
            );

            // Verify user can login with new password
            const loginWithNewPassword = await api.post("/api/v1/user/login").send({
                email: validUser.email,
                password: "ChangedPass456!",
            });

            assert.equal(loginWithNewPassword.status, 200);
        });

        it("rejects when old password is incorrect", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: "WrongPassword123!",
                    newPassword: "ChangedPass456!",
                });

            assert.equal(changePassResponse.status, 401);
            assert.equal(changePassResponse.body.success, false);
            assert.ok(
                changePassResponse.body.message.includes("incorrect")
            );
        });

        it("rejects new password that fails password policy", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: validUser.password,
                    newPassword: "short", // Too short
                });

            assert.equal(changePassResponse.status, 400);
            assert.equal(changePassResponse.body.success, false);
            assert.ok(changePassResponse.body.message);
        });

        it("rejects new password with sequential characters", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: validUser.password,
                    newPassword: "abcdefgh", // sequential
                });

            assert.equal(changePassResponse.status, 400);
            assert.equal(changePassResponse.body.success, false);
        });

        it("rejects new password with 5+ repeated characters", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: validUser.password,
                    newPassword: "aaaaaa1!", // 6 repeated 'a'
                });

            assert.equal(changePassResponse.status, 400);
            assert.equal(changePassResponse.body.success, false);
        });

        it("sets HttpOnly cookies with new tokens", async () => {
            const changePassResponse = await api
                .post(CHANGE_PASSWORD_URL)
                .set("Authorization", `Bearer ${accessToken}`)
                .send({
                    oldPassword: validUser.password,
                    newPassword: "ChangedPass456!",
                });

            assert.equal(changePassResponse.status, 200);

            // Check that cookies were set
            const setCookies = changePassResponse.headers["set-cookie"];
            assert.ok(setCookies, "set-cookie header should be present");

            for (const name of ["accessToken", "refreshToken"]) {
                const cookie = setCookies.find(
                    (c) => c.startsWith(`${name}=`)
                );
                assert.ok(cookie, `${name} cookie should be set`);
                assert.match(cookie, /HttpOnly/i, `${name} cookie should be HttpOnly`);
            }
        });
    });
});
