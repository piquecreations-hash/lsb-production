export type Section = "intro" | "core" | "closing";

export interface Block {
  id: string;
  lessonId: string;
  title: string;
  body: string;
  minutes: number;
  section: Section;
  order: number;
}

export interface Lesson {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  blocks: Block[];
}