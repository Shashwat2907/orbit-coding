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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      coding_accounts: {
        Row: {
          coverage: Json
          handle: string
          id: string
          last_synced_at: string | null
          provider: string
          user_id: string
        }
        Insert: {
          coverage?: Json
          handle: string
          id?: string
          last_synced_at?: string | null
          provider: string
          user_id: string
        }
        Update: {
          coverage?: Json
          handle?: string
          id?: string
          last_synced_at?: string | null
          provider?: string
          user_id?: string
        }
        Relationships: []
      }
      editor_events: {
        Row: {
          device_id: string
          episode_id: string
          event_id: string
          expires_at: string
          id: string
          kind: string
          object_key: string | null
          occurred_at: string
          payload: Json
          received_at: string
          sequence: number
          user_id: string
        }
        Insert: {
          device_id: string
          episode_id: string
          event_id: string
          expires_at?: string
          id?: string
          kind: string
          object_key?: string | null
          occurred_at: string
          payload?: Json
          received_at?: string
          sequence: number
          user_id: string
        }
        Update: {
          device_id?: string
          episode_id?: string
          event_id?: string
          expires_at?: string
          id?: string
          kind?: string
          object_key?: string | null
          occurred_at?: string
          payload?: Json
          received_at?: string
          sequence?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "editor_events_user_id_episode_id_fkey"
            columns: ["user_id", "episode_id"]
            isOneToOne: false
            referencedRelation: "learning_episodes"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      finding_submission_evidence: {
        Row: {
          finding_id: string
          problem_id: string
          submission_id: string
          user_id: string
        }
        Insert: {
          finding_id: string
          problem_id: string
          submission_id: string
          user_id: string
        }
        Update: {
          finding_id?: string
          problem_id?: string
          submission_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finding_submission_evidence_user_id_finding_id_problem_id_fkey"
            columns: ["user_id", "finding_id", "problem_id"]
            isOneToOne: false
            referencedRelation: "learning_findings"
            referencedColumns: ["user_id", "id", "problem_id"]
          },
          {
            foreignKeyName: "finding_submission_evidence_user_id_submission_id_problem__fkey"
            columns: ["user_id", "submission_id", "problem_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["user_id", "id", "problem_id"]
          },
        ]
      }
      learner_profiles: {
        Row: {
          created_at: string
          display_name: string
          replay_retention_days: number
          timezone: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          replay_retention_days?: number
          timezone?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          replay_retention_days?: number
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_episodes: {
        Row: {
          active_seconds: number
          ended_at: string | null
          id: string
          problem_id: string
          purpose: string
          purpose_source: string
          started_at: string
          timing_source: string
          user_id: string
        }
        Insert: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          problem_id: string
          purpose?: string
          purpose_source?: string
          started_at: string
          timing_source?: string
          user_id: string
        }
        Update: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          problem_id?: string
          purpose?: string
          purpose_source?: string
          started_at?: string
          timing_source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_episodes_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problem_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_findings: {
        Row: {
          category: string
          confidence: string
          correction: string | null
          created_at: string
          id: string
          model_version: string | null
          next_step: string
          observation: string
          problem_id: string
          status: string
          title: string
          uncertainty: string
          user_id: string
        }
        Insert: {
          category: string
          confidence: string
          correction?: string | null
          created_at?: string
          id?: string
          model_version?: string | null
          next_step: string
          observation: string
          problem_id: string
          status?: string
          title: string
          uncertainty: string
          user_id: string
        }
        Update: {
          category?: string
          confidence?: string
          correction?: string | null
          created_at?: string
          id?: string
          model_version?: string | null
          next_step?: string
          observation?: string
          problem_id?: string
          status?: string
          title?: string
          uncertainty?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_findings_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problem_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_outbox: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          id: string
          idempotency_key: string
          kind: string
          last_error: string | null
          leased_until: string | null
          payload: Json
          state: string
          user_id: string
        }
        Insert: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: string
          idempotency_key: string
          kind: string
          last_error?: string | null
          leased_until?: string | null
          payload: Json
          state?: string
          user_id: string
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          kind?: string
          last_error?: string | null
          leased_until?: string | null
          payload?: Json
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      problem_catalog: {
        Row: {
          difficulty: string | null
          id: string
          provider: string
          provider_key: string
          title: string
          topics: string[]
          url: string
        }
        Insert: {
          difficulty?: string | null
          id?: string
          provider: string
          provider_key: string
          title: string
          topics?: string[]
          url: string
        }
        Update: {
          difficulty?: string | null
          id?: string
          provider?: string
          provider_key?: string
          title?: string
          topics?: string[]
          url?: string
        }
        Relationships: []
      }
      problem_notes: {
        Row: {
          body: string
          problem_id: string
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          body?: string
          problem_id: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          body?: string
          problem_id?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "problem_notes_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problem_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          account_id: string
          assistance: string
          code_object_key: string | null
          code_sha256: string | null
          episode_id: string | null
          id: string
          language: string | null
          memory_bytes: number | null
          problem_id: string
          provider_submission_id: string
          recorded_at: string
          runtime_ms: number | null
          source: string
          submitted_at: string
          user_id: string
          verdict: string
          verdict_history: Json
        }
        Insert: {
          account_id: string
          assistance?: string
          code_object_key?: string | null
          code_sha256?: string | null
          episode_id?: string | null
          id?: string
          language?: string | null
          memory_bytes?: number | null
          problem_id: string
          provider_submission_id: string
          recorded_at?: string
          runtime_ms?: number | null
          source: string
          submitted_at: string
          user_id: string
          verdict: string
          verdict_history?: Json
        }
        Update: {
          account_id?: string
          assistance?: string
          code_object_key?: string | null
          code_sha256?: string | null
          episode_id?: string | null
          id?: string
          language?: string | null
          memory_bytes?: number | null
          problem_id?: string
          provider_submission_id?: string
          recorded_at?: string
          runtime_ms?: number | null
          source?: string
          submitted_at?: string
          user_id?: string
          verdict?: string
          verdict_history?: Json
        }
        Relationships: [
          {
            foreignKeyName: "submissions_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problem_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_user_id_account_id_fkey"
            columns: ["user_id", "account_id"]
            isOneToOne: false
            referencedRelation: "coding_accounts"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "submissions_user_id_episode_id_problem_id_fkey"
            columns: ["user_id", "episode_id", "problem_id"]
            isOneToOne: false
            referencedRelation: "learning_episodes"
            referencedColumns: ["user_id", "id", "problem_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      save_problem_note: {
        Args: {
          p_body: string
          p_expected_version: number
          p_problem_id: string
        }
        Returns: {
          body: string
          problem_id: string
          updated_at: string
          user_id: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "problem_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const

