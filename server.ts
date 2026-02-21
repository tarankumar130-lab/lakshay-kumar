import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import Database from "better-sqlite3";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

const db = new Database("creator_spark.db");

// Initialize DB
db.exec(`
  CREATE TABLE IF NOT EXISTS daily_topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT UNIQUE,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Migration: Add image_url if it doesn't exist
try {
  db.exec("ALTER TABLE daily_topics ADD COLUMN image_url TEXT");
} catch (e) {
  // Column likely already exists
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
  });

  app.get("/api/daily-topics", (req, res) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const existing = db.prepare("SELECT content, image_url FROM daily_topics WHERE date = ?").get(today) as { content: string, image_url: string } | undefined;

      if (existing) {
        return res.json({ content: existing.content, imageUrl: existing.image_url });
      }
      res.json({ content: null, imageUrl: null });
    } catch (error) {
      console.error("DB Fetch Error:", error);
      res.status(500).json({ error: "Internal server error during fetch" });
    }
  });

  app.post("/api/daily-topics", (req, res) => {
    const { content, imageUrl } = req.body;
    const today = new Date().toISOString().split("T")[0];
    
    if (!content) {
      return res.status(400).json({ error: "Content is required" });
    }

    try {
      db.prepare("INSERT OR REPLACE INTO daily_topics (date, content, image_url) VALUES (?, ?, ?)").run(today, content, imageUrl);
      res.json({ success: true });
    } catch (error) {
      console.error("DB Save Error:", error);
      res.status(500).json({ error: "Failed to save topics" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
