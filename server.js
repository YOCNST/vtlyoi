const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  next();
});

app.get("/api/proxy-download", async (req, res) => {
  const target = req.query.url;
  if (!target) return res.status(400).send("Falta url");

  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return res.status(400).send("URL inválida");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res.status(400).send("Protocolo no permitido");
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { "User-Agent": "BlueStreamProxy/1.0" },
    });

    if (!upstream.ok || !upstream.body) {
      return res.status(upstream.status || 502).send("Error en origen");
    }

    const contentType = upstream.headers.get("content-type") || "application/octet-stream";
    const contentLength = upstream.headers.get("content-length");

    res.setHeader("Content-Type", contentType);
    if (contentLength) res.setHeader("Content-Length", contentLength);

    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch {
    res.status(502).send("No se pudo conectar al origen");
  }
});

app.listen(PORT, () => {
  console.log(`BlueStream proxy activo en http://localhost:${PORT}`);
});
