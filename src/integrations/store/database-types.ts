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
      activity_logs: {
        Row: {
          action: string
          actor_email: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      ai_review_gateway_state: {
        Row: {
          blocked: boolean
          id: string
          message: string
          status: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          id: string
          message: string
          status: number
          updated_at?: string
        }
        Update: {
          blocked?: boolean
          id?: string
          message?: string
          status?: number
          updated_at?: string
        }
        Relationships: []
      }
      attendance_logs: {
        Row: {
          clock_in: string | null
          clock_out: string | null
          created_at: string
          delay_minutes: number
          duration_minutes: number
          early_leave_minutes: number
          id: string
          note: string | null
          overtime_minutes: number
          status: string
          updated_at: string
          user_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          clock_in?: string | null
          clock_out?: string | null
          created_at?: string
          delay_minutes?: number
          duration_minutes?: number
          early_leave_minutes?: number
          id?: string
          note?: string | null
          overtime_minutes?: number
          status?: string
          updated_at?: string
          user_id: string
          work_date?: string
        }
        Update: {
          clock_in?: string | null
          clock_out?: string | null
          created_at?: string
          delay_minutes?: number
          duration_minutes?: number
          early_leave_minutes?: number
          id?: string
          note?: string | null
          overtime_minutes?: number
          status?: string
          updated_at?: string
          user_id?: string
          work_date?: string
        }
        Relationships: []
      }
      chain_summaries: {
        Row: {
          auto_generated: boolean
          body: string
          chain_key: string
          created_at: string
          created_by: string
          id: string
          letter_id: string | null
          task_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_generated?: boolean
          body?: string
          chain_key?: string
          created_at?: string
          created_by?: string
          id?: string
          letter_id?: string | null
          task_id?: string | null
          updated_at?: string
        }
        Update: {
          auto_generated?: boolean
          body?: string
          chain_key?: string
          created_at?: string
          created_by?: string
          id?: string
          letter_id?: string | null
          task_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chain_summaries_letter_id_fkey"
            columns: ["letter_id"]
            isOneToOne: false
            referencedRelation: "official_letters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chain_summaries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "desk_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          body: string
          created_at: string
          created_by: string
          entity_id: string
          entity_kind: string
          id: string
          mentions: string[]
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string
          entity_id: string
          entity_kind: string
          id?: string
          mentions?: string[]
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          entity_id?: string
          entity_kind?: string
          id?: string
          mentions?: string[]
        }
        Relationships: []
      }
      desk_tasks: {
        Row: {
          assignee_id: string
          checklist: NonNullable<Json>
          completed_at: string | null
          created_at: string
          created_by: string
          description: string
          done: boolean
          due_date: string | null
          id: string
          parent_task_id: string | null
          priority: string
          progress: number
          project_id: string | null
          recurrence: string
          result_summary: string
          source_id: string | null
          source_kind: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id: string
          checklist?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          done?: boolean
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          priority?: string
          progress?: number
          project_id?: string | null
          recurrence?: string
          result_summary?: string
          source_id?: string | null
          source_kind?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string
          checklist?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string
          done?: boolean
          due_date?: string | null
          id?: string
          parent_task_id?: string | null
          priority?: string
          progress?: number
          project_id?: string | null
          recurrence?: string
          result_summary?: string
          source_id?: string | null
          source_kind?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "desk_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desk_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_attendance_settings: {
        Row: {
          flexible_grace_minutes: number
          id: string
          is_active: boolean
          monthly_leave_quota_days: number
          notes: string | null
          thursday_end_time: string | null
          updated_at: string
          user_id: string
          work_end_time: string
          work_start_time: string
        }
        ComputedFields: never
        Insert: {
          flexible_grace_minutes?: number
          id?: string
          is_active?: boolean
          monthly_leave_quota_days?: number
          notes?: string | null
          thursday_end_time?: string | null
          updated_at?: string
          user_id: string
          work_end_time?: string
          work_start_time?: string
        }
        Update: {
          flexible_grace_minutes?: number
          id?: string
          is_active?: boolean
          monthly_leave_quota_days?: number
          notes?: string | null
          thursday_end_time?: string | null
          updated_at?: string
          user_id?: string
          work_end_time?: string
          work_start_time?: string
        }
        Relationships: []
      }
      external_parties: {
        Row: {
          active: boolean
          address: string
          city: string
          created_at: string
          created_by: string
          email: string
          id: string
          kind: string
          name: string
          notes: string
          phone: string
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          city?: string
          created_at?: string
          created_by?: string
          email?: string
          id?: string
          kind?: string
          name: string
          notes?: string
          phone?: string
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string
          city?: string
          created_at?: string
          created_by?: string
          email?: string
          id?: string
          kind?: string
          name?: string
          notes?: string
          phone?: string
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_parties_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_up_logs: {
        Row: {
          contact: string
          created_at: string
          created_by: string
          document_ref: string
          follow_up_id: string
          happened_at: string
          id: string
          next_date: string | null
          outcome: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          created_by?: string
          document_ref?: string
          follow_up_id: string
          happened_at?: string
          id?: string
          next_date?: string | null
          outcome?: string
          summary?: string
        }
        Update: {
          contact?: string
          created_at?: string
          created_by?: string
          document_ref?: string
          follow_up_id?: string
          happened_at?: string
          id?: string
          next_date?: string | null
          outcome?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_up_logs_follow_up_id_fkey"
            columns: ["follow_up_id"]
            isOneToOne: false
            referencedRelation: "follow_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          attempts: number
          created_at: string
          created_by: string
          id: string
          method: string
          next_date: string | null
          notes: string
          owner_id: string
          status: string
          target_id: string | null
          target_kind: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          created_by?: string
          id?: string
          method?: string
          next_date?: string | null
          notes?: string
          owner_id: string
          status?: string
          target_id?: string | null
          target_kind: string
          title?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          created_by?: string
          id?: string
          method?: string
          next_date?: string | null
          notes?: string
          owner_id?: string
          status?: string
          target_id?: string | null
          target_kind?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      invoice_number_counters: {
        Row: {
          invoice_year: number
          last_number: number
        }
        ComputedFields: never
        Insert: {
          invoice_year: number
          last_number: number
        }
        Update: {
          invoice_year?: number
          last_number?: number
        }
        Relationships: []
      }
      leave_requests: {
        Row: {
          created_at: string
          end_date: string
          end_time: string | null
          id: string
          leave_type: string
          manager_note: string | null
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          start_time: string | null
          status: string
          substitute_user_id: string | null
          total_hours: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          end_time?: string | null
          id?: string
          leave_type: string
          manager_note?: string | null
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          start_time?: string | null
          status?: string
          substitute_user_id?: string | null
          total_hours?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          end_date?: string
          end_time?: string | null
          id?: string
          leave_type?: string
          manager_note?: string | null
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          start_time?: string | null
          status?: string
          substitute_user_id?: string | null
          total_hours?: number | null
          user_id?: string
        }
        Relationships: []
      }
      letter_number_counters: {
        Row: {
          kind: string
          last_number: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          kind: string
          last_number?: number
          updated_at?: string
          year: number
        }
        Update: {
          kind?: string
          last_number?: number
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      letter_recipients: {
        Row: {
          created_at: string
          id: string
          kind: string
          letter_id: string
          party_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          letter_id: string
          party_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          letter_id?: string
          party_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "letter_recipients_letter_id_fkey"
            columns: ["letter_id"]
            isOneToOne: false
            referencedRelation: "official_letters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "letter_recipients_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "external_parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "letter_recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      letter_templates: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          name: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: []
      }
      meeting_resolutions: {
        Row: {
          body: string
          created_at: string
          due_date: string | null
          id: string
          meeting_id: string
          owner_id: string | null
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          due_date?: string | null
          id?: string
          meeting_id: string
          owner_id?: string | null
          task_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          due_date?: string | null
          id?: string
          meeting_id?: string
          owner_id?: string | null
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_resolutions_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_resolutions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "meeting_resolutions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "desk_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          attendees: string
          created_at: string
          created_by: string
          id: string
          meeting_date: string
          minutes: string
          project_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          attendees?: string
          created_at?: string
          created_by?: string
          id?: string
          meeting_date?: string
          minutes?: string
          project_id?: string | null
          title: string
        }
        Update: {
          attendees?: string
          created_at?: string
          created_by?: string
          id?: string
          meeting_date?: string
          minutes?: string
          project_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          daily_digest: boolean
          email: boolean
          in_app: boolean
          quiet_hours: boolean
          updated_at: string
          user_id: string
          weekly_digest: boolean
        }
        ComputedFields: never
        Insert: {
          daily_digest?: boolean
          email?: boolean
          in_app?: boolean
          quiet_hours?: boolean
          updated_at?: string
          user_id: string
          weekly_digest?: boolean
        }
        Update: {
          daily_digest?: boolean
          email?: boolean
          in_app?: boolean
          quiet_hours?: boolean
          updated_at?: string
          user_id?: string
          weekly_digest?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          link_id: string
          link_module: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          link_id?: string
          link_module?: string
          read_at?: string | null
          title?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          link_id?: string
          link_module?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      official_letters: {
        Row: {
          attachments: string
          body: string
          category: string
          close_reason: string
          closed_at: string | null
          confidentiality: string
          created_at: string
          created_by: string
          due_date: string | null
          external_date: string
          external_number: string
          id: string
          letter_date: string
          letter_kind: string
          letter_number: string
          parent_letter_id: string | null
          project_id: string | null
          recipient: string
          reference_letter_id: string | null
          sender_name: string
          sender_party_id: string | null
          sender_user_id: string | null
          signer_name: string
          signer_title: string
          status: string
          subject: string
          tags: string[]
          updated_at: string
          urgency: string
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          attachments?: string
          body?: string
          category?: string
          close_reason?: string
          closed_at?: string | null
          confidentiality?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          external_date?: string
          external_number?: string
          id?: string
          letter_date?: string
          letter_kind?: string
          letter_number?: string
          parent_letter_id?: string | null
          project_id?: string | null
          recipient?: string
          reference_letter_id?: string | null
          sender_name?: string
          sender_party_id?: string | null
          sender_user_id?: string | null
          signer_name?: string
          signer_title?: string
          status?: string
          subject?: string
          tags?: string[]
          updated_at?: string
          urgency?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          attachments?: string
          body?: string
          category?: string
          close_reason?: string
          closed_at?: string | null
          confidentiality?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          external_date?: string
          external_number?: string
          id?: string
          letter_date?: string
          letter_kind?: string
          letter_number?: string
          parent_letter_id?: string | null
          project_id?: string | null
          recipient?: string
          reference_letter_id?: string | null
          sender_name?: string
          sender_party_id?: string | null
          sender_user_id?: string | null
          signer_name?: string
          signer_title?: string
          status?: string
          subject?: string
          tags?: string[]
          updated_at?: string
          urgency?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "official_letters_parent_letter_id_fkey"
            columns: ["parent_letter_id"]
            isOneToOne: false
            referencedRelation: "official_letters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "official_letters_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "official_letters_reference_letter_id_fkey"
            columns: ["reference_letter_id"]
            isOneToOne: false
            referencedRelation: "official_letters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "official_letters_sender_party_id_fkey"
            columns: ["sender_party_id"]
            isOneToOne: false
            referencedRelation: "external_parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "official_letters_sender_user_id_fkey"
            columns: ["sender_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      org_units: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_units_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_milestones: {
        Row: {
          amount: number
          check_number: string
          contract_id: string
          created_at: string
          due_date: string | null
          id: string
          notes: string
          paid_at: string | null
          percentage: number | null
          sayad_number: string | null
          status: Database["public"]["Enums"]["payment_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          check_number?: string
          contract_id: string
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string
          paid_at?: string | null
          percentage?: number | null
          sayad_number?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          check_number?: string
          contract_id?: string
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string
          paid_at?: string | null
          percentage?: number | null
          sayad_number?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_milestones_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "project_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          display_name: string
          email: string
          manager_id: string | null
          org_unit_id: string | null
          phone: string
          position: string
          status: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          email: string
          manager_id?: string | null
          org_unit_id?: string | null
          phone?: string
          position?: string
          status?: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          email?: string
          manager_id?: string | null
          org_unit_id?: string | null
          phone?: string
          position?: string
          status?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profiles_org_unit_id_fkey"
            columns: ["org_unit_id"]
            isOneToOne: false
            referencedRelation: "org_units"
            referencedColumns: ["id"]
          },
        ]
      }
      project_contracts: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          id: string
          notes: string
          proforma_number: string
          project_id: string
          status: Database["public"]["Enums"]["contract_status"]
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          notes?: string
          proforma_number?: string
          project_id: string
          status?: Database["public"]["Enums"]["contract_status"]
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          notes?: string
          proforma_number?: string
          project_id?: string
          status?: Database["public"]["Enums"]["contract_status"]
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_contracts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_transactions: {
        Row: {
          amount_rial: number
          attachment_paths: string[]
          category: string
          cheque_due_date: string | null
          counterparty: string
          counterparty_type: string
          created_at: string
          created_by: string | null
          description: string
          direction: string
          id: string
          is_official: boolean
          method: string
          project_id: string
          reference_no: string
          tx_date: string
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_rial: number
          attachment_paths?: string[]
          category?: string
          cheque_due_date?: string | null
          counterparty?: string
          counterparty_type?: string
          created_at?: string
          created_by?: string | null
          description?: string
          direction: string
          id?: string
          is_official?: boolean
          method: string
          project_id: string
          reference_no?: string
          tx_date?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          amount_rial?: number
          attachment_paths?: string[]
          category?: string
          cheque_due_date?: string | null
          counterparty?: string
          counterparty_type?: string
          created_at?: string
          created_by?: string | null
          description?: string
          direction?: string
          id?: string
          is_official?: boolean
          method?: string
          project_id?: string
          reference_no?: string
          tx_date?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_transactions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          area_sqm: number | null
          created_at: string
          created_by: string | null
          crop: string
          customer_name: string
          id: string
          location: string
          name: string
          notes: string
          phone: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_sqm?: number | null
          created_at?: string
          created_by?: string | null
          crop?: string
          customer_name: string
          id?: string
          location?: string
          name: string
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Update: {
          area_sqm?: number | null
          created_at?: string
          created_by?: string | null
          crop?: string
          customer_name?: string
          id?: string
          location?: string
          name?: string
          notes?: string
          phone?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          action_kind: string
          chain_id: string
          chain_level: number
          completed_at: string | null
          completion_mode: string
          created_at: string
          due_date: string | null
          from_user_id: string
          id: string
          instruction: string
          letter_id: string | null
          parallel_group: string | null
          parent_referral_id: string | null
          read_at: string | null
          return_reason: string
          returned_at: string | null
          sent_at: string
          started_at: string | null
          status: string
          task_id: string | null
          to_behalf_of: string | null
          to_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_kind?: string
          chain_id?: string
          chain_level?: number
          completed_at?: string | null
          completion_mode?: string
          created_at?: string
          due_date?: string | null
          from_user_id: string
          id?: string
          instruction?: string
          letter_id?: string | null
          parallel_group?: string | null
          parent_referral_id?: string | null
          read_at?: string | null
          return_reason?: string
          returned_at?: string | null
          sent_at?: string
          started_at?: string | null
          status?: string
          task_id?: string | null
          to_behalf_of?: string | null
          to_user_id: string
          updated_at?: string
        }
        Update: {
          action_kind?: string
          chain_id?: string
          chain_level?: number
          completed_at?: string | null
          completion_mode?: string
          created_at?: string
          due_date?: string | null
          from_user_id?: string
          id?: string
          instruction?: string
          letter_id?: string | null
          parallel_group?: string | null
          parent_referral_id?: string | null
          read_at?: string | null
          return_reason?: string
          returned_at?: string | null
          sent_at?: string
          started_at?: string | null
          status?: string
          task_id?: string | null
          to_behalf_of?: string | null
          to_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referrals_letter_id_fkey"
            columns: ["letter_id"]
            isOneToOne: false
            referencedRelation: "official_letters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_parent_referral_id_fkey"
            columns: ["parent_referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_to_behalf_of_fkey"
            columns: ["to_behalf_of"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referrals_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      results: {
        Row: {
          body: string
          created_at: string
          created_by: string
          created_entity_id: string | null
          created_entity_kind: string | null
          created_entity_label: string
          document_ref: string
          happened_at: string
          id: string
          kind: string
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string
          created_entity_id?: string | null
          created_entity_kind?: string | null
          created_entity_label?: string
          document_ref?: string
          happened_at?: string
          id?: string
          kind: string
          target_id: string
          target_kind: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          created_entity_id?: string | null
          created_entity_kind?: string | null
          created_entity_label?: string
          document_ref?: string
          happened_at?: string
          id?: string
          kind?: string
          target_id?: string
          target_kind?: string
        }
        Relationships: []
      }
      saved_views: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          module: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          module?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          module?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shared_prices: {
        Row: {
          id: string
          prices: NonNullable<Json>
          timestamps: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          prices?: NonNullable<Json>
          timestamps?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          prices?: NonNullable<Json>
          timestamps?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      shipping_manifests: {
        Row: {
          bom_snapshot: NonNullable<Json>
          created_at: string
          created_by: string | null
          destination: string
          driver_name: string
          flatbed_count: number | null
          flatbed_length_m: number | null
          flatbed_payload_kg: number | null
          id: string
          khavar_count: number | null
          khavar_payload_kg: number | null
          known_weight_kg: number | null
          manifest_number: string
          notes: string
          project_id: string
          unknown_weight_items: string[]
          vehicle_plate: string
        }
        ComputedFields: never
        Insert: {
          bom_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          destination?: string
          driver_name?: string
          flatbed_count?: number | null
          flatbed_length_m?: number | null
          flatbed_payload_kg?: number | null
          id?: string
          khavar_count?: number | null
          khavar_payload_kg?: number | null
          known_weight_kg?: number | null
          manifest_number: string
          notes?: string
          project_id: string
          unknown_weight_items?: string[]
          vehicle_plate?: string
        }
        Update: {
          bom_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          destination?: string
          driver_name?: string
          flatbed_count?: number | null
          flatbed_length_m?: number | null
          flatbed_payload_kg?: number | null
          id?: string
          khavar_count?: number | null
          khavar_payload_kg?: number | null
          known_weight_kg?: number | null
          manifest_number?: string
          notes?: string
          project_id?: string
          unknown_weight_items?: string[]
          vehicle_plate?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipping_manifests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      site_daily_logs: {
        Row: {
          author_id: string | null
          created_at: string
          description: string
          id: string
          photo_paths: string[]
          project_id: string
          stage: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string
          description: string
          id?: string
          photo_paths?: string[]
          project_id: string
          stage: string
          work_date?: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          description?: string
          id?: string
          photo_paths?: string[]
          project_id?: string
          stage?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_daily_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_chat_messages: {
        Row: {
          attachment_name: string | null
          attachment_size: number | null
          attachment_type: string | null
          attachment_url: string | null
          conversation_key: string
          created_at: string
          id: string
          is_deleted: boolean
          is_edited: boolean
          sender_id: string
          sender_name: string
          text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          attachment_url?: string | null
          conversation_key: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          sender_id: string
          sender_name: string
          text?: string | null
          updated_at?: string
        }
        Update: {
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          attachment_url?: string | null
          conversation_key?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_edited?: boolean
          sender_id?: string
          sender_name?: string
          text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      supplier_quotes: {
        Row: {
          brand: string
          created_at: string
          created_by: string | null
          id: string
          includes_vat: boolean
          item_key: string
          item_title: string
          notes: string
          payment_terms: string
          project_id: string | null
          quote_date: string
          section: string
          selected_at: string | null
          selected_by: string | null
          shipping_per_unit_toman: number
          supplier_id: string
          unit: string
          unit_price_toman: number
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          created_by?: string | null
          id?: string
          includes_vat?: boolean
          item_key: string
          item_title: string
          notes?: string
          payment_terms?: string
          project_id?: string | null
          quote_date?: string
          section?: string
          selected_at?: string | null
          selected_by?: string | null
          shipping_per_unit_toman?: number
          supplier_id: string
          unit: string
          unit_price_toman: number
          valid_until: string
        }
        Update: {
          brand?: string
          created_at?: string
          created_by?: string | null
          id?: string
          includes_vat?: boolean
          item_key?: string
          item_title?: string
          notes?: string
          payment_terms?: string
          project_id?: string | null
          quote_date?: string
          section?: string
          selected_at?: string | null
          selected_by?: string | null
          shipping_per_unit_toman?: number
          supplier_id?: string
          unit?: string
          unit_price_toman?: number
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_quotes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_quotes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          account_holder: string
          address: string
          bank_name: string
          brands: string
          card_number: string
          categories: string[]
          city: string
          contact_person: string
          created_at: string
          created_by: string | null
          economic_code: string
          email: string
          id: string
          is_active: boolean
          mobile: string
          name: string
          national_id: string
          notes: string
          payment_terms: string
          phone: string
          province: string
          rating: number
          sheba: string
          updated_at: string
          website: string
        }
        ComputedFields: never
        Insert: {
          account_holder?: string
          address?: string
          bank_name?: string
          brands?: string
          card_number?: string
          categories?: string[]
          city?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          economic_code?: string
          email?: string
          id?: string
          is_active?: boolean
          mobile?: string
          name: string
          national_id?: string
          notes?: string
          payment_terms?: string
          phone?: string
          province?: string
          rating?: number
          sheba?: string
          updated_at?: string
          website?: string
        }
        Update: {
          account_holder?: string
          address?: string
          bank_name?: string
          brands?: string
          card_number?: string
          categories?: string[]
          city?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          economic_code?: string
          email?: string
          id?: string
          is_active?: boolean
          mobile?: string
          name?: string
          national_id?: string
          notes?: string
          payment_terms?: string
          phone?: string
          province?: string
          rating?: number
          sheba?: string
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      task_collaborators: {
        Row: {
          created_at: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_collaborators_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "desk_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_collaborators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_module_permissions: {
        Row: {
          allowed: boolean
          can_delete: boolean
          can_edit: boolean
          module: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowed: boolean
          can_delete?: boolean
          can_edit?: boolean
          module: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allowed?: boolean
          can_delete?: boolean
          can_edit?: boolean
          module?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_module_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_substitutes: {
        Row: {
          created_at: string
          created_by: string
          end_date: string
          id: string
          reason: string
          start_date: string
          substitute_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          end_date: string
          id?: string
          reason?: string
          start_date: string
          substitute_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          end_date?: string
          id?: string
          reason?: string
          start_date?: string
          substitute_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_substitutes_substitute_id_fkey"
            columns: ["substitute_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_substitutes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      workdesk_permissions: {
        Row: {
          action: string
          allowed: boolean
          role: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          allowed?: boolean
          role: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          action?: string
          allowed?: boolean
          role?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workdesk_permissions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allocate_invoice_number: { Args: { p_year: number }; Returns: number }
      allocate_letter_number: {
        Args: { p_kind?: string; p_year: number }
        Returns: string
      }
      attendance_clock_in: {
        Args: { p_note?: string }
        Returns: {
          clock_in: string | null
          clock_out: string | null
          created_at: string
          delay_minutes: number
          duration_minutes: number
          early_leave_minutes: number
          id: string
          note: string | null
          overtime_minutes: number
          status: string
          updated_at: string
          user_id: string
          work_date: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attendance_clock_out: {
        Args: Record<PropertyKey, never>
        Returns: {
          clock_in: string | null
          clock_out: string | null
          created_at: string
          delay_minutes: number
          duration_minutes: number
          early_leave_minutes: number
          id: string
          note: string | null
          overtime_minutes: number
          status: string
          updated_at: string
          user_id: string
          work_date: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_access_staff_chat_conversation: {
        Args: { p_conversation_key: string }
        Returns: boolean
      }
      has_any_app_role: {
        Args: {
          p_roles: Database["public"]["Enums"]["app_role"][]
          p_user_id: string
        }
        Returns: boolean
      }
      is_active_portal_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_app_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff_chat_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      peek_invoice_number: { Args: { p_year: number }; Returns: number }
      peek_letter_number: {
        Args: { p_kind?: string; p_year: number }
        Returns: string
      }
      user_can_access_attendance: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      user_can_manage_records: {
        Args: { p_action: string; p_module: string }
        Returns: boolean
      }
      workdesk_can: { Args: { p_action: string }; Returns: boolean }
      workdesk_can_view_letter: { Args: { p_letter: string }; Returns: boolean }
      workdesk_can_view_task: { Args: { p_task: string }; Returns: boolean }
      workdesk_effective_assignee: { Args: { p_user: string }; Returns: string }
    }
    Enums: {
      app_role:
        | "admin"
        | "sales"
        | "engineering"
        | "factory"
        | "procurement"
        | "accountant"
        | "marketing"
        | "viewer"
      contract_status: "draft" | "active" | "completed" | "cancelled"
      payment_status: "pending" | "paid" | "bounced"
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
    Enums: {
      app_role: [
        "admin",
        "sales",
        "engineering",
        "factory",
        "procurement",
        "accountant",
        "marketing",
        "viewer",
      ],
      contract_status: ["draft", "active", "completed", "cancelled"],
      payment_status: ["pending", "paid", "bounced"],
    },
  },
} as const
