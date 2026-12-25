import { Schema, model } from "mongoose";
import { createImageSchema, type ImageShape } from "./common.js";

export const BLOG_CATEGORIES = [
  "CAREER_TIPS",
  "EVENT_RECAP",
  "RESEARCH",
  "NOTICE",
] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const BLOG_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export interface BlogPostShape {
  title: string;
  slug: string;
  category: BlogCategory;
  excerpt: string;
  /** Sanitized Markdown. */
  contentMarkdown: string;
  coverImage: ImageShape | null;
  authorName: string;
  authorRole: string;
  publishedAt: Date | null;
  status: BlogStatus;
  createdAt: Date;
  updatedAt: Date;
}

const blogPostSchema = new Schema<BlogPostShape>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    category: { type: String, enum: BLOG_CATEGORIES, default: "CAREER_TIPS", index: true },
    excerpt: { type: String, default: "" },
    contentMarkdown: { type: String, default: "" },
    coverImage: { type: createImageSchema(), default: null },
    authorName: { type: String, default: "" },
    authorRole: { type: String, default: "" },
    publishedAt: { type: Date, default: null, index: true },
    status: { type: String, enum: BLOG_STATUSES, default: "DRAFT", index: true },
  },
  { timestamps: true, collection: "blogposts" },
);

export const BlogPostModel = model<BlogPostShape>("BlogPost", blogPostSchema);
