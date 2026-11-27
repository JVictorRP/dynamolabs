import { describe, expect, it, vi } from "vitest";
import { createFrameLoop, type FrameLoopEnv } from "../src/lib/choreo/frame-loop";

/** Ambiente falso: quem chama avança os quadros à mão e dispara os eventos de "acordar". */
function fakeEnv() {
  let nextId = 1;
  const callbacks = new Map<number, (t: number) => void>();
  const listeners = new Map<string, Set<() => void>>();
  let t = 0;
  const env: FrameLoopEnv = {
    raf: (cb) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    },
    caf: (id) => void callbacks.delete(id),
    listen: (events, cb) => {
      for (const e of events) (listeners.get(e) ?? listeners.set(e, new Set()).get(e)!).add(cb);
      return () => events.forEach((e) => listeners.get(e)?.delete(cb));
    },
  };
  return {
    env,
    /** Roda um quadro (16,7 ms depois do anterior). */
    frame(ms = 1000 / 60) {
      t += ms;
      const due = [...callbacks.entries()];
      callbacks.clear();
      for (const [, cb] of due) cb(t);
    },
    pending: () => callbacks.size,
    emit: (event: string) => listeners.get(event)?.forEach((cb) => cb()),
    listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
}

describe("createFrameLoop", () => {
  it("runs every task's read phase before any task's write phase, in the same frame", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const log: string[] = [];
    loop.add({ read: () => log.push("a.read"), write: () => void log.push("a.write") });
    loop.add({ read: () => log.push("b.read"), write: () => void log.push("b.write") });
    f.frame();
    expect(log).toEqual(["a.read", "b.read", "a.write", "b.write"]);
  });

  it("moves the scroll first (smooth scroll), then reads, then writes", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const log: string[] = [];
    loop.add({ read: () => log.push("read"), write: () => void log.push("write") });
    loop.add({ scroll: () => void log.push("scroll") });
    f.frame();
    expect(log).toEqual(["scroll", "read", "write"]);
  });

  it("gives the tasks the elapsed time in seconds, capped at 0.1 s (a tab that was hidden must not teleport the animation)", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const dts: number[] = [];
    loop.add({ write: (_now, dt) => void dts.push(dt) });
    f.frame(16);
    f.frame(16);
    f.frame(900);
    expect(dts[1]).toBeCloseTo(0.016, 3);
    expect(dts[2]).toBe(0.1);
  });

  it("runs a frame requested during a frame at the end of that same frame, after every write", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const log: string[] = [];
    loop.add({
      write: () => {
        log.push("write");
        loop.request(() => log.push("draw"));
      },
    });
    loop.add({ write: () => void log.push("write2") });
    f.frame();
    expect(log).toEqual(["write", "write2", "draw"]);
  });

  it("runs a frame requested outside a frame on the next frame, and only once even if requested many times (same callback)", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    let draws = 0;
    const draw = () => void draws++;
    loop.request(draw);
    loop.request(draw);
    expect(draws).toBe(0);
    f.frame();
    expect(draws).toBe(1);
    f.frame();
    expect(draws).toBe(1);
  });

  it("goes to sleep after a few still frames: no requestAnimationFrame is pending while nothing moves", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    loop.add({ write: () => false });
    for (let i = 0; i < 60; i++) f.frame();
    expect(f.pending()).toBe(0);
  });

  it("keeps running while a task reports motion", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    let moving = true;
    loop.add({ write: () => moving });
    for (let i = 0; i < 100; i++) f.frame();
    expect(f.pending()).toBe(1);
    moving = false;
    for (let i = 0; i < 60; i++) f.frame();
    expect(f.pending()).toBe(0);
  });

  it("wakes up on scroll, wheel, touch, key and resize events", () => {
    for (const event of ["scroll", "wheel", "touchstart", "keydown", "resize"]) {
      const f = fakeEnv();
      const loop = createFrameLoop(f.env);
      loop.add({ write: () => false });
      for (let i = 0; i < 60; i++) f.frame();
      expect(f.pending(), event).toBe(0);
      f.emit(event);
      expect(f.pending(), event).toBe(1);
    }
  });

  it("wakes up when a new task is added or a frame is requested", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    loop.add({ write: () => false });
    for (let i = 0; i < 60; i++) f.frame();
    expect(f.pending()).toBe(0);
    loop.request(() => {});
    expect(f.pending()).toBe(1);
    for (let i = 0; i < 60; i++) f.frame();
    loop.add({ write: () => false });
    expect(f.pending()).toBe(1);
  });

  it("stops completely, and drops its listeners, when the last task is removed", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const remove = loop.add({ write: () => true });
    f.frame();
    expect(f.listenerCount()).toBeGreaterThan(0);
    remove();
    expect(f.pending()).toBe(0);
    expect(f.listenerCount()).toBe(0);
  });

  it("reports the real duration of frames in which something moved, but not the frame that woke the loop up", () => {
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    const seen: number[] = [];
    loop.onMotionFrame((ms) => seen.push(Math.round(ms)));
    let moving = true;
    loop.add({ write: () => moving });
    f.frame(16); // acordou: não conta
    f.frame(16);
    f.frame(40);
    moving = false;
    f.frame(16);
    expect(seen).toEqual([16, 40]);
  });

  it("a task that throws does not stop the others or the loop (the error is reported)", () => {
    const report = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = fakeEnv();
    const loop = createFrameLoop(f.env);
    let ran = 0;
    loop.add({
      write: () => {
        throw new Error("boom");
      },
    });
    loop.add({ write: () => void ran++ });
    expect(() => f.frame()).not.toThrow();
    f.frame();
    expect(ran).toBe(2);
    expect(report).toHaveBeenCalledTimes(2);
    report.mockRestore();
  });
});
