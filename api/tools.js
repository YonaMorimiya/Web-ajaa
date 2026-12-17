import axios from "axios"
import crypto from "crypto"

let kuroshiroInstance = null
let kuroshiroInitPromise = null

const KANA_MAP = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", ゐ: "wi", ゑ: "we", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o",
  ゃ: "ya", ゅ: "yu", ょ: "yo", ゎ: "wa", ゔ: "vu",
}

function fallbackRomaji(text) {
  let out = ""
  for (const ch of String(text || "").normalize("NFKC")) {
    const code = ch.charCodeAt(0)
    const hira = code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : ch
    out += KANA_MAP[hira] || hira
  }
  return out.replace(/\s+/g, " ").trim()
}

async function toRomaji(text) {
  const raw = String(text || "").normalize("NFKC").trim()
  if (!raw) return ""
  if (!/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(raw)) return raw
  try {
    if (!kuroshiroInstance && !kuroshiroInitPromise) {
      kuroshiroInitPromise = (async () => {
        const [{ default: Kuroshiro }, { default: KuromojiAnalyzer }] = await Promise.all([
          import("kuroshiro"),
          import("kuroshiro-analyzer-kuromoji"),
        ])
        const ks = new (Kuroshiro?.default || Kuroshiro)()
        await ks.init(new (KuromojiAnalyzer?.default || KuromojiAnalyzer)())
        kuroshiroInstance = ks
        return ks
      })()
    }
    const ks = await kuroshiroInitPromise
    const res = await ks.convert(raw, { to: "romaji", mode: "spaced" })
    return String(res || "").replace(/\s+/g, " ").trim()
  } catch {
    return fallbackRomaji(raw)
  }
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") return res.status(200).end()
  const body = req.method === "POST" ? req.body || {} : {}
  const type = String(body.type || req.query?.type || "romaji").toLowerCase()
  const text = String(body.text || req.query?.text || "").trim()

  if (!text) {
    return res.status(400).json({ status: false, message: "Parameter 'text' wajib diisi." })
  }

  try {
    if (type === "romaji") {
      return res.status(200).json({ status: true, type, original: text, result: await toRomaji(text) })
    }
    if (type === "translate") {
      const to = String(body.to || req.query?.to || "id").trim()
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`
      const { data } = await axios.get(url, { timeout: 10000 })
      const translated = Array.isArray(data?.[0]) ? data[0].map((item) => item?.[0] || "").join("") : ""
      return res.status(200).json({ status: true, type, to, original: text, result: translated })
    }
    if (type === "base64") {
      const mode = String(body.mode || req.query?.mode || "encode").toLowerCase()
      const out =
        mode === "decode"
          ? Buffer.from(text, "base64").toString("utf8")
          : Buffer.from(text, "utf8").toString("base64")
      return res.status(200).json({ status: true, type, mode, result: out })
    }
    if (type === "hash") {
      const algo = ["md5", "sha1", "sha256"].includes(String(body.algo || req.query?.algo || "sha256").toLowerCase())
        ? String(body.algo || req.query?.algo || "sha256").toLowerCase()
        : "sha256"
      const digest = crypto.createHash(algo).update(text).digest("hex")
      return res.status(200).json({ status: true, type, algo, result: digest })
    }

    return res.status(400).json({
      status: false,
      message: "Tipe tools tidak dikenali. Gunakan: romaji, translate, base64, hash.",
    })
  } catch (err) {
    return res.status(500).json({ status: false, message: err?.message || "Gagal menjalankan tools." })
  }
}
