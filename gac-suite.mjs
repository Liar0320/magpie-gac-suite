const PROVIDER = "gac-suite"
const HOST_DEFAULT = "https://gaccode.com"
const ICON = "https://gaccode.com/favicon.png"

const ANTHROPIC = "@ai-sdk/anthropic"
const RESPONSES = "@ai-sdk/openai"
const GOOGLE = "@ai-sdk/google"
const FELL_BACK = Symbol.for("magpie.fellBack")

function routeFor(family, host = HOST_DEFAULT) {
  if (family === "claude") return { npm: ANTHROPIC, api: `${host}/claudecode/v1` }
  if (family === "codex") return { npm: RESPONSES, api: `${host}/codex/v1` }
  if (family === "gemini") return { npm: GOOGLE, api: `${host}/gemini/v1beta` }
  throw new Error(`Unknown GAC family: ${family}`)
}

function hostOf(auth, pluginOptions, providerOptions) {
  const raw = String(
    pluginOptions?.host ?? providerOptions?.host ?? auth?.metadata?.host ?? HOST_DEFAULT,
  ).trim() || HOST_DEFAULT
  const url = new URL(raw)
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      (url.pathname !== "/" && url.pathname !== "")) {
    throw new Error("GAC 接入点必须是无路径或凭证的 HTTPS 地址")
  }
  return url.origin
}

const CLAUDE_MODELS = [
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-fable-5", name: "Claude Fable 5", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-opus-4-7", name: "Claude Opus 4.7", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-opus-4-6", name: "Claude Opus 4.6", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-opus-4-5", name: "Claude Opus 4.5", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5", context: 200_000, output: 64_000, reasoning: true, images: true },
  { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", context: 200_000, output: 64_000, reasoning: false, images: true },
].map((m) => ({ ...m, family: "claude" }))

const CODEX_MODELS = [
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6.2-astra", name: "GPT-6.2 Astra", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6.1-sol", name: "GPT-6.1 Sol", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6-astra", name: "GPT-6 Astra", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6-sol", name: "GPT-6 Sol", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-6-luna", name: "GPT-6 Luna", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-5.6-sol", name: "GPT-5.6 Sol", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-5.6-terra", name: "GPT-5.6 Terra", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-5.6-luna", name: "GPT-5.6 Luna", context: 400_000, output: 128_000, reasoning: true, images: true },
  { id: "gpt-5.5", name: "GPT-5.5", context: 400_000, output: 128_000, reasoning: true, images: true },
].map((m) => ({ ...m, family: "codex" }))

