import { runScenario, type SimRequest } from "./engine";

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<SimRequest>) => void) | null;
  postMessage: (data: unknown) => void;
};

ctx.onmessage = (event: MessageEvent<SimRequest>) => {
  try {
    const result = runScenario(event.data, (done, total) => {
      ctx.postMessage({ type: "progress", done, total });
    });
    ctx.postMessage({ type: "result", result });
  } catch (error) {
    ctx.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
