import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './cloudflare/worker.js' with { type: 'cf-worker' }

export default defineConfig({
  accountId: 'd37edcc2a3a79f5a6df92ad287430b02',
  worker: {
    name: 'moby-thesaurus',
    entrypoint,
    compatibilityDate: '2026-12-28',
    domains: ['moby-thesaurus.org', 'www.moby-thesaurus.org'],
    workersDev: true,
    env: {
      DB: bindings.d1({
        id: 'f6daa873-b340-4b75-9640-5fdb856d81f8',
        name: 'moby-thesaurus'
      }),
      VISITS: bindings.analyticsEngineDataset({
        name: 'moby_visits'
      }),
      ANALYTICS: bindings.analyticsSql(),
      STATS_KEY: bindings.secret()
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.01 }
    }
  }
})
