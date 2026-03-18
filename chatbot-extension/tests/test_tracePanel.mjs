import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("trace sequential numbering", () => {
  it("assigns sequential numbers across multiple append calls", () => {
    const traceLog = [];

    function appendTraceEvents(events) {
      const baseSequence = traceLog.length;
      const normalized = events.map((event, index) => ({
        sequence: baseSequence + index + 1,
        toolName: event.tool_name || "unknown",
        timestamp: event.timestamp || "",
      }));
      traceLog.push(...normalized);
    }

    appendTraceEvents([
      { tool_name: "list-views", sequence: 1, timestamp: "2026-02-18T14:32:05" },
      { tool_name: "get-view-data", sequence: 2, timestamp: "2026-02-18T14:32:06" },
    ]);

    assert.equal(traceLog[0].sequence, 1);
    assert.equal(traceLog[1].sequence, 2);

    appendTraceEvents([
      { tool_name: "query-datasource", sequence: 1, timestamp: "2026-02-18T14:33:15" },
    ]);

    assert.equal(traceLog[2].sequence, 3);
    assert.equal(traceLog.length, 3);
  });

  it("preserves timestamp from server", () => {
    const traceLog = [];
    function appendTraceEvents(events) {
      const baseSequence = traceLog.length;
      const normalized = events.map((event, index) => ({
        sequence: baseSequence + index + 1,
        timestamp: event.timestamp || "",
      }));
      traceLog.push(...normalized);
    }

    appendTraceEvents([
      { timestamp: "2026-02-18T14:32:05.123456" },
    ]);

    assert.equal(traceLog[0].timestamp, "2026-02-18T14:32:05.123456");
  });
});
