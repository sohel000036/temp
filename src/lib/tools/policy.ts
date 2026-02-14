import { MongoClient } from "mongodb";
import { GoogleGenerativeAI, TaskType } from "@google/generative-ai";

type PolicyEmbeddingItem = {
  section: string;
  category: string;
  content: string;
  metadata?: {
    handoff_trigger?: string | null;
    action_required?: string | null;
    agent_bridge?: string | null;
  };
};

function fallbackPolicyContext(query: string): string {
  const q = query.toLowerCase();

  if (q.includes("refund") || q.includes("feasibility")) {
    return "Slnko provides a 10-day preliminary scrutiny and refunds token money when feasibility is marked NO.";
  }

  if (q.includes("day") || q.includes("timeline") || q.includes("commission")) {
    return "Slnko follows a 91-day commissioning timeline with phased execution.";
  }

  return "Slnko policy guidance is temporarily unavailable. Please verify vector embedding model and index dimensions.";
}

function formatRetrievedContext(items: PolicyEmbeddingItem[]): string {
  return items
    .map((item, i) => {
      const bridge = item.metadata?.agent_bridge ? ` Agent bridge: ${item.metadata.agent_bridge}.` : "";
      const action = item.metadata?.action_required ? ` Action required: ${item.metadata.action_required}.` : "";
      return `${i + 1}. [${item.section}] (${item.category}) ${item.content}${bridge}${action}`;
    })
    .join("\n");
}

function parseVectorDimensions(): number {
  const raw = process.env.POLICY_VECTOR_DIMENSIONS || "768";
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 768;
}

export async function policyTool(query: string): Promise<string> {
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  const mongoUri = process.env.POLICY_VECTOR_MONGODB_URI || process.env.MONGODB_URI2;
  const dbName = process.env.POLICY_VECTOR_DB || process.env.MONGODB_VECTOR_DB || process.env.MONGODB_DB || "langgraph_multi_agent";
  const collectionName = process.env.POLICY_VECTOR_COLLECTION || "slnko_data";
  const indexName = process.env.POLICY_VECTOR_INDEX || "vector_index";
  const embeddingModelName = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const vectorDimensions = parseVectorDimensions();

  if (!apiKey || !mongoUri) {
    return fallbackPolicyContext(query);
  }

  const mongoClient = new MongoClient(mongoUri);

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const embeddingModel = genAI.getGenerativeModel({ model: embeddingModelName });

    const embeddingRequest = {
      content: { role: "user", parts: [{ text: query }] },
      taskType: TaskType.RETRIEVAL_QUERY,
      outputDimensionality: vectorDimensions,
    } as unknown as Parameters<typeof embeddingModel.embedContent>[0];

    const embeddingResult = await embeddingModel.embedContent(embeddingRequest);

    const queryEmbedding = embeddingResult.embedding.values || [];
    console.log(`[PolicyTool] Generated query embedding. Dimensions: ${queryEmbedding.length}`);

    if (queryEmbedding.length !== vectorDimensions) {
      throw new Error(
        `Query embedding dimension mismatch: expected ${vectorDimensions}, got ${queryEmbedding.length}`,
      );
    }

    await mongoClient.connect();
    const collection = mongoClient.db(dbName).collection(collectionName);

    const pipeline = [
      {
        $vectorSearch: {
          index: indexName,
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: 100,
          limit: 3,
        },
      },
      {
        $project: {
          _id: 0,
          section: 1,
          category: 1,
          content: 1,
          metadata: 1,
        },
      },
    ];

    const results = (await collection.aggregate(pipeline).toArray()) as PolicyEmbeddingItem[];

    if (results.length === 0) {
      console.warn("[PolicyTool] Vector search returned no documents.");
      return fallbackPolicyContext(query);
    }

    return formatRetrievedContext(results);
  } catch (error) {
    console.error("[PolicyTool] Execution Error:", error);
    return fallbackPolicyContext(query);
  } finally {
    await mongoClient.close().catch(() => undefined);
  }
}
