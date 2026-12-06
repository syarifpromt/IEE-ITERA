export type UserRole = "mahasiswa" | "dosen";

export type DevPrototypeRole = "mahasiswa" | "dosen" | "dosen_prodi_admin";

export type SubmissionStatus =
  | "submitted"
  | "grading"
  | "ai_graded"
  | "ai_failed"
  | "validated";

export type AIProviderType = "gemini" | "openai";

export interface ProfileRow {
  id: string;
  full_name: string;
  nim_nip: string;
  email: string;
  role: UserRole;
  is_prodi_admin: boolean;
  created_at: string;
}

export interface AcademicScheduleRow {
  id: string;
  course_code: string;
  course_name: string;
  sks: number;
  semester: number;
  class_parallel: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  lecturer_name: string;
  updated_by: string | null;
  created_at: string;
}

export interface BeritaAcaraRow {
  id: string;
  title: string;
  category: string;
  summary: string | null;
  pdf_url: string;
  pdf_storage_path: string;
  published_by: string | null;
  published_at: string;
}

export interface ClassRow {
  id: string;
  course_code: string;
  course_name: string;
  class_parallel: string;
  academic_year: string;
  join_code: string;
  lecturer_id: string;
  created_at: string;
}

export interface ClassMemberRow {
  id: string;
  class_id: string;
  student_id: string;
  joined_at: string;
}

export interface CourseMaterialRow {
  id: string;
  class_id: string;
  meeting_number: number | null;
  title: string;
  description: string | null;
  file_pdf_path: string;
  uploaded_by: string;
  created_at: string;
}

export interface QuestionWeight {
  number: string;
  topic?: string;
  max_points: number;
}

export interface AssignmentRow {
  id: string;
  class_id: string;
  title: string;
  instructions: string | null;
  question_pdf_path: string;
  answer_key_pdf_path: string;
  question_weights: QuestionWeight[];
  max_score: number;
  ai_grading_prompt: string | null;
  preferred_ai_provider: AIProviderType;
  due_date: string;
  allow_late_submission: boolean;
  max_pdf_size_mb: number;
  max_pdf_pages: number;
  created_at: string;
}

export type ClarityLevel = "jelas" | "cukup_terbaca" | "sulit_terbaca";

export interface AIQuestionBreakdownItem {
  question_number: string;
  max_points: number;
  awarded_points: number;
  clarity_flag: ClarityLevel;
  reasoning_for_student: string;
  internal_note_for_lecturer: string;
}

export interface AIGradingBreakdown {
  total_recommended_score: number;
  max_possible_score: number;
  handwriting_and_image_clarity: ClarityLevel;
  lecturer_summary: string;
  questions: AIQuestionBreakdownItem[];
}

export interface SubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_pdf_path: string;
  pdf_page_count: number;
  file_size_bytes: number | null;
  is_late: boolean;
  status: SubmissionStatus;
  ai_provider_used: AIProviderType | null;
  ai_model_name: string | null;
  ai_score: number | null;
  ai_breakdown: AIGradingBreakdown | Record<string, unknown> | null;
  ai_error_message: string | null;
  final_score: number | null;
  student_feedback:
    | StudentFeedbackItem[]
    | { questions?: StudentFeedbackItem[] }
    | null;
  lecturer_note: string | null;
  validated_by: string | null;
  validated_at: string | null;
  submitted_at: string;
  updated_at: string;
}

export interface StudentSafeAssignmentRow {
  id: string;
  class_id: string;
  title: string;
  instructions: string | null;
  question_pdf_path: string;
  question_weights: QuestionWeight[];
  max_score: number;
  due_date: string;
  allow_late_submission: boolean;
  max_pdf_size_mb: number;
  max_pdf_pages: number;
  created_at: string;
}

export interface StudentFeedbackItem {
  question_number: string;
  max_points: number;
  awarded_points: number;
  reasoning_for_student: string;
}

export interface StudentSafeSubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_pdf_path: string;
  pdf_page_count: number;
  file_size_bytes: number | null;
  is_late: boolean;
  status: SubmissionStatus;
  final_score: number | null;
  student_feedback: StudentFeedbackItem[] | { questions?: StudentFeedbackItem[] } | null;
  lecturer_note: string | null;
  validated_at: string | null;
  submitted_at: string;
  updated_at: string;
}
