/** EWT 作业 */
export interface Homework {
  homeworkId: number;
  title: string;
  startTime: number;
  endTime: number;
}

/** EWT 任务（作业下的一个条目） */
export interface Task {
  contentId: string;
  taskId: string;
  lessonId?: string;
  title: string;
  contentTypeName: string; // "试卷" | "课程讲" | "FM" | ...
  contentType: number;
  contentUrl: string;
  questionCount?: number;
  ratio?: number;
  finished?: boolean;
  subjectName?: string;
  homeworkId: number;
}

/** 独立试卷（展示用） */
export interface Paper {
  homeworkId: number;
  homeworkTitle: string;
  paperId: string;
  title: string;
  questionCount: number | string;
  ratio?: number;
  date?: string;
  subjectName?: string;
}