const GEMINI_MODELS = [
  { id: "gemini-3-pro-high", name: "Gemini 3 Pro High", context: 1_000_000, output: 65_536, reasoning: true, images: true },
  { id: "gemini-3-pro-low", name: "Gemini 3 Pro Low", context: 1_000_000, output: 65_536, reasoning: true, images: true },
  { id: "gemini-3-flash", name: "Gemini 3 Flash", context: 1_000_000, output: 65_536, reasoning: true, images: true },
  { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", context: 1_000_000, output: 65_536, reasoning: true, images: true },
  { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", context: 1_000_000, output: 65_536, reasoning: true, images: true },
].map((m) => ({ ...m, family: "gemini" }))

const DEFAULTS = [...CLAUDE_MODELS, ...CODEX_MODELS, ...GEMINI_MODELS]
const KNOWN = Object.fromEntries(DEFAULTS.map((m) => [m.id, m]))
const MODALITIES = ["text", "image", "audio", "video", "pdf"]

function configModel(m, host = HOST_DEFAULT, override = {}) {
  const route = routeFor(m.family, host)
  const variants = m.reasoning
    ? { low: {}, medium: {}, high: {}, ...(m.family === "codex" ? { xhigh: {} } : {}) }
    : {}
  return {
    name: m.name ?? KNOWN[m.id]?.name ?? m.id,
    reasoning: m.reasoning ?? false,
    tool_call: !!KNOWN[m.id],
    variants,
    ...(m.images ? { attachment: true, modalities: { input: ["text", "image"], output: ["text"] } } : {}),
    ...override,
    provider: { ...route, ...(override.provider ?? {}) },
    limit: { context: m.context ?? 0, output: m.output ?? 0, ...(override.limit ?? {}) },
  }
}

function runtimeModel(m, host = HOST_DEFAULT, providerID = PROVIDER, override = {}) {
  const cfg = configModel(m, host, override)
  const toFlags = (list) => list
    ? Object.fromEntries(MODALITIES.map((k) => [k, list.includes(k)]))
    : { text: true }
  return {
    id: m.id,
    providerID,
    name: cfg.name,
    api: { id: cfg.id ?? m.id, url: cfg.provider.api, npm: cfg.provider.npm },
    status: "active",
    headers: { ...(cfg.headers ?? {}) },
    options: { ...(cfg.options ?? {}) },
    cost: {
      input: cfg.cost?.input ?? 0,
      output: cfg.cost?.output ?? 0,
      cache: { read: cfg.cost?.cache_read ?? 0, write: cfg.cost?.cache_write ?? 0 },
    },
    limit: cfg.limit,
    capabilities: {
      temperature: true,
      reasoning: cfg.reasoning,
      toolcall: cfg.tool_call,
      ...(cfg.attachment !== undefined ? { attachment: cfg.attachment } : {}),
      input: toFlags(cfg.modalities?.input),
      output: toFlags(cfg.modalities?.output),
      interleaved: false,
    },
    release_date: "",
    variants: cfg.variants,
    ...(cfg.free !== undefined ? { free: cfg.free } : {}),
    ...(cfg.rate !== undefined ? { rate: cfg.rate } : {}),
    ...(cfg.rateWas !== undefined ? { rateWas: cfg.rateWas } : {}),
  }
}

function managedFamily(url) {
  if (url.hostname !== "gaccode.com" && !/^relay\d+\.gaccode\.com$/.test(url.hostname)) return null
  if (/^\/claudecode\/v1(?:\/|$)/.test(url.pathname)) return "claude"
  if (/^\/codex\/v1(?:\/|$)/.test(url.pathname)) return "codex"
  if (/^\/gemini\/v1beta(?:\/|$)/.test(url.pathname)) return "gemini"
  return null
}

async function fetchJson(url, headers = {}, signal = AbortSignal.timeout(10_000)) {
  const res = await fetch(url, {
    headers: { accept: "application/json", ...headers },
    signal,
    redirect: "error",
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function fetchFamilyCatalog(family, host, key, signal) {
  const { api } = routeFor(family, host)
  const headers = family === "gemini"
    ? (key ? { "x-goog-api-key": key } : null)
    : (key ? { authorization: `Bearer ${key}`, ...(family === "claude" ? { "x-api-key": key } : {}) } : {})
  if (!headers) throw new Error("Gemini catalog requires an API key")

  const body = await fetchJson(`${api}/models`, headers, signal)
  const rows = family === "gemini"
    ? (Array.isArray(body?.models) ? body.models : Array.isArray(body?.data) ? body.data : null)
    : (Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : null)
  if (!rows) throw new Error(`Invalid ${family} model catalog`)

  const items = []
  const seen = new Set()
  for (const row of rows) {
    const raw = family === "gemini" ? (row?.name ?? row?.id) : row?.id
    const id = typeof raw === "string" ? raw.replace(/^models\//, "").trim() : ""
    if (!id || id.includes("/") || seen.has(id)) continue
    seen.add(id)
    const displayName = row?.display_name || row?.displayName || row?.name
    items.push({
      ...(KNOWN[id] ?? {}),
      id,
      family,
      name: KNOWN[id]?.name || (typeof displayName === "string" && displayName !== `models/${id}` ? displayName : id),
    })
  }
  if (!items.length) throw new Error(`Empty ${family} model catalog`)
  return items
}

function finiteNumber(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function isJwt(value) {
  if (typeof value !== "string") return false
  const parts = value.trim().split(".")
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return false
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
    const pad = "=".repeat((4 - (b64.length % 4)) % 4)
    const parsed = JSON.parse(Buffer.from(b64 + pad, "base64").toString("utf8"))
    return !!parsed && typeof parsed === "object"
  } catch {
    return false
  }
}

function firstNonEmpty(...values) {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim()
  }
  return ""
}

function credentialsOf(auth, pluginOptions, providerOptions) {
  const rawKey = auth?.type === "api" ? firstNonEmpty(auth.key) : ""
  const parts = rawKey ? rawKey.split(/[\s,|]+/).filter(Boolean) : []
  const jwtPart = parts.find((p) => isJwt(p)) ?? ""
  const keyPart = parts.find((p) => !isJwt(p)) ?? ""
  return {
    apiKey: keyPart,
    loginToken: firstNonEmpty(
      jwtPart,
      pluginOptions?.loginToken,
      providerOptions?.loginToken,
      auth?.metadata?.loginToken,
      auth?.metadata?.token,
    ),
  }
}

function emailFromJwt(token) {
  if (!token) return ""
  try {
    const part = token.split(".")[1]
    if (!part) return ""
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/")
    const pad = "=".repeat((4 - (b64.length % 4)) % 4)
    const payload = JSON.parse(Buffer.from(b64 + pad, "base64").toString("utf8"))
    const e = payload?.email || payload?.user_email || payload?.preferred_username
    return typeof e === "string" && e.includes("@") ? e.trim() : ""
  } catch {
    return ""
  }
}

function emailFromMe(me) {
  const e = me?.user?.email || me?.email || me?.data?.user?.email || me?.data?.email
  return typeof e === "string" && e.includes("@") ? e.trim() : ""
}

function extractUsd(body) {
  if (body?.account === null) return { status: "no_account", display: "未开通" }
  const account = body?.account
  const value = finiteNumber(account?.balanceUsd)
  if (value === null) return { status: "no_field", display: "余额未知" }
  return {
    status: "ok",
    display: `$${value}${account.enabled === false ? "（已停用）" : ""}`,
  }
}

function summarizeBoosters(body, fetchError) {
  if (fetchError) return { status: "error", display: `读取失败（${fetchError}）` }
  const rows = Array.isArray(body?.boosterPacks) ? body.boosterPacks
    : Array.isArray(body?.boosters) ? body.boosters
      : Array.isArray(body?.data) ? body.data
        : Array.isArray(body?.items) ? body.items
          : Array.isArray(body) ? body : null
  if (rows === null) return { status: "missing", display: "列表未知" }
  if (!rows.length) return { status: "empty" }

  const counts = new Map()
  for (const pack of rows) {
    const rawExpiry = pack?.expiresAt ?? pack?.expires_at
    const expiry = rawExpiry ? new Date(rawExpiry).getTime() : NaN
    const used = pack?.isUsed === true || pack?.used === true
    const state = used ? "已用" : Number.isFinite(expiry) ? (expiry <= Date.now() ? "已过期" : "可用") : "有效期未知"
    counts.set(state, (counts.get(state) ?? 0) + 1)
  }
  const compact = ["可用", "已过期", "已用", "有效期未知"]
    .filter((s) => counts.has(s))
    .map((s) => `${s} ${counts.get(s)}`)
    .join(" / ")
  return { status: "ok", compact }
}

function sourceError(result) {
  const e = result?.reason
  return e?.status === 401 ? "网站凭证未获授权" : e?.message ?? "读取失败"
}

async function buildUsage(auth, pluginOptions, providerOptions) {
  const { apiKey, loginToken: token } = credentialsOf(auth, pluginOptions, providerOptions)
  if (!apiKey && !token) return { error: "未登录", windows: [], signIn: "kept" }

  const host = hostOf(auth, pluginOptions, providerOptions)
  const siteGet = (path) => fetchJson(`${HOST_DEFAULT}/api${path}`, {
    authorization: `Bearer ${token}`,
    "accept-language": "zh",
  }, AbortSignal.timeout(12_000))
  const statusGet = () => fetchJson(`${routeFor("claude", host).api}/cc-status-line`, {
    "x-api-key": apiKey,
  }, AbortSignal.timeout(12_000))

  const settled = await Promise.allSettled([
    token ? siteGet("/credits/balance") : statusGet(),
    ...(token ? [
      siteGet("/subscriptions"),
      siteGet("/me"),
      siteGet("/usd-account"),
      siteGet("/credits/booster-packs"),
      ...(apiKey ? [statusGet()] : []),
    ] : []),
  ])

  const out = { plan: "GAC Suite", windows: [], signIn: "kept" }
  const summary = []
  const notes = []
  const balanceLines = []
  let money = ""

  const status = settled[0]
  const keyStatus = token ? settled[5] : status
  const keyAccount = keyStatus?.status === "fulfilled" ? emailFromMe(keyStatus.value) : ""
  const websiteAccount = token && settled[2]?.status === "fulfilled"
    ? (emailFromMe(settled[2].value) || emailFromJwt(token))
    : ""
  const user = token ? websiteAccount : keyAccount
  if (user) out.user = user

  const sameAccount = !!websiteAccount && !!keyAccount && websiteAccount.toLowerCase() === keyAccount.toLowerCase()

  if (status.status === "fulfilled") {
    const balance = finiteNumber(status.value?.balance)
    const cap = finiteNumber(status.value?.creditCap)
    const mult = finiteNumber(status.value?.timeMultiplier?.value ??
      (sameAccount ? keyStatus.value?.timeMultiplier?.value : undefined))
    if (balance === null) {
      out.error = `${token ? "网站积分" : "积分状态"}未提供有效余额`
    } else {
      const count = cap !== null && cap > 0 ? `${balance} / ${cap}` : `${balance} 积分`
      const refillRate = finiteNumber(status.value?.refillRate ?? status.value?.creditsPerHour)
      if (refillRate !== null) summary.push(`${refillRate}/时`)
      if (mult !== null && mult > 0 && mult !== 1) summary.push(`时段 ${mult}x`)
      if (cap !== null && cap > 0) {
        out.windows.push({
          name: "积分",
          used: Math.max(0, 100 * (cap - balance) / cap),
          display: count,
          aside: true,
        })
      } else {
        balanceLines.push(count)
      }
    }
  } else {
    out.error = `${token ? "网站积分" : "积分状态"}读取失败（${status.reason?.message ?? "未知错误"}）`
  }

  if (token) {
    const [, subscription, me, usdResult, packs] = settled
    if (websiteAccount && keyAccount && !sameAccount) notes.push(`API key 账户 ${keyAccount}`)
    if (subscription.status === "fulfilled") {
      const subs = subscription.value?.subscriptions
      const first = Array.isArray(subs) ? subs[0] : null
      const plan = first?.planName ?? first?.plan ?? first?.subscription?.name ?? first?.subscription?.tier ?? first?.name ?? first?.productName
      if (typeof plan === "string") out.plan = plan
      else if (Array.isArray(subs) && !subs.length) notes.push("无订阅")
      if (typeof first?.endDate === "string") out.until = first.endDate
      if (typeof first?.autoRenew === "boolean") out.renew = first.autoRenew ? "auto" : "off"
    } else {
      notes.push(`套餐读取失败（${sourceError(subscription)}）`)
    }
    if (me.status === "rejected") notes.push(`网站账户读取失败（${sourceError(me)}）`)
    const usd = usdResult.status === "fulfilled" ? extractUsd(usdResult.value) : null
    if (!usd) notes.push(`USD 读取失败（${sourceError(usdResult)}）`)
    else if (usd.status === "ok") money = usd.display
    else if (usd.status !== "no_account") notes.push(`USD ${usd.display}`)

    const boost = packs.status === "fulfilled"
      ? summarizeBoosters(packs.value)
      : summarizeBoosters(null, sourceError(packs))
    if (boost.status !== "empty") notes.push(`加油包 ${boost.compact ?? boost.display}`)
  }

  if (out.error) return out

  const credit = out.windows[0]
  if (credit) {
    if (summary.length) credit.display += " · " + summary.join("，")
    if (notes.length) credit.display += " · " + notes.join("，")
    if (money) out.balance = money
  } else {
    const lines = [...balanceLines, money, ...summary, ...notes].filter(Boolean)
    if (lines.length) out.balance = lines.join(" · ")
  }
  return out
}

export const GacSuite = async (_ctx = {}, options = {}) => {
  let overrides = {}
  let providerOptions = {}

  return {
    config(cfg) {
      cfg.provider ??= {}
      const was = cfg.provider[PROVIDER] ?? {}
      overrides = { ...(was.models ?? {}) }
      providerOptions = { ...(was.options ?? {}) }
      const defaultHost = hostOf(undefined, options, providerOptions)
      const models = Object.fromEntries(
        DEFAULTS
          .filter((m) => !overrides[m.id]?.disabled)
          .map((m) => [m.id, configModel(m, defaultHost, overrides[m.id])]),
      )
      for (const [id, override] of Object.entries(overrides)) {
        if (!models[id] && !override?.disabled) {
          const npm = override?.provider?.npm ?? ANTHROPIC
          const family = npm === RESPONSES ? "codex" : npm === GOOGLE ? "gemini" : "claude"
          models[id] = configModel({ id, name: id, family }, defaultHost, override)
        }
      }
      cfg.provider[PROVIDER] = {
        name: "GAC Suite",
        website: HOST_DEFAULT,
        npm: ANTHROPIC,
        api: routeFor("claude", defaultHost).api,
        ...was,
        models,
      }
    },

    auth: {
      provider: PROVIDER,
      icon: ICON,
      methods: [{
        type: "api",
        label: "GAC API Key（可附带网站 JWT）",
        placeholder: "sk-xxx 或 sk-xxx eyJ...（空格分隔可同时生效）",
      }],

      async loader(getAuth) {
        const initial = await getAuth()
        const { apiKey: initKey, loginToken: initToken } = credentialsOf(initial, options, providerOptions)
        if (!initKey && !initToken) throw new Error("Sign in with a GAC API Key first")
        let geminiBearer = false
        return {
          apiKey: initKey || initToken,
          async fetch(input, init = {}) {
            const current = await getAuth()
            const { apiKey: key, loginToken } = credentialsOf(current, options, providerOptions)
            if (!key && loginToken) {
              throw new Error("当前凭证为网站 JWT，仅支持额度查询；推理请使用 GAC API Key")
            }
            if (!key) throw new Error("GAC API Key 未配置")

            const url = new URL(input instanceof Request ? input.url : String(input))
            const family = managedFamily(url)
            if (!family) throw new Error("Unexpected GAC upstream URL")

            const targetHost = new URL(hostOf(current, options, providerOptions))
            url.protocol = targetHost.protocol
            url.host = targetHost.host
            const target = input instanceof Request
              ? new Request(url, input)
              : input instanceof URL ? url : url.href

            const headers = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined))
            headers.delete("authorization")
            headers.delete("x-api-key")
            headers.delete("x-goog-api-key")
            const send = () => fetch(target, { ...init, headers, redirect: "error" })

            if (family === "gemini" && !geminiBearer) {
              headers.set("x-goog-api-key", key)
              const response = await send()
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
            if (family === "claude") headers.set("x-api-key", key)
            return send()
          },
        }
      },

      async usage(getAuth) {
        const auth = await getAuth()
        if (auth?.type !== "api" || !auth.key) return { error: "未登录", windows: [], signIn: "kept" }
        try {
          return await buildUsage(auth, options, providerOptions)
        } catch (err) {
          return { error: err?.message ?? "读取失败", windows: [], signIn: "kept" }
        }
      },
    },

    provider: {
      id: PROVIDER,
      async models(provider, { auth, signal } = {}) {
        const existing = provider?.models ?? {}
        const { apiKey: key } = credentialsOf(auth, options, providerOptions)
        const host = hostOf(auth, options, providerOptions)
        const settled = await Promise.allSettled([
          fetchFamilyCatalog("claude", host, key, signal),
          fetchFamilyCatalog("codex", host, key, signal),
          fetchFamilyCatalog("gemini", host, key, signal),
        ])

        const [claudeRes, codexRes, geminiRes] = settled
        if (claudeRes.status === "rejected" || codexRes.status === "rejected") {
          const fallback = Object.fromEntries(
            DEFAULTS
              .filter((m) => !overrides[m.id]?.disabled)
              .map((m) => [m.id, runtimeModel(m, host, provider?.id ?? PROVIDER, overrides[m.id])]),
          )
          for (const [id, m] of Object.entries(existing)) {
            if (!fallback[id] && !overrides[id]?.disabled) fallback[id] = m
          }
          fallback[FELL_BACK] = true
          return fallback
        }

        const list = [
          ...claudeRes.value,
          ...codexRes.value,
          ...(geminiRes.status === "fulfilled" ? geminiRes.value : GEMINI_MODELS),
        ]

        const ids = new Set()
        const next = {}
        for (const m of list) {
          if (ids.has(m.id)) {
            const fallback = { ...existing, [FELL_BACK]: true }
            return fallback
          }
          ids.add(m.id)
          if (overrides[m.id]?.disabled) continue
          next[m.id] = runtimeModel(m, host, provider?.id ?? PROVIDER, overrides[m.id])
        }
        return next
      },
    },
  }
}

export default {
  id: "gac-suite-auth",
  server: GacSuite,
}
