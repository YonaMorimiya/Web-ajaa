import axios from "axios"

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()
  const q = String(req.query?.q || "").trim()
  const type = String(req.query?.type || "lyrics").toLowerCase()

  if (!q) {
    return res.status(400).json({ status: false, message: "Parameter 'q' wajib diisi." })
  }

  try {
    if (type === "wiki" || type === "wikipedia") {
      const lang = String(req.query?.lang || "id").trim()
      const { data } = await axios.get(`https://${lang}.wikipedia.org/w/api.php`, {
        params: {
          action: "query",
          list: "search",
          srsearch: q,
          format: "json",
          srlimit: 6,
        },
        timeout: 10000,
        headers: { "user-agent": "RikkaVercelAPI/1.0" },
      })
      const items = (data?.query?.search || []).map((row) => ({
        title: row.title,
        snippet: String(row.snippet || "").replace(/<[^>]+>/g, ""),
        url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(row.title.replace(/ /g, "_"))}`,
      }))
      return res.status(200).json({ status: true, type: "wikipedia", query: q, count: items.length, results: items })
    }

    const { data } = await axios.get("https://lrclib.net/api/search", {
      params: { q },
      timeout: 10000,
      headers: { "user-agent": "RikkaVercelAPI/1.0" },
    })
    const results = (Array.isArray(data) ? data : []).slice(0, 10).map((item) => ({
      id: item.id,
      trackName: item.trackName,
      artistName: item.artistName,
      albumName: item.albumName,
      duration: item.duration,
      hasSynced: Boolean(item.syncedLyrics),
      plainLyrics: item.plainLyrics || null,
      syncedLyrics: item.syncedLyrics || null,
    }))
    return res.status(200).json({ status: true, type: "lyrics", query: q, count: results.length, results })
  } catch (err) {
    return res.status(500).json({ status: false, message: err?.message || "Gagal melakukan pencarian." })
  }
}
