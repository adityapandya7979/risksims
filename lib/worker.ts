import { simulate } from "./model";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      result: simulate(data.dataset, data.config, (p) =>
        self.postMessage({ progress: p }),
      ),
    });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
