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

export const STATUSES = ["todo", "learning", "confident"] as const;
export const StatusSchema = z.enum(STATUSES);
export type Status = z.infer<typeof StatusSchema>;

export const MAX_TITLE = 120;
export const MAX_NOTES = 2000;
/** Notes longer than this are collapsed in the topic list. */
export const LONG_NOTES = 300;
export const MAX_CONFIDENCE = 5;
export const MAX_INTERVAL_DAYS = 180;

export const RATINGS = ["Again", "Hard", "Good", "Easy"] as const;
export const RatingSchema = z.enum(RATINGS);
export type Rating = z.infer<typeof RatingSchema>;

/** New fields have defaults and `updatedAt` falls back to `createdAt`, so scaffold data still loads. */
export const TopicSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(1).max(MAX_TITLE),
    category: CategorySchema,
    status: StatusSchema.default("todo"),
    confidence: z.number().int().min(0).max(MAX_CONFIDENCE).default(0),
    notes: z.string().max(MAX_NOTES).default(""),
    reviewCount: z.number().int().min(0).default(0),
    intervalDays: z.number().int().min(0).max(MAX_INTERVAL_DAYS).default(0),
    lastReviewedAt: z.iso.datetime().nullable().default(null),
    nextReviewOn: z.iso.date().nullable().default(null),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime().optional(),
  })
  .transform((t) => ({ ...t, updatedAt: t.updatedAt ?? t.createdAt }));
export type Topic = z.output<typeof TopicSchema>;

export const TopicListSchema = z.array(TopicSchema);

/** Filter choices are UI-only state and are never saved. */
export const ALL = "all" as const;
export const CategoryFilterSchema = z.union([z.literal(ALL), CategorySchema]);
export type CategoryFilter = z.infer<typeof CategoryFilterSchema>;
export const StatusFilterSchema = z.union([z.literal(ALL), StatusSchema]);
export type StatusFilter = z.infer<typeof StatusFilterSchema>;
