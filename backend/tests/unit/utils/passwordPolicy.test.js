import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { passwordPolicy } from "../../../src/utils/passwordPolicy.js";
import {
    minPasswordLength,
    maxPasswordLength,
} from "../../../src/constants.js";

describe("passwordPolicy", () => {
    describe("required password", () => {
        for (const value of [undefined, null, ""]) {
            it(`rejects ${value === "" ? "an empty string" : String(value)}`, () => {
                assert.deepEqual(passwordPolicy(value), {
                    error: "Password is required",
                    success: false,
                });
            });
        }
    });

    it("rejects a non-string password", () => {
        for (const value of [123, {}, [], true, Symbol("pw")]) {
            assert.deepEqual(passwordPolicy(value), {
                error: "Password must be a string",
                success: false,
            });
        }
    });

    it("rejects a whitespace-only password", () => {
        assert.deepEqual(passwordPolicy("        "), {
            error: "Password cannot be empty",
            success: false,
        });
    });

    it("rejects a password shorter than the minimum length", () => {
        const password = "Ab1!".padEnd(minPasswordLength - 1, "x");

        assert.deepEqual(passwordPolicy(password), {
            error: `Password must be at least ${minPasswordLength} characters long`,
            success: false,
        });
    });

    it("accepts a password exactly at the minimum length", () => {
        const password = "Ab1!xY9z";

        assert.equal(password.length, minPasswordLength);
        assert.deepEqual(passwordPolicy(password), {
            error: null,
            success: true,
        });
    });

    it("accepts a password exactly at the maximum length", () => {
        const password = "Ab1!xY9zQw2#eR4$tUvW";

        assert.equal(password.length, maxPasswordLength);
        assert.deepEqual(passwordPolicy(password), {
            error: null,
            success: true,
        });
    });

    it("rejects a password longer than the maximum length", () => {
        const password = "Ab1!xY9zQw2#eR4$tUvW!";

        assert.equal(password.length, maxPasswordLength + 1);
        assert.deepEqual(passwordPolicy(password), {
            error: `Password must be no more than ${maxPasswordLength} characters long`,
            success: false,
        });
    });

    describe("sequential characters", () => {
        for (const password of [
            "abcdefgh",
            "hgfedcba",
            "12345678",
            "87654321",
        ]) {
            it(`rejects "${password}"`, () => {
                assert.deepEqual(passwordPolicy(password), {
                    error: "password cannot be sequential characters",
                    success: false,
                });
            });
        }

        it("accepts a password that is only partly sequential", () => {
            assert.deepEqual(passwordPolicy("Abc1!xY9"), {
                error: null,
                success: true,
            });
        });
    });

    describe("repeated characters", () => {
        it("rejects six or more identical characters in a row", () => {
            assert.deepEqual(passwordPolicy("aaaaaaaa"), {
                error: "password cannot have more than 5 repeated characters",
                success: false,
            });
        });

        it("accepts exactly five identical characters in a row", () => {
            assert.deepEqual(passwordPolicy("aaaaaB1!"), {
                error: null,
                success: true,
            });
        });
    });

    describe("leading and trailing spaces", () => {
        it("rejects a leading space", () => {
            assert.deepEqual(passwordPolicy(" Ab1!xY9z"), {
                error: "password cannot have leading or trailing spaces",
                success: false,
            });
        });

        it("rejects a trailing space", () => {
            assert.deepEqual(passwordPolicy("Ab1!xY9z "), {
                error: "password cannot have leading or trailing spaces",
                success: false,
            });
        });

        it("accepts an internal space", () => {
            assert.deepEqual(passwordPolicy("Ab1! xY9z"), {
                error: null,
                success: true,
            });
        });
    });

    it("accepts a valid password", () => {
        assert.deepEqual(passwordPolicy("Ab1!xY9z"), {
            error: null,
            success: true,
        });
    });
});
