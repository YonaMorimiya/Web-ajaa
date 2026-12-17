import { createCanvas } from "@napi-rs/canvas"

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean)
  const lines = []
  let cur = ""
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width <= maxWidth) {
      cur = next
    } else {
      if (cur) lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines.length ? lines : ["Rikka Morimiya"]
}

export default function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()
  const body = req.method === "POST" ? req.body || {} : {}
  const text = String(body.text || req.query?.text || "Rikka Morimiya").trim().slice(0, 240)
  const author = String(body.author || req.query?.author || "Lizetta Morimiya").trim().slice(0, 80)
  const format = String(body.format || req.query?.format || "json").toLowerCase()

  const width = 1080
  const height = 1080
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext("2d")

  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, "#0b1021")
  bg.addColorStop(0.55, "#161b33")
  bg.addColorStop(1, "#090c18")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  ctx.strokeStyle = "rgba(130, 170, 255, 0.25)"
  ctx.lineWidth = 4
  ctx.strokeRect(48, 48, width - 96, height - 96)

  ctx.fillStyle = "#82aaff"
  ctx.font = "bold 28px monospace"
  ctx.fillText("MAKER · RIKKA CARD", 96, 128)

  ctx.fillStyle = "#e6edf3"
  ctx.font = "bold 54px sans-serif"
  const wrapped = wrapLines(ctx, text, width - 192).slice(0, 7)
  let y = 320
  for (const line of wrapped) {
    ctx.fillText(line, 96, y)
    y += 74
  }

  ctx.fillStyle = "#c792ea"
  ctx.font = "600 30px sans-serif"
  ctx.fillText(`— ${author}`, 96, Math.min(height - 170, y + 36))

  ctx.fillStyle = "rgba(230, 237, 243, 0.34)"
  ctx.font = "20px monospace"
  ctx.fillText("Rikka Morimiya by Lizetta Morimiya", 96, height - 86)

  const pngBuffer = canvas.toBuffer("image/png")

  if (format === "png" || format === "image") {
    res.setHeader("Content-Type", "image/png")
    return res.status(200).send(pngBuffer)
  }

  return res.status(200).json({
    status: true,
    type: "quote-card",
    text,
    author,
    mimeType: "image/png",
    imageBase64: pngBuffer.toString("base64"),
  })
}
