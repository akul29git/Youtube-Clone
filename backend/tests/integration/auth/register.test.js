import { after, afterEach, before, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { v2 as cloudinary } from "cloudinary";
import { User } from "#src/modles/user.js";
import { generalLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { validUser, duplicateEmailUser, duplicateUsernameUser } from "#tests/fixtures/user.fixture.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);
const REGISTER_URL = "/api/v1/user/register";

function register(user, withAvatar = true) {
    const request = api
        .post(REGISTER_URL)
        .field("username", user.username)
        .field("email", user.email)
        .field("password", user.password)
        .field("fullname", user.fullname);

    if (withAvatar) {
        request.attach("avatar", Buffer.from("test avatar"), {
            filename: "test-avatar.png",
            contentType: "image/png",
        });
    }

    return request;
}

describe("POST /api/v1/user/register", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
        mock.method(cloudinary.uploader, "upload", async () => ({
            secure_url: "https://example.test/test-avatar.png",
        }));
    });

    afterEach(async () => {
        await cleanupTestDB();
        generalLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        mock.restoreAll();
        await closeTestDB();
    });

    it("creates a user without exposing the password", async () => {
        const response = await register(validUser);
        const user = response.body.response?.data;

        assert.equal(response.status, 201);
        assert.equal(response.body.response.success, true);
        assert.equal(response.body.response.message, "User created successfully");
        assert.ok(user._id);
        assert.equal(user.username, validUser.username);
        assert.equal(user.email, validUser.email);
        assert.equal(user.avatar, "https://example.test/test-avatar.png");
        assert.equal(user.password, undefined);
        assert.equal(user.refreshtoken, undefined);
    });

    it("rejects a duplicate email with 409", async () => {
        await User.create(validUser);

        const response = await register(duplicateEmailUser);

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
    });

    it("rejects a duplicate username with 409", async () => {
        await User.create(validUser);

        const response = await register(duplicateUsernameUser);

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
    });

    it("rejects registration without an avatar file", async () => {
        const response = await register(validUser, false);

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
        assert.match(response.body.message, /avatar/i);
    });
});
