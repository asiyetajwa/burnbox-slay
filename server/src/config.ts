// Settings, all from the environment. The inference key is read here and nowhere else.
import { resolve } from 'node:path';

const env = process.env;
const num = (v: string | undefined, d: number): number => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  port: num(env.PORT, 8080),
  host: env.HOST ?? '0.0.0.0',
  dataDir: resolve(env.DATA_DIR ?? 'data'),
  samplesDir: resolve(env.SAMPLES_DIR ?? 'samples'),
  webDir: resolve(env.WEB_DIR ?? 'web'),

  // The detonation box.
  boxImage: env.BOX_IMAGE ?? 'burnbox-box:latest',
  browserImage: env.BROWSER_IMAGE ?? 'burnbox-browser:latest',
  labNetwork: env.LAB_NETWORK ?? 'burnbox-lab',
  gateUrl: env.GATE_URL ?? '', // e.g. http://gate:3128 lets link boxes read real sites; empty keeps links lab-only
  runtime: env.SANDBOX_RUNTIME ?? '', // "runsc" for gVisor when installed on the host
  limits: {
    memory: env.BOX_MEMORY ?? '256m',
    cpus: env.BOX_CPUS ?? '0.5',
    pids: num(env.BOX_PIDS, 128),
    seconds: num(env.BOX_SECONDS, 20),
    hostSeconds: num(env.BOX_HOST_SECONDS, 60),
  },
  maxUpload: num(env.MAX_UPLOAD_MB, 25) * 1024 * 1024,
  maxConcurrent: num(env.MAX_CONCURRENT_RUNS, 2),

  // Inference through any OpenAI-compatible base URL. STUB_LLM=1 writes verdicts from the rules alone, without a model.
  llm: {
    // The demo host calls Vertex AI with its own service account (no key to store). INFERENCE_ROUTE=key uses the
    // OpenAI-compatible base URL and MODEL_API_KEY instead; STUB_LLM=1 writes every verdict from the rules alone.
    route: env.INFERENCE_ROUTE === 'key' ? ('key' as const) : ('vertex' as const),
    stub: env.STUB_LLM === '1' || (env.INFERENCE_ROUTE === 'key' && !env.MODEL_API_KEY),
    vertex: {
      project: env.VERTEX_PROJECT ?? 'onecircleplus',
      location: env.VERTEX_LOCATION ?? 'global',
      models: (env.VERTEX_MODELS ?? 'gemini-3.5-flash-lite,gemini-3.7-flash').split(',').map((m) => m.trim()).filter(Boolean),
      metadataUrl: env.METADATA_TOKEN_URL ?? 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    },
    baseUrl: (env.MODEL_BASE_URL ?? '').replace(/\/+$/, ''), // no trailing slash: paths are appended
    model: env.MODEL_NAME ?? '',
    timeoutMs: num(env.LLM_TIMEOUT_MS, 45000),
  },
};

export function inferenceKey(): string | undefined {
  return env.MODEL_API_KEY;
}
