import { MemoryQueueAdapter } from "./memory.adapter";

describe("MemoryQueueAdapter", () => {
  let queue: MemoryQueueAdapter;

  beforeEach(() => {
    queue = new MemoryQueueAdapter();
  });

  afterEach(async () => {
    await queue.disconnect();
  });

  it("delivers published jobs to subscribers", async () => {
    const received: string[] = [];
    await queue.subscribe("health-check", async (payload: { message: string }) => {
      received.push(payload.message);
    });

    await queue.publish({
      name: "health-check",
      payload: { message: "queued" },
    });

    expect(received).toEqual(["queued"]);
  });

  it("pings successfully", async () => {
    await expect(queue.ping()).resolves.toBe(true);
  });
});
