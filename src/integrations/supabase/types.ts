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
          details: Json
          entity_id: string
          entity_type: string
          id: string
        }
        Insert: {
          action: string
          actor_email?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          entity_id?: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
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
      desk_tasks: {
        Row: {
          assignee_id: string
          created_at: string
          created_by: string
          done: boolean
          due_date: string | null
          id: string
          priority: string
          title: string
          updated_at: string
        }
        Insert: {
          assignee_id: string
          created_at?: string
          created_by?: string
          done?: boolean
          due_date?: string | null
          id?: string
          priority?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string
          created_at?: string
          created_by?: string
          done?: boolean
          due_date?: string | null
          id?: string
          priority?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoice_number_counters: {
        Row: {
          invoice_year: number
          last_number: number
        }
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
      official_letters: {
        Row: {
          attachments: string
          body: string
          created_at: string
          created_by: string
          id: string
          letter_date: string
          letter_number: string
          project_id: string | null
          recipient: string
          signer_name: string
          signer_title: string
          subject: string
          updated_at: string
        }
        Insert: {
          attachments?: string
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          letter_date?: string
          letter_number?: string
          project_id?: string | null
          recipient?: string
          signer_name?: string
          signer_title?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          attachments?: string
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          letter_date?: string
          letter_number?: string
          project_id?: string | null
          recipient?: string
          signer_name?: string
          signer_title?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "official_letters_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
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
          status: string
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          email: string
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
          status?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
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
      shared_prices: {
        Row: {
          id: string
          prices: Json
          timestamps: Json
          updated_at: string
        }
        Insert: {
          id: string
          prices?: Json
          timestamps?: Json
          updated_at?: string
        }
        Update: {
          id?: string
          prices?: Json
          timestamps?: Json
          updated_at?: string
        }
        Relationships: []
      }
      shipping_manifests: {
        Row: {
          bom_snapshot: Json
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
        }
        Insert: {
          bom_snapshot?: Json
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
        }
        Update: {
          bom_snapshot?: Json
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
      user_module_permissions: {
        Row: {
          allowed: boolean
          module: string
          updated_at: string
          user_id: string
        }
        Insert: {
          allowed: boolean
          module: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allowed?: boolean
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allocate_invoice_number: { Args: { p_year: number }; Returns: number }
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
      is_active_portal_staff: { Args: never; Returns: boolean }
      is_app_admin: { Args: never; Returns: boolean }
      is_staff_chat_admin: { Args: never; Returns: boolean }
      peek_invoice_number: { Args: { p_year: number }; Returns: number }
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
