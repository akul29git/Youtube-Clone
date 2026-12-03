import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiResponse } from "../../../src/utils/apiResponse.js";

describe("ApiResponse", () => {
    describe("constructor", () => {
        it("uses the documented defaults", () => {
            const response = new ApiResponse("Operation complete");

            assert.equal(response.statusCode, 200);
            assert.equal(response.message, "Operation complete");
            assert.equal(response.success, true);
            assert.equal(response.data, null);
        });

        it("stores custom values", () => {
            const data = { id: 1, title: "note" };
            const response = new ApiResponse("Created", data, true, 201);

            assert.equal(response.statusCode, 201);
            assert.equal(response.message, "Created");
            assert.equal(response.success, true);
            assert.deepEqual(response.data, data);
        });

        it("allows success to be false", () => {
            const response = new ApiResponse("Failed", { reason: "x" }, false, 400);

            assert.equal(response.success, false);
            assert.deepEqual(response.data, { reason: "x" });
        });

        describe("status code validation", () => {
            for (const statusCode of [99, 0, -1, 500, 999]) {
                it(`rejects out-of-range status code ${statusCode}`, () => {
                    assert.throws(
                        () => new ApiResponse("message", null, true, statusCode),
                        {
                            name: "RangeError",
                            message: `Invalid status code: ${statusCode}. Status code must be an integer between 100 and 499.`,
                        },
                    );
                });
            }

            for (const statusCode of [200.5, "200", null, NaN]) {
                it(`rejects non-integer status code ${String(statusCode)}`, () => {
                    assert.throws(
                        () => new ApiResponse("message", null, true, statusCode),
                        RangeError,
                    );
                });
            }

            it("falls back to 200 when statusCode is undefined", () => {
                const response = new ApiResponse("message", null, true, undefined);

                assert.equal(response.statusCode, 200);
            });

            for (const statusCode of [100, 499]) {
                it(`accepts boundary status code ${statusCode}`, () => {
                    const response = new ApiResponse("message", null, true, statusCode);

                    assert.equal(response.statusCode, statusCode);
                });
            }
        });
    });

    describe("ok", () => {
        it("builds a default 200 response", () => {
            const response = ApiResponse.ok();

            assert.ok(response instanceof ApiResponse);
            assert.equal(response.statusCode, 200);
            assert.equal(response.message, "success");
            assert.equal(response.success, true);
            assert.equal(response.data, null);
        });

        it("accepts a message and data", () => {
            const data = [{ id: 1 }];
            const response = ApiResponse.ok("Fetched", data);

            assert.equal(response.message, "Fetched");
            assert.equal(response.statusCode, 200);
            assert.deepEqual(response.data, data);
        });
    });

    describe("created", () => {
        it("builds a default 201 response", () => {
            const response = ApiResponse.created();

            assert.ok(response instanceof ApiResponse);
            assert.equal(response.statusCode, 201);
            assert.equal(response.message, "created successfully");
            assert.equal(response.success, true);
            assert.equal(response.data, null);
        });

        it("accepts a message and data", () => {
            const data = { id: 7 };
            const response = ApiResponse.created("Note created", data);

            assert.equal(response.message, "Note created");
            assert.equal(response.statusCode, 201);
            assert.deepEqual(response.data, data);
        });
    });

    describe("tojson", () => {
        it("returns a consistent success payload", () => {
            const response = new ApiResponse("Done", { id: 1 }, true, 200);

            assert.deepEqual(response.tojson(), {
                success: true,
                message: "Done",
                data: { id: 1 },
                statusCode: 200,
            });
        });

        it("returns a consistent failure payload", () => {
            const response = new ApiResponse("Nope", null, false, 400);

            assert.deepEqual(response.tojson(), {
                success: false,
                message: "Nope",
                data: null,
                statusCode: 400,
            });
        });
    });
});
