import axios from "axios"

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()
  const body = req.method === "POST" ? req.body || {} : {}
  const prompt = String(body.prompt || body.q || req.query?.prompt || req.query?.q || "").trim()

  if (!prompt) {
    return res.status(400).json({ status: false, message: "Parameter 'prompt' wajib diisi." })
  }

  const apiKey = process.env.GEMINI_API_KEY || ""
  if (!apiKey) {
    return res.status(200).json({
      status: true,
      mode: "fallback-echo",
      note: "Set environment variable GEMINI_API_KEY di Vercel untuk respon AI penuh.",
      prompt,
      reply: `Rikka menerima prompt: "${prompt}". Tambahkan GEMINI_API_KEY di setting Vercel agar terhubung ke model AI.`,
    })
  }

  try {
    const model = String(body.model || req.query?.model || "gemini-2.5-flash").trim()
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
    const { data } = await axios.post(
      endpoint,
      {
        contents: [{ parts: [{ text: prompt }] }],
      },
      { timeout: 20000 }
    )
    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() ||
      "Tidak ada respon teks dari model."

    return res.status(200).json({
      status: true,
      model,
      prompt,
      reply,
    })
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: err?.response?.data?.error?.message || err?.message || "Gagal memanggil endpoint AI.",
    })
  }
}
