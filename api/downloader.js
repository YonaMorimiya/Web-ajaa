import axios from "axios"

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()
  const rawUrl = String((req.method === "POST" ? req.body?.url : req.query?.url) || "").trim()
  if (!rawUrl) {
    return res.status(400).json({ status: false, message: "Parameter 'url' wajib diisi." })
  }

  try {
    let parsed
    try {
      parsed = new URL(rawUrl)
    } catch {
      return res.status(400).json({ status: false, message: "Format URL tidak valid." })
    }

    if (/youtu\.be|youtube\.com/i.test(parsed.hostname)) {
      const oembed = await axios.get("https://www.youtube.com/oembed", {
        params: { url: rawUrl, format: "json" },
        timeout: 10000,
      })
      const videoId =
        parsed.searchParams.get("v") ||
        parsed.pathname.split("/").filter(Boolean).pop() ||
        null

      return res.status(200).json({
        status: true,
        provider: "youtube-oembed",
        note: "Lingkungan serverless Vercel tidak menjalankan binary yt-dlp; gunakan metadata & id untuk integrasi client/API eksternal.",
        data: {
          id: videoId,
          title: oembed.data?.title || null,
          author: oembed.data?.author_name || null,
          thumbnail: oembed.data?.thumbnail_url || null,
          url: rawUrl,
        },
      })
    }

    const head = await axios.get(rawUrl, {
      timeout: 12000,
      maxRedirects: 5,
      validateStatus: (s) => s >= 200 && s < 400,
    })

    return res.status(200).json({
      status: true,
      provider: "direct-check",
      url: rawUrl,
      finalUrl: head.request?.res?.responseUrl || rawUrl,
      contentType: head.headers?.["content-type"] || null,
      contentLength: head.headers?.["content-length"] ? Number(head.headers["content-length"]) : null,
    })
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: err?.message || "Gagal memproses URL downloader.",
    })
  }
}
