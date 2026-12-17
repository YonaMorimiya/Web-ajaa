import axios from "axios"

const RESPAN_API_KEY = "4Dd8yUCh.U3pgviOdGU1YZYLwFQ3a4t3HWXty8JFZ"
const RESPAN_URL = "https://gateway.respan.ai/v1/chat/completions"

const FREE_MODELS = [
  "google_gemini_ai/gemini-4-carbon:free",
  "gemini-4-carbon:free",
  "google_gemini_ai/gemini-2.5-flash:free",
  "meta_llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "mistralai/mistral-large:free",
]

async function tryRespanModel(modelName, prompt, systemPrompt) {
  const res = await axios.post(
    RESPAN_URL,
    {
      model: modelName,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${RESPAN_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 6000,
    }
  )

  const content = res.data?.choices?.[0]?.message?.content
  if (!content || !String(content).trim()) {
    throw new Error(`Empty response from ${modelName}`)
  }
  return {
    reply: String(content).trim(),
    model: modelName,
    provider: "respan",
  }
}

async function tryPollinations(prompt, systemPrompt) {
  try {
    const res = await axios.post(
      "https://text.pollinations.ai/",
      {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
        model: "openai",
        seed: Math.floor(Math.random() * 1000000),
      },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 6000,
      }
    )
    const text = typeof res.data === "string" ? res.data : JSON.stringify(res.data)
    if (text && text.trim()) {
      return {
        reply: text.trim(),
        model: "pollinations/openai",
        provider: "pollinations-post",
      }
    }
  } catch {}

  const getRes = await axios.get(
    `https://text.pollinations.ai/${encodeURIComponent(prompt)}`,
    { timeout: 6000 }
  )
  const getText = typeof getRes.data === "string" ? getRes.data : JSON.stringify(getRes.data)
  if (!getText || !getText.trim()) {
    throw new Error("Empty response from pollinations GET")
  }
  return {
    reply: getText.trim(),
    model: "pollinations/default",
    provider: "pollinations-get",
  }
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()

  const body = req.method === "POST" ? req.body || {} : {}
  const prompt = String(
    body.prompt || body.q || body.text || req.query?.prompt || req.query?.q || req.query?.text || ""
  ).trim()
  const systemPrompt = String(
    body.system || req.query?.system || "Kamu adalah asisten AI yang cerdas, ramah, dan membantu."
  ).trim()

  if (!prompt) {
    return res.status(400).json({
      status: false,
      message: "Parameter 'prompt' wajib diisi.",
    })
  }

  try {
    const respanResult = await Promise.any(
      FREE_MODELS.map((model) => tryRespanModel(model, prompt, systemPrompt))
    )
    return res.status(200).json({
      status: true,
      provider: respanResult.provider,
      model: respanResult.model,
      prompt,
      reply: respanResult.reply,
    })
  } catch (aggErr) {
    try {
      const fallbackResult = await tryPollinations(prompt, systemPrompt)
      return res.status(200).json({
        status: true,
        provider: fallbackResult.provider,
        model: fallbackResult.model,
        prompt,
        reply: fallbackResult.reply,
      })
    } catch (fbErr) {
      const details = (aggErr?.errors || []).map((e) => e?.response?.data?.error?.message || e?.message || String(e))
      return res.status(502).json({
        status: false,
        message: "Respan AI dan fallback Pollinations sama-sama gagal merespons.",
        respanErrors: details.slice(0, 3),
        fallbackError: fbErr?.message || String(fbErr),
      })
    }
  }
}
