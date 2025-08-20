import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import { RecursiveUrlLoader } from "@langchain/community/document_loaders/web/recursive_url";
import { YoutubeLoader } from "@langchain/community/document_loaders/web/youtube";
import { Document } from "@langchain/core/documents";
import { OpenAIEmbeddings } from "@langchain/openai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";

export async function initIndexing(userInput) {
  let docs;

  if (userInput.endsWith('.pdf')) {
    const loader = new PDFLoader(userInput);
    docs = await loader.load();
  } else if (userInput.endsWith('.csv')) {
    const loader = new CSVLoader(userInput);
    docs = await loader.load();
  } else if (/^https?:\/\/(www\.)?youtu/.test(userInput)) {
    const loader = YoutubeLoader.createFromUrl(userInput, {
      language: "en",
      addVideoInfo: true,
    });
    docs = await loader.load();
  } else if (/^https?:\/\//.test(userInput)) {
    const loader = new RecursiveUrlLoader(userInput, { maxDepth: 1 });
    docs = await loader.load();
  } else if (typeof userInput === 'string') {
    docs = [new Document({ pageContent: userInput })];
  } else {
    throw new Error("Unsupported input type.");
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 2000,
    chunkOverlap: 200,
  });
  const splitDocs = await splitter.splitDocuments(docs);

  const embeddings = new OpenAIEmbeddings({
    model: "text-embedding-3-large"
  });

  await QdrantVectorStore.fromDocuments(splitDocs, embeddings, {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    collectionName: "notebookllm",
  });

  console.log('✅ Indexing complete.');
}
