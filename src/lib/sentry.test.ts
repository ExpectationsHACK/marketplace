import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { scrub } from "./sentry";

describe("error report scrubbing", () => {
  it("keeps the session cookie, headers, bodies and search terms out of reports", () => {
    const event = scrub({
      type: undefined,
      request: {
        url: "https://sokoni.africa/search?q=%2B2348023148890",
        cookies: { sokoni_session: "tok", sokoni_refresh: "ref" },
        headers: { cookie: "sokoni_session=tok" },
        data: "{}",
        query_string: "q=%2B234",
      },
      user: { id: "u1", ip_address: "1.2.3.4" },
      exception: { values: [{ type: "Error", value: "Chat with +234 802 314 8890 failed" }] },
      breadcrumbs: [{ message: "Calling +2348023148890" }],
    } as ErrorEvent);
    expect(event.request).toEqual({ url: "https://sokoni.africa/search", query_string: "[filtered]" });
    expect(event.user).toEqual({ id: "u1" });
    expect(event.exception?.values?.[0].value).toBe("Chat with +234••• failed");
    expect(event.breadcrumbs?.[0].message).toBe("Calling +234•••");
  });
});
