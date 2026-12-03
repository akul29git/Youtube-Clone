import { describe, it } from "node:test";
import assert from "node:assert/strict";

import ApiError from "../../../src/utils/apiError.js";

describe("ApiError", () => {
    it("is an instance of Error", () => {
        const error = new ApiError(400, "Bad request");

        assert.ok(error instanceof Error);
        assert.ok(error instanceof ApiError);
    });

    it("stores the status code, message, success flag and data", () => {
        const error = new ApiError(404, "Not found");

        assert.equal(error.statusCode, 404);
        assert.equal(error.message, "Not found");
        assert.equal(error.success, false);
        assert.equal(error.data, null);
    });

    it("defaults the error list to an empty array", () => {
        const error = new ApiError(500, "Something went wrong");

        assert.deepEqual(error.error, []);
    });

    it("keeps a custom error list", () => {
        const details = ["email is required", "password is required"];
        const error = new ApiError(422, "Validation failed", details);

        assert.deepEqual(error.error, details);
    });

    it("keeps the stack trace", () => {
        const error = new ApiError(500, "Boom");

        assert.equal(typeof error.stack, "string");
        assert.match(error.stack, /Boom/);
    });

    describe("tojson", () => {
        it("returns a consistent error payload", () => {
            const error = new ApiError(400, "Bad request", ["invalid id"]);

            assert.deepEqual(error.tojson(), {
                success: false,
                message: "Bad request",
                data: null,
                statusCode: 400,
                error: ["invalid id"],
            });
        });

        it("returns an empty error list by default", () => {
            const error = new ApiError(418, "I am a teapot");

            assert.deepEqual(error.tojson(), {
                success: false,
                message: "I am a teapot",
                data: null,
                statusCode: 418,
                error: [],
            });
        });
    });
});
