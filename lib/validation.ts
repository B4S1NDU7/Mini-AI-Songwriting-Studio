import { z } from "zod";

const shortText = (max: number) => z.string().trim().min(1).max(max);

export const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
  adultConfirmed: z.literal(true),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

const shared = {
  genre: shortText(40),
  mood: shortText(40),
};

export const generateSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("lyrics"),
    topic: shortText(500),
    genre: shared.genre,
    mood: shared.mood,
    language: shortText(40),
  }),
  z.object({
    kind: z.literal("prompt"),
    idea: shortText(500),
    genre: shared.genre,
    mood: shared.mood,
    instruments: z.array(shortText(40)).min(1).max(8),
    vocalStyle: shortText(60),
    energy: shortText(40),
  }),
]);
