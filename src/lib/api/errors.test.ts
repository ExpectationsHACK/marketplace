import { describe, expect, it } from "vitest";
import { ApiError, errorMessage } from "./errors";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("ApiError.from", () => {
  it("reads the API's error body, including validation lists and codes", async () => {
    const validation = await ApiError.from(json(400, { message: ["title must be longer than or equal to 3 characters"], statusCode: 400 }));
    expect(validation).toMatchObject({ status: 400, problems: ["title must be longer than or equal to 3 characters"] });

    const coded = await ApiError.from(json(422, { code: "NAME_REQUIRED", message: "New here?" }));
    expect(coded).toMatchObject({ status: 422, code: "NAME_REQUIRED", message: "New here?" });
  });

  it("copes with a body that isn't JSON", async () => {
    const err = await ApiError.from(new Response("<html>Bad Gateway</html>", { status: 502, statusText: "Bad Gateway" }));
    expect(err).toMatchObject({ status: 502, message: "Bad Gateway" });
  });
});

describe("errorMessage", () => {
  it("shows people the API's words for 4xx, never server internals for 5xx", () => {
    expect(errorMessage(new ApiError(400, "x", undefined, ["title is too short"]))).toBe("Title is too short");
    expect(errorMessage(new ApiError(500, "PrismaClientKnownRequestError at ..."), "Try again.")).toBe("Try again.");
    expect(errorMessage(new TypeError("fetch failed"), "Check your connection.")).toBe("Check your connection.");
  });
});
