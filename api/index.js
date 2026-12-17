export default function handler(req, res) {
  res.status(200).json({
    status: true,
    name: "Rikka Morimiya Vercel API",
    author: "Lizetta Morimiya",
    watermark: "Rikka Morimiya by Lizetta Morimiya",
    endpoints: {
      downloader: "/api/downloader?url=https://...",
      tools: "/api/tools?type=romaji&text=すずめの涙",
      search: "/api/search?q=tears+of+suzume",
      maker: "/api/maker?type=quote&text=Rikka+API",
      ai: "/api/ai?prompt=halo",
    },
  })
}
