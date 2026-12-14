import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { generalLimiter } from "#src/middleware/security.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";
import { app } from "#tests/helpers/createTestApp.js";

const api = supertest(app().app);

describe("error handler", () => {
    before(async () => {
        await connectTestDB();
        await cleanupTestDB();
    });

    afterEach(async () => {
        await cleanupTestDB();
        generalLimiter.resetKey("127.0.0.1");
    });

    after(async () => {
        await closeTestDB();
    });

    it("returns a structured 400 response for invalid registration input", async () => {
        const response = await api.post("/api/v1/user/register").send({
            username: "testfield",
        });

        assert.equal(response.status, 400);
        assert.equal(response.body.statusCode, 400);
        assert.equal(response.body.success, false);
        assert.equal(response.body.data, null);
        assert.ok(response.body.message);
    });

    it("formats malformed JSON as a client error", async () => {
        const response = await api
            .post("/api/v1/user/login")
            .set("Content-Type", "application/json")
            .send("{");

        assert.equal(response.status, 400);
        assert.equal(response.body.statusCode, 400);
        assert.equal(response.body.success, false);
        assert.ok(response.body.message);
    });
});
