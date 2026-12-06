export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          created_by: string | null
          display_name: string
          email: string
          must_choose_password: boolean
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          display_name: string
          email: string
          must_choose_password?: boolean
          title?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          display_name?: string
          email?: string
          must_choose_password?: boolean
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      answers: {
        Row: {
          item_no: number
          response_id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          item_no: number
          response_id: string
          score: number
        }
        Update: {
          item_no?: number
          response_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "answers_item_no_fkey"
            columns: ["item_no"]
            isOneToOne: false
            referencedRelation: "questionnaire_items"
            referencedColumns: ["item_no"]
          },
          {
            foreignKeyName: "answers_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "responses"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor: string
          at: string
          detail: Json | null
          id: number
          ip: unknown
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          at?: string
          detail?: Json | null
          id?: number
          ip?: unknown
          target?: string | null
        }
        Update: {
          action?: string
          actor?: string
          at?: string
          detail?: Json | null
          id?: number
          ip?: unknown
          target?: string | null
        }
        Relationships: []
      }
      classes: {
        Row: {
          id: number
          instructor_id: number
          section_id: number
          semester_id: number
          subject_id: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          instructor_id: number
          section_id: number
          semester_id: number
          subject_id: number
        }
        Update: {
          id?: number
          instructor_id?: number
          section_id?: number
          semester_id?: number
          subject_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "classes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      colleges: {
        Row: {
          code: string
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: number
          name: string
        }
        Update: {
          code?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          body: string
          response_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          response_id: string
        }
        Update: {
          body?: string
          response_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: true
            referencedRelation: "responses"
            referencedColumns: ["id"]
          },
        ]
      }
      enrolments: {
        Row: {
          class_id: number
          id: number
          source: string
          student_id: number
        }
        ComputedFields: never
        Insert: {
          class_id: number
          id?: number
          source?: string
          student_id: number
        }
        Update: {
          class_id?: number
          id?: number
          source?: string
          student_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "enrolments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrolments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_periods: {
        Row: {
          cancelled_at: string | null
          closed_at: string | null
          closes_at: string | null
          created_at: string
          created_by: string | null
          id: number
          opened_at: string | null
          opens_at: string | null
          semester_id: number
          status: Database["public"]["Enums"]["period_status"]
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          closed_at?: string | null
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: number
          opened_at?: string | null
          opens_at?: string | null
          semester_id: number
          status?: Database["public"]["Enums"]["period_status"]
        }
        Update: {
          cancelled_at?: string | null
          closed_at?: string | null
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: number
          opened_at?: string | null
          opens_at?: string | null
          semester_id?: number
          status?: Database["public"]["Enums"]["period_status"]
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "evaluation_periods_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          created_at: string
          file_name: string
          id: number
          kind: string
          published_at: string | null
          report: Json | null
          semester_id: number
          status: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: number
          kind: string
          published_at?: string | null
          report?: Json | null
          semester_id: number
          status?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: number
          kind?: string
          published_at?: string | null
          report?: Json | null
          semester_id?: number
          status?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_batches_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      instructors: {
        Row: {
          academic_rank: string | null
          college_id: number
          created_at: string
          first_name: string
          id: number
          last_name: string
          middle_initial: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_rank?: string | null
          college_id: number
          created_at?: string
          first_name: string
          id?: number
          last_name: string
          middle_initial?: string | null
          updated_at?: string
        }
        Update: {
          academic_rank?: string | null
          college_id?: number
          created_at?: string
          first_name?: string
          id?: number
          last_name?: string
          middle_initial?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructors_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          failures: number
          first_failed_at: string
          key: string
          locked_until: string | null
        }
        ComputedFields: never
        Insert: {
          failures?: number
          first_failed_at?: string
          key: string
          locked_until?: string | null
        }
        Update: {
          failures?: number
          first_failed_at?: string
          key?: string
          locked_until?: string | null
        }
        Relationships: []
      }
      not_my_class: {
        Row: {
          enrolment_id: number
          marked_at: string
          period_id: number
        }
        ComputedFields: never
        Insert: {
          enrolment_id: number
          marked_at?: string
          period_id: number
        }
        Update: {
          enrolment_id?: number
          marked_at?: string
          period_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "not_my_class_enrolment_id_fkey"
            columns: ["enrolment_id"]
            isOneToOne: false
            referencedRelation: "enrolments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "not_my_class_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "evaluation_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      period_classes: {
        Row: {
          class_id: number
          period_id: number
          snapshot: Json | null
        }
        ComputedFields: never
        Insert: {
          class_id: number
          period_id: number
          snapshot?: Json | null
        }
        Update: {
          class_id?: number
          period_id?: number
          snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "period_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: true
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_classes_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "evaluation_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      period_colleges: {
        Row: {
          college_id: number
          period_id: number
        }
        ComputedFields: never
        Insert: {
          college_id: number
          period_id: number
        }
        Update: {
          college_id?: number
          period_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "period_colleges_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_colleges_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "evaluation_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      problem_reports: {
        Row: {
          category: string | null
          created_at: string
          id: number
          ip_key: string | null
          message: string
          page: string
          solved_at: string | null
          solved_by: string | null
          student_id: number | null
          typed_student_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: number
          ip_key?: string | null
          message: string
          page: string
          solved_at?: string | null
          solved_by?: string | null
          student_id?: number | null
          typed_student_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: number
          ip_key?: string | null
          message?: string
          page?: string
          solved_at?: string | null
          solved_by?: string | null
          student_id?: number | null
          typed_student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "problem_reports_solved_by_fkey"
            columns: ["solved_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "problem_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          code: string
          college_id: number
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          college_id: number
          id?: number
          name: string
        }
        Update: {
          code?: string
          college_id?: number
          id?: number
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "programs_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
      questionnaire_items: {
        Row: {
          item_no: number
          part: number
          part_title: string
          text: string
        }
        ComputedFields: never
        Insert: {
          item_no: number
          part: number
          part_title: string
          text: string
        }
        Update: {
          item_no?: number
          part?: number
          part_title?: string
          text?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: number
          last_used_at: string | null
          p256dh: string
          student_id: number
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: number
          last_used_at?: string | null
          p256dh: string
          student_id: number
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: number
          last_used_at?: string | null
          p256dh?: string
          student_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      responses: {
        Row: {
          class_id: number
          created_at: string
          enrolment_id: number | null
          id: string
          period_id: number
          status: Database["public"]["Enums"]["response_status"]
          submitted_at: string | null
          total_score: number | null
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: number
          created_at?: string
          enrolment_id?: number | null
          id?: string
          period_id: number
          status?: Database["public"]["Enums"]["response_status"]
          submitted_at?: string | null
          total_score?: number | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          class_id?: number
          created_at?: string
          enrolment_id?: number | null
          id?: string
          period_id?: number
          status?: Database["public"]["Enums"]["response_status"]
          submitted_at?: string | null
          total_score?: number | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "responses_enrolment_id_fkey"
            columns: ["enrolment_id"]
            isOneToOne: false
            referencedRelation: "enrolments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_period_id_class_id_fkey"
            columns: ["period_id", "class_id"]
            isOneToOne: false
            referencedRelation: "period_classes"
            referencedColumns: ["period_id", "class_id"]
          },
          {
            foreignKeyName: "responses_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sections: {
        Row: {
          block: string
          code: string
          college_id: number
          id: number
          program_id: number
          semester_id: number
          shift: string
          year_level: number
        }
        ComputedFields: never
        Insert: {
          block: string
          code: string
          college_id: number
          id?: number
          program_id: number
          semester_id: number
          shift?: string
          year_level: number
        }
        Update: {
          block?: string
          code?: string
          college_id?: number
          id?: number
          program_id?: number
          semester_id?: number
          shift?: string
          year_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "sections_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sections_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sections_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      semesters: {
        Row: {
          academic_year: string
          id: number
          is_current: boolean
          term: Database["public"]["Enums"]["term"]
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          id?: number
          is_current?: boolean
          term: Database["public"]["Enums"]["term"]
        }
        Update: {
          academic_year?: string
          id?: number
          is_current?: boolean
          term?: Database["public"]["Enums"]["term"]
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_notifications: {
        Row: {
          body: string
          created_at: string
          id: number
          key: string
          kind: string
          link: string
          period_id: number
          pushed_at: string | null
          read_at: string | null
          student_id: number
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: number
          key: string
          kind: string
          link: string
          period_id: number
          pushed_at?: string | null
          read_at?: string | null
          student_id: number
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: number
          key?: string
          kind?: string
          link?: string
          period_id?: number
          pushed_at?: string | null
          read_at?: string | null
          student_id?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_notifications_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "evaluation_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_notifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_sections: {
        Row: {
          section_id: number
          student_id: number
        }
        ComputedFields: never
        Insert: {
          section_id: number
          student_id: number
        }
        Update: {
          section_id?: number
          student_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_sections_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_sections_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          birthdate_hash: string | null
          claimed_at: string | null
          college_id: number
          consent_at: string | null
          created_at: string
          first_name: string
          id: number
          last_name: string
          middle_initial: string | null
          password_hash: string | null
          session_version: number
          student_id: string
          suffix: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birthdate_hash?: string | null
          claimed_at?: string | null
          college_id: number
          consent_at?: string | null
          created_at?: string
          first_name: string
          id?: number
          last_name: string
          middle_initial?: string | null
          password_hash?: string | null
          session_version?: number
          student_id: string
          suffix?: string | null
          updated_at?: string
        }
        Update: {
          birthdate_hash?: string | null
          claimed_at?: string | null
          college_id?: number
          consent_at?: string | null
          created_at?: string
          first_name?: string
          id?: number
          last_name?: string
          middle_initial?: string | null
          password_hash?: string | null
          session_version?: number
          student_id?: string
          suffix?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          college_id: number
          course_code: string
          created_at: string
          id: number
          title: string
          units: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          college_id: number
          course_code: string
          created_at?: string
          id?: number
          title: string
          units?: number | null
          updated_at?: string
        }
        Update: {
          college_id?: number
          course_code?: string
          created_at?: string
          id?: number
          title?: string
          units?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_college_id_fkey"
            columns: ["college_id"]
            isOneToOne: false
            referencedRelation: "colleges"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_check: { Args: { p_actor: string }; Returns: undefined }
      audit: {
        Args: {
          p_action: string
          p_actor: string
          p_detail?: Json
          p_target: string
        }
        Returns: undefined
      }
      bump_student_session: { Args: { p_student: number }; Returns: number }
      cancel_period: {
        Args: { p_actor: string; p_period: number }
        Returns: undefined
      }
      claim_student: {
        Args: { p_password_hash: string; p_student: number }
        Returns: number
      }
      class_snapshot: { Args: { p_class: number }; Returns: Json }
      close_due_periods: { Args: Record<PropertyKey, never>; Returns: number }
      close_period: {
        Args: { p_actor: string; p_period: number }
        Returns: undefined
      }
      course_key: { Args: { p: string }; Returns: string }
      create_period: {
        Args: {
          p_actor: string
          p_closes: string
          p_colleges: number[]
          p_opens: string
          p_term: Database["public"]["Enums"]["term"]
          p_year: string
        }
        Returns: number
      }
      ensure_section: {
        Args: {
          p_block: string
          p_program: number
          p_semester: number
          p_shift: string
          p_year: number
        }
        Returns: number
      }
      ensure_semester: {
        Args: { p_term: Database["public"]["Enums"]["term"]; p_year: string }
        Returns: number
      }
      import_check: {
        Args: { p_actor: string; p_semester: number }
        Returns: undefined
      }
      import_classes: {
        Args: {
          p_actor: string
          p_file: string
          p_rows: Json
          p_semester: number
          p_skipped?: number
        }
        Returns: Json
      }
      import_enrolments: {
        Args: {
          p_actor: string
          p_commit?: boolean
          p_file: string
          p_rows: Json
          p_semester: number
          p_skipped?: number
        }
        Returns: Json
      }
      import_finish: {
        Args: {
          p_actor: string
          p_file: string
          p_kind: string
          p_report: Json
          p_semester: number
        }
        Returns: Json
      }
      import_instructors: {
        Args: {
          p_actor: string
          p_file: string
          p_rows: Json
          p_semester: number
          p_skipped?: number
        }
        Returns: Json
      }
      import_students: {
        Args: {
          p_actor: string
          p_file: string
          p_rows: Json
          p_semester: number
          p_skipped?: number
        }
        Returns: Json
      }
      import_subjects: {
        Args: {
          p_actor: string
          p_file: string
          p_rows: Json
          p_semester: number
          p_skipped?: number
        }
        Returns: Json
      }
      open_period: {
        Args: { p_actor: string; p_period: number }
        Returns: number
      }
      period_candidate_classes: {
        Args: { p_period: number }
        Returns: number[]
      }
      period_class_count: { Args: { p_period: number }; Returns: number }
      period_class_sums: {
        Args: { p_instructor: number; p_period: number }
        Returns: {
          answers: number
          class_id: number
          forms: number
          part: number
          score_sum: number
        }[]
      }
      period_instructor_classes: {
        Args: { p_instructor: number; p_period: number }
        Returns: {
          class_id: number
          course_code: string
          due: number
          section: string
          subject_title: string
          submitted: number
        }[]
      }
      period_instructor_comments: {
        Args: { p_instructor: number; p_period: number }
        Returns: {
          body: string
        }[]
      }
      period_instructor_forms: {
        Args: { p_instructor: number; p_period: number }
        Returns: {
          class_id: number
          response_id: string
        }[]
      }
      period_instructor_progress: {
        Args: { p_period: number }
        Returns: {
          classes: number
          college_code: string
          due: number
          first_name: string
          instructor_id: number
          last_name: string
          middle_initial: string
          not_mine: number
          submitted: number
        }[]
      }
      period_instructor_sums: {
        Args: { p_period: number }
        Returns: {
          answers: number
          forms: number
          instructor_id: number
          part: number
          score_sum: number
        }[]
      }
      period_item_sums: {
        Args: { p_instructor: number; p_period: number }
        Returns: {
          forms: number
          item_no: number
          score_sum: number
        }[]
      }
      period_progress_rows: {
        Args: { p_period: number }
        Returns: {
          claimed: boolean
          due: number
          not_mine: number
          section_id: number
          started: number
          student_id: number
          submitted: number
        }[]
      }
      period_result_instructors: {
        Args: { p_period: number }
        Returns: {
          academic_rank: string
          college_code: string
          college_id: number
          college_name: string
          first_name: string
          instructor_id: number
          last_name: string
          middle_initial: string
          program_ids: number[]
        }[]
      }
      period_students_left: { Args: { p_period: number }; Returns: number }
      remove_admin: {
        Args: { p_actor: string; p_target: string }
        Returns: undefined
      }
      reset_student_password: {
        Args: { p_password_hash: string; p_student: number }
        Returns: number
      }
      set_current_semester: {
        Args: { p_actor: string; p_semester: number }
        Returns: undefined
      }
      set_problem_report_solved: {
        Args: { p_actor: string; p_report: number; p_solved: boolean }
        Returns: undefined
      }
      set_setting: {
        Args: { p_actor: string; p_key: string; p_value: Json }
        Returns: undefined
      }
      student_form_state: {
        Args: { p_class: number; p_student: number }
        Returns: Json
      }
      student_my_forms: {
        Args: { p_student: number }
        Returns: {
          answered: number
          class_id: number
          course_code: string
          instructor_first: string
          instructor_last: string
          instructor_mi: string
          section: string
          status: string
          title: string
        }[]
      }
      student_open_form: {
        Args: { p_class: number; p_student: number }
        Returns: {
          enrolment_id: number
          period_id: number
        }[]
      }
      student_receipt: { Args: { p_student: number }; Returns: Json }
      student_response: {
        Args: { p_class: number; p_student: number }
        Returns: string
      }
      student_save_answer: {
        Args: {
          p_class: number
          p_item: number
          p_score: number
          p_student: number
        }
        Returns: undefined
      }
      student_save_comment: {
        Args: { p_class: number; p_comment: string; p_student: number }
        Returns: undefined
      }
      student_set_not_mine: {
        Args: { p_class: number; p_not_mine: boolean; p_student: number }
        Returns: undefined
      }
      student_submit: {
        Args: { p_class: number; p_student: number }
        Returns: undefined
      }
      submit_problem_report: {
        Args: {
          p_category: string
          p_ip_key: string
          p_message: string
          p_page: string
          p_student: number
          p_typed: string
        }
        Returns: number
      }
      throttle_clear: { Args: { p_key: string }; Returns: undefined }
      throttle_fail: {
        Args: {
          p_key: string
          p_lock_minutes?: number
          p_max: number
          p_window_minutes?: number
        }
        Returns: string
      }
      throttle_failures: {
        Args: { p_key: string; p_window_minutes?: number }
        Returns: number
      }
      throttle_locked: { Args: { p_keys: string[] }; Returns: string }
      throttle_prune: { Args: Record<PropertyKey, never>; Returns: number }
      unclaim_student: {
        Args: { p_actor: string; p_student: number }
        Returns: undefined
      }
      update_period: {
        Args: {
          p_actor: string
          p_closes: string
          p_colleges: number[]
          p_opens: string
          p_period: number
        }
        Returns: undefined
      }
    }
    Enums: {
      period_status: "draft" | "open" | "closed" | "cancelled"
      response_status: "in_progress" | "submitted"
      term: "1st" | "2nd" | "summer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      period_status: ["draft", "open", "closed", "cancelled"],
      response_status: ["in_progress", "submitted"],
      term: ["1st", "2nd", "summer"],
    },
  },
} as const
