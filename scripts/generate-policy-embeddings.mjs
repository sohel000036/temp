import { readFile } from "node:fs/promises";
import path from "node:path";

import { GoogleGenerativeAI, TaskType } from "@google/generative-ai";
import { MongoClient } from "mongodb";

const projectRoot = process.cwd();
const sourcePath = path.join(projectRoot, "slnko_data.json");

async function loadLocalEnv() {
  for (const filename of [".env.local", ".env"]) {
    try {
      const file = await readFile(path.join(projectRoot, filename), "utf8");
      for (const line of file.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const [key, ...valueParts] = trimmed.split("=");
        const value = valueParts.join("=").trim().replace(/^['\"]|['\"]$/g, "");
        if (!process.env[key.trim()]) process.env[key.trim()] = value;
      }
    } catch {
      // ignore missing env files
    }
  }
}

function toDocText(item) {
  return `Section: ${item.section}\nCategory: ${item.category}\nContent: ${item.content}`;
}

function parseVectorDimensions() {
  const raw = process.env.POLICY_VECTOR_DIMENSIONS || "768";
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 768;
}

async function main() {
  await loadLocalEnv();

  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  const mongoUri = process.env.POLICY_VECTOR_MONGODB_URI || process.env.MONGODB_URI2;
  const dbName = process.env.POLICY_VECTOR_DB || process.env.MONGODB_VECTOR_DB || process.env.MONGODB_DB || "langgraph_multi_agent";
  const collectionName = process.env.POLICY_VECTOR_COLLECTION || "slnko_data";
  const embeddingModelName = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const vectorDimensions = parseVectorDimensions();

  if (!apiKey || !mongoUri) {
    throw new Error("Missing GOOGLE_API_KEY (or GEMINI_API_KEY) and/or vector Mongo URI.");
  }

  const raw = await readFile(sourcePath, "utf8");
  const records = JSON.parse(raw);

  if (!Array.isArray(records)) {
    throw new Error("slnko_data.json must contain an array.");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const embeddingModel = genAI.getGenerativeModel({ model: embeddingModelName });

  const mongoClient = new MongoClient(mongoUri);

  try {
    await mongoClient.connect();
    const collection = mongoClient.db(dbName).collection(collectionName);

    await collection.deleteMany({});

    console.log(`Ingesting ${records.length} policy records into ${dbName}.${collectionName}`);
    console.log(`Embedding model: ${embeddingModelName}`);
    console.log(`Embedding dimensions: ${vectorDimensions}`);

    for (let i = 0; i < records.length; i += 1) {
      const item = records[i];
      const textToEmbed = toDocText(item);

      const result = await embeddingModel.embedContent({
        content: { role: "user", parts: [{ text: textToEmbed }] },
        taskType: TaskType.RETRIEVAL_DOCUMENT,
        outputDimensionality: vectorDimensions,
      });

      const embedding = result.embedding.values;

      if (!embedding || embedding.length !== vectorDimensions) {
        throw new Error(
          `Embedding dimension mismatch while ingesting ${item.section}: expected ${vectorDimensions}, got ${embedding?.length ?? 0}`,
        );
      }

      await collection.insertOne({
        id: `policy-${i + 1}`,
        section: item.section,
        category: item.category,
        content: item.content,
        embedding,
        metadata: {
          handoff_trigger: item.handoff_trigger ?? null,
          action_required: item.action_required ?? null,
          agent_bridge: item.agent_bridge ?? null,
        },
        updatedAt: new Date(),
      });

      console.log(`[${i + 1}/${records.length}] Embedded: ${item.section}`);
    }

    console.log("Policy embedding ingestion complete.");
  } finally {
    await mongoClient.close();
  }
}

main().catch((error) => {
  console.error("Embedding ingestion failed:", error.message);
  process.exit(1);
});
