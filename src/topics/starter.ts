import type { Category } from "./schema";

/** Starter FDE topic pack shown on first run: two topics per category. */
export const STARTER_TOPICS: readonly { title: string; category: Category }[] = [
  { title: "Arrays, hashing and two pointers", category: "Coding" },
  { title: "Graphs, BFS and DFS", category: "Coding" },
  { title: "Design a rate limiter", category: "System design" },
  { title: "Caching and consistency trade-offs", category: "System design" },
  { title: "Prompting and evaluation", category: "LLMs and agents" },
  { title: "Retrieval-augmented generation (RAG)", category: "LLMs and agents" },
  { title: "SQL joins and window functions", category: "Data and SQL" },
  { title: "Data modelling for analytics", category: "Data and SQL" },
  { title: "Containers and Kubernetes basics", category: "Cloud and infra" },
  { title: "Networking, DNS and load balancers", category: "Cloud and infra" },
  { title: "Scoping a customer pilot", category: "Customer scenarios" },
  { title: "Debugging a production issue on-site", category: "Customer scenarios" },
  { title: "Tell me about a conflict", category: "Behavioral" },
  { title: "Handling ambiguous requirements", category: "Behavioral" },
];
