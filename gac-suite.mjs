const id = "gac-suite"
const icon = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCIgdmlld0JveD0iMCAwIDY0IDY0Ij48cmVjdCB4PSIxIiB5PSIxIiB3aWR0aD0iNjIiIGhlaWdodD0iNjIiIHJ4PSIxNSIgZmlsbD0iIzE0MjEzRCIvPjxwYXRoIGQ9Ik0zOSAyMWExNSAxNSAwIDEgMCAxIDIyVjMyaC05IiBmaWxsPSJub25lIiBzdHJva2U9IiNGOEZBRkMiIHN0cm9rZS13aWR0aD0iNS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSI1MCIgY3k9IjIwIiByPSIzLjUiIGZpbGw9IiM2MUUyQkEiLz48Y2lyY2xlIGN4PSI1MCIgY3k9IjMyIiByPSIzLjUiIGZpbGw9IiNGRkJEOEEiLz48Y2lyY2xlIGN4PSI1MCIgY3k9IjQ0IiByPSIzLjUiIGZpbGw9IiM5QkI3RkYiLz48L3N2Zz4="

const routes = [
  {
    npm: "@ai-sdk/openai",
    api: "https://relay01.gaccode.com/codex/v1",
    models: {
      "gpt-6.3-astra": "GPT-6.3 Astra",
      "gpt-6.2-astra": "GPT-6.2 Astra",
      "gpt-6.2-sol": "GPT-6.2 Sol",
      "gpt-6.1-sol": "GPT-6.1 Sol",
      "gpt-6.1-terra": "GPT-6.1 Terra",
    },
  },
  {
    npm: "@ai-sdk/anthropic",
    api: "https://relay01.gaccode.com/claudecode/v1",
    models: {
      "claude-sonnet-5-5": "Claude Sonnet 5.5",
      "claude-sonnet-5": "Claude Sonnet 5",
      "claude-haiku-5-5": "Claude Haiku 5.5",
    },
  },
  {
    npm: "@ai-sdk/google",
    api: "https://gaccode.com/genai/v1beta",
    models: {
      "gemini-4-neon": "Gemini 4 Neon",
      "gemini-4-carbon": "Gemini 4 Carbon",
      "gemini-4-hydrogen": "Gemini 4 Hydrogen",
    },
  },
]

export const GacSuite = async () => ({
  config(cfg) {
    cfg.provider ??= {}
    cfg.provider[id] = {
      name: "GAC Suite",
      website: "https://gaccode.com",
      models: Object.fromEntries(routes.flatMap(({ npm, api, models }) =>
        Object.entries(models).map(([model, name]) => [model, { name, provider: { npm, api } }]),
      )),
    }
  },
  auth: {
    provider: id,
    icon,
    methods: [{ type: "api", label: "GAC API Key" }],
    async loader(getAuth) {
      const key = (await getAuth())?.key
      if (!key) throw new Error("Sign in with a GAC API Key first")
      let geminiBearer = false
      return {
        async fetch(input, init) {
          const url = new URL(input)
          const route = routes.find(({ api }) => url.href.startsWith(`${api}/`))
          if (!route) throw new Error("Unexpected GAC upstream URL")

          const headers = new Headers(init.headers)
          headers.delete("authorization")
          headers.delete("x-api-key")
          headers.delete("x-goog-api-key")
          const send = () => fetch(url, { ...init, headers, redirect: "error" })

          if (route.npm === "@ai-sdk/google" && !geminiBearer) {
            headers.set("x-goog-api-key", key)
            const response = await send()
            // GAC Gemini may accept only Bearer; retry only an auth refusal.
            if (response.status !== 401 || init.signal?.aborted) return response
            headers.delete("x-goog-api-key")
            headers.set("authorization", `Bearer ${key}`)
            const retry = await send()
            if (!retry.ok) {
              await retry.body?.cancel()
              return response
            }
            geminiBearer = true
            await response.body?.cancel()
            return retry
          }
          headers.set("authorization", `Bearer ${key}`)
          if (route.npm === "@ai-sdk/anthropic") headers.set("x-api-key", key)
          return send()
        },
      }
    },
  },
  provider: {
    id,
    async models(provider, { auth, signal } = {}) {
      const existing = provider?.models ?? {}
      if (auth?.type !== "api" || !auth.key) return existing

      const key = auth.key
      const dynamicRoutes = routes.filter(({ npm }) => npm !== "@ai-sdk/google")
      const results = await Promise.all(dynamicRoutes.map(async (route) => {
        const headers = new Headers({ authorization: `Bearer ${key}` })
        if (route.npm === "@ai-sdk/anthropic") headers.set("x-api-key", key)
        try {
          const res = await fetch(`${route.api}/models`, { headers, signal, redirect: "error" })
          if (!res.ok) return { route, ok: false, items: [] }
          const json = await res.json()
          const items = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []
          return { route, ok: items.length > 0, items }
        } catch (err) {
          if (signal?.aborted) throw err
          return { route, ok: false, items: [] }
        }
      }))

      if (results.every((r) => !r.ok)) return existing

      const next = {}
      for (const [modelId, m] of Object.entries(existing)) {
        if (m?.api?.npm === "@ai-sdk/google") next[modelId] = m
      }
      for (const { route, ok, items } of results) {
        if (!ok) {
          for (const [modelId, m] of Object.entries(existing)) {
            if (m?.api?.npm === route.npm) next[modelId] = m
          }
          continue
        }
        for (const item of items) {
          const modelId = typeof item?.id === "string" ? item.id.trim() : ""
          if (!modelId) continue
          const prev = existing[modelId]
          next[modelId] = {
            ...(prev ?? {}),
            id: modelId,
            providerID: id,
            name: item.display_name || item.name || prev?.name || modelId,
            api: { id: modelId, url: route.api, npm: route.npm },
          }
        }
      }
      return next
    },
  },
})
