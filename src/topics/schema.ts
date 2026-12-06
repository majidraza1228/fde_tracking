import { z } from "zod";

/** Topic areas a Forward Deployed Engineer is typically assessed and works on. */
export const CATEGORIES = [
  "Coding",
  "System design",
  "LLMs and agents",
  "Data and SQL",
  "Cloud and infra",
  "Customer scenarios",
  "Behavioral",
] as const;

export const CategorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof CategorySchema>;

export const TopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(120),
  category: CategorySchema,
  createdAt: z.iso.datetime(),
});
export type Topic = z.infer<typeof TopicSchema>;

export const TopicListSchema = z.array(TopicSchema);
