const id = "gac-suite"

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
})
