import express from "express";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '.env') });

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  next();
});

app.options("/api/ollama", (req, res) => {
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.sendStatus(204);
});

const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";

app.post("/api/ollama", async (req, res) => {
  const { model, prompt, system } = req.body || {};
  if (!model || !prompt) return res.status(400).json({ error: "Missing model or prompt" });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000); // 2 min for large models

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          ...(system ? [{ role: "system", content: system }] : []),
          { role: "user", content: prompt }
        ],
        stream: false,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const txt = await response.text();
      return res.status(502).json({ error: `Ollama error: ${response.status} ${txt}` });
    }

    const data = await response.json();
    const text = data?.message?.content ?? null;
    if (!text) return res.status(502).json({ error: "No content in Ollama response" });

    return res.json({ text });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === "AbortError") return res.status(504).json({ error: "Ollama request timed out" });
    console.error(err);
    return res.status(500).json({ error: String(err.message) });
  }
});

const port = process.env.PORT || 3002;
app.listen(port, () => {
  console.log(`BRAXTON-CONFIG server listening on http://localhost:${port}`);
});
