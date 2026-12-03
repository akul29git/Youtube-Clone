import { describe, it } from "node:test";
import assert from "node:assert/strict";

import asyncHandler from "../../../src/utils/asyncHandler.js";

const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

const createArgs = () => {
    const req = { method: "GET", url: "/test" };
    const res = {};
    const next = (error) => {
        next.calls.push(error);
    };
    next.calls = [];

    return { req, res, next };
};

describe("asyncHandler", () => {
    it("returns a middleware function", () => {
        const wrapped = asyncHandler(async () => {});

        assert.equal(typeof wrapped, "function");
        assert.equal(wrapped.length, 3);
    });

    it("calls the handler with req, res and next", async () => {
        const args = createArgs();
        let received;

        const wrapped = asyncHandler((req, res, next) => {
            received = { req, res, next };
        });

        wrapped(args.req, args.res, args.next);
        await flushPromises();

        assert.equal(received.req, args.req);
        assert.equal(received.res, args.res);
        assert.equal(received.next, args.next);
    });

    it("does not call next when an async handler resolves", async () => {
        const { req, res, next } = createArgs();
        const wrapped = asyncHandler(async () => "done");

        wrapped(req, res, next);
        await flushPromises();

        assert.deepEqual(next.calls, []);
    });

    it("does not call next when a sync handler returns a value", async () => {
        const { req, res, next } = createArgs();
        const wrapped = asyncHandler(() => 42);

        wrapped(req, res, next);
        await flushPromises();

        assert.deepEqual(next.calls, []);
    });

    it("forwards a rejected promise to next", async () => {
        const { req, res, next } = createArgs();
        const error = new Error("async failure");
        const wrapped = asyncHandler(async () => {
            throw error;
        });

        wrapped(req, res, next);
        await flushPromises();

        assert.equal(next.calls.length, 1);
        assert.equal(next.calls[0], error);
    });

    it("forwards a rejected promise with a non-Error value", async () => {
        const { req, res, next } = createArgs();
        const wrapped = asyncHandler(() => Promise.reject("plain rejection"));

        wrapped(req, res, next);
        await flushPromises();

        assert.deepEqual(next.calls, ["plain rejection"]);
    });

    it("does not swallow synchronous throws from the handler", () => {
        const { req, res, next } = createArgs();
        const wrapped = asyncHandler(() => {
            throw new Error("sync failure");
        });

        assert.throws(() => wrapped(req, res, next), /sync failure/);
        assert.deepEqual(next.calls, []);
    });

    it("calls next only once for a single rejection", async () => {
        const { req, res, next } = createArgs();
        const error = new Error("once");
        const wrapped = asyncHandler(() => Promise.reject(error));

        wrapped(req, res, next);
        await flushPromises();
        await flushPromises();

        assert.deepEqual(next.calls, [error]);
    });
});
