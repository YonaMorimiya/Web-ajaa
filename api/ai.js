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

async function askRespanAI(prompt, systemPrompt = "Kamu adalah asisten AI yang cerdas, ramah, dan membantu.") {
  let lastErrorMsg = ""

  for (const modelName of FREE_MODELS) {
    try {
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
          timeout: 45000,
        }
      )

      const content = res.data?.choices?.[0]?.message?.content
      if (content && String(content).trim()) {
        return {
          reply: String(content).trim(),
          model: modelName,
          provider: "respan",
        }
      }
    } catch (err) {
      lastErrorMsg = err?.response?.data?.error?.message || err?.message || String(err)
    }
  }

  try {
    const fallbackRes = await axios.post(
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
        timeout: 45000,
      }
    )

    const fallbackText =
      typeof fallbackRes.data === "string"
        ? fallbackRes.data
        : JSON.stringify(fallbackRes.data)

    if (fallbackText && String(fallbackText).trim()) {
      return {
        reply: String(fallbackText).trim(),
        model: "pollinations/openai",
        provider: "pollinations-fallback",
      }
    }
  } catch (err) {
    lastErrorMsg = err?.response?.data?.error?.message || err?.message || lastErrorMsg
  }

  throw new Error(`Semua model gratis Respan AI sedang di-pause oleh server. Detail: ${lastErrorMsg}`)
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
    const result = await askRespanAI(prompt, systemPrompt)
    return res.status(200).json({
      status: true,
      provider: result.provider,
      model: result.model,
      prompt,
      reply: result.reply,
    })
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: err?.message || "Gagal memproses request AI.",
    })
  }
}
