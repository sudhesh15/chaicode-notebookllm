import { OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";
import OpenAI from 'openai';

const client = new OpenAI();

export async function chatWithContext(userQuery) {
  const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-large"
  });

  const vectorStore = await QdrantVectorStore.fromExistingCollection(embeddings, {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    collectionName: "notebookllm",
  });

  const retriever = vectorStore.asRetriever({ k: 3 });

  const relevantChunks = await retriever.invoke(userQuery);

  const SYSTEM_PROMPT = `You are an AI assistant. Answer questions based ONLY on the provided context.

  Context:
  ${JSON.stringify(relevantChunks)}`;

  const response = await client.chat.completions.create({
    model: 'gpt-4.1',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userQuery }
    ],
  });

  return response.choices[0].message.content;
}
