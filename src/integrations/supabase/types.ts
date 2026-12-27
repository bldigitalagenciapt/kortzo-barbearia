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
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      app_config: {
        Row: {
          app_name: string
          created_at: string
          id: string
          super_admin_emails: string[]
          system_settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_name?: string
          created_at?: string
          id?: string
          super_admin_emails?: string[]
          system_settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          app_name?: string
          created_at?: string
          id?: string
          super_admin_emails?: string[]
          system_settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      appointment: {
        Row: {
          company_id: string
          completed_at: string | null
          confirm_token: string
          confirmed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          duration_minutes: number | null
          id: string
          notes: string | null
          price: number | null
          professional_id: string
          professional_name: string | null
          scheduled_at: string
          series_id: string | null
          service_id: string
          service_ids: string[]
          service_name: string | null
          service_snapshot: NonNullable<Json>
          source: Database["public"]["Enums"]["appointment_source"]
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
          whatsapp_created_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          completed_at?: string | null
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          price?: number | null
          professional_id: string
          professional_name?: string | null
          scheduled_at: string
          series_id?: string | null
          service_id: string
          service_ids?: string[]
          service_name?: string | null
          service_snapshot?: NonNullable<Json>
          source?: Database["public"]["Enums"]["appointment_source"]
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          whatsapp_created_sent_at?: string | null
        }
        Update: {
          company_id?: string
          completed_at?: string | null
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          price?: number | null
          professional_id?: string
          professional_name?: string | null
          scheduled_at?: string
          series_id?: string | null
          service_id?: string
          service_ids?: string[]
          service_name?: string | null
          service_snapshot?: NonNullable<Json>
          source?: Database["public"]["Enums"]["appointment_source"]
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
          whatsapp_created_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_reminder_job: {
        Row: {
          appointment_id: string
          attempts: number
          claimed_at: string | null
          company_id: string
          due_at: string
          event_key: string
          finished_at: string | null
          id: string
          last_error: string | null
          log_id: string | null
          next_attempt_at: string
          scheduled_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          attempts?: number
          claimed_at?: string | null
          company_id: string
          due_at: string
          event_key: string
          finished_at?: string | null
          id?: string
          last_error?: string | null
          log_id?: string | null
          next_attempt_at?: string
          scheduled_at: string
          status?: string
        }
        Update: {
          appointment_id?: string
          attempts?: number
          claimed_at?: string | null
          company_id?: string
          due_at?: string
          event_key?: string
          finished_at?: string | null
          id?: string
          last_error?: string | null
          log_id?: string | null
          next_attempt_at?: string
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_reminder_job_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_reminder_job_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_health: {
        Row: {
          id: string
          last_tick_at: string | null
          last_worker_at: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          last_tick_at?: string | null
          last_worker_at?: string | null
        }
        Update: {
          id?: string
          last_tick_at?: string | null
          last_worker_at?: string | null
        }
        Relationships: []
      }
      billing_event_log: {
        Row: {
          buyer_email: string | null
          created_at: string
          error: string | null
          event_type: string | null
          external_id: string | null
          id: string
          matched_company_id: string | null
          payload: Json | null
          processed: boolean | null
          provider: string
        }
        ComputedFields: never
        Insert: {
          buyer_email?: string | null
          created_at?: string
          error?: string | null
          event_type?: string | null
          external_id?: string | null
          id?: string
          matched_company_id?: string | null
          payload?: Json | null
          processed?: boolean | null
          provider: string
        }
        Update: {
          buyer_email?: string | null
          created_at?: string
          error?: string | null
          event_type?: string | null
          external_id?: string | null
          id?: string
          matched_company_id?: string | null
          payload?: Json | null
          processed?: boolean | null
          provider?: string
        }
        Relationships: []
      }
      cash_movement: {
        Row: {
          amount: number
          cash_session_id: string
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          financial_entry_id: string | null
          id: string
          movement_type: string
          payment_method: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          cash_session_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          financial_entry_id?: string | null
          id?: string
          movement_type: string
          payment_method?: string | null
        }
        Update: {
          amount?: number
          cash_session_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          financial_entry_id?: string | null
          id?: string
          movement_type?: string
          payment_method?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_movement_cash_session_id_fkey"
            columns: ["cash_session_id"]
            isOneToOne: false
            referencedRelation: "cash_session"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_movement_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_movement_financial_entry_id_fkey"
            columns: ["financial_entry_id"]
            isOneToOne: false
            referencedRelation: "financial_entry"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_session: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closing_amount: number | null
          company_id: string
          difference_amount: number | null
          expected_amount: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          opening_amount: number
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          company_id: string
          difference_amount?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          status?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closing_amount?: number | null
          company_id?: string
          difference_amount?: number | null
          expected_amount?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_session_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      club_member: {
        Row: {
          club_plan_id: string
          company_id: string
          created_at: string
          current_period_end: string | null
          customer_id: string
          id: string
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          club_plan_id: string
          company_id: string
          created_at?: string
          current_period_end?: string | null
          customer_id: string
          id?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          club_plan_id?: string
          company_id?: string
          created_at?: string
          current_period_end?: string | null
          customer_id?: string
          id?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_member_club_plan_id_fkey"
            columns: ["club_plan_id"]
            isOneToOne: false
            referencedRelation: "club_plan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_member_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_member_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
        ]
      }
      club_period: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          eligible_service_ids: string[]
          ends_at: string
          id: string
          member_id: string
          paid_cents: number
          payment_method: string
          quota: number
          request_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          eligible_service_ids?: string[]
          ends_at: string
          id?: string
          member_id: string
          paid_cents: number
          payment_method: string
          quota: number
          request_id: string
          starts_at: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          eligible_service_ids?: string[]
          ends_at?: string
          id?: string
          member_id?: string
          paid_cents?: number
          payment_method?: string
          quota?: number
          request_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_period_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_period_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_period_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "club_member"
            referencedColumns: ["id"]
          },
        ]
      }
      club_plan: {
        Row: {
          ativo: boolean
          beneficios: NonNullable<Json>
          checkout_url: string | null
          company_id: string
          created_at: string
          eligible_service_ids: string[]
          id: string
          nome: string
          preco_cents: number
          service_quota: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          beneficios?: NonNullable<Json>
          checkout_url?: string | null
          company_id: string
          created_at?: string
          eligible_service_ids?: string[]
          id?: string
          nome: string
          preco_cents?: number
          service_quota?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          beneficios?: NonNullable<Json>
          checkout_url?: string | null
          company_id?: string
          created_at?: string
          eligible_service_ids?: string[]
          id?: string
          nome?: string
          preco_cents?: number
          service_quota?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_plan_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      club_usage: {
        Row: {
          company_id: string
          created_at: string
          id: string
          kind: string
          period_id: string
          quantity: number
          sale_id: string
          sale_item_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          kind: string
          period_id: string
          quantity: number
          sale_id: string
          sale_item_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          kind?: string
          period_id?: string
          quantity?: number
          sale_id?: string
          sale_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_usage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_usage_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "club_period"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_usage_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_usage_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_item"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_adjustment: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          id: string
          professional_id: string
          reason: string
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          id?: string
          professional_id: string
          reason: string
          sale_id: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          id?: string
          professional_id?: string
          reason?: string
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_adjustment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_adjustment_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_adjustment_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sale"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_payment: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          paid_at: string | null
          payment_method: string | null
          period_end: string
          period_start: string
          professional_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          period_end: string
          period_start: string
          professional_id: string
          status?: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          period_end?: string
          period_start?: string
          professional_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_payment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_payment_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
        ]
      }
      company: {
        Row: {
          automatic_reminders: boolean
          business_hours: Json | null
          ciclo: Database["public"]["Enums"]["ciclo_type"]
          cnpj: string | null
          cpf_responsavel: string | null
          created_at: string
          created_by: string | null
          currency: string
          email_contato: string | null
          endereco: Json | null
          fidelidade_ativa: boolean
          fidelidade_meta: number
          fidelidade_premio: string | null
          id: string
          logo_url: string | null
          name: string
          nif: string | null
          nome_fantasia: string | null
          onboarding_concluido: boolean
          onboarding_step: number
          plano: Database["public"]["Enums"]["plano_type"]
          primary_color: string | null
          proximo_vencimento: string | null
          razao_social: string | null
          selected_plan_slug: string | null
          slug: string | null
          status_cobranca: Database["public"]["Enums"]["status_cobranca"]
          telefone_comercial: string | null
          trial_ate: string | null
          ultimo_acesso_at: string | null
          updated_at: string
          valor_mensal: number
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          automatic_reminders?: boolean
          business_hours?: Json | null
          ciclo?: Database["public"]["Enums"]["ciclo_type"]
          cnpj?: string | null
          cpf_responsavel?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          email_contato?: string | null
          endereco?: Json | null
          fidelidade_ativa?: boolean
          fidelidade_meta?: number
          fidelidade_premio?: string | null
          id?: string
          logo_url?: string | null
          name: string
          nif?: string | null
          nome_fantasia?: string | null
          onboarding_concluido?: boolean
          onboarding_step?: number
          plano?: Database["public"]["Enums"]["plano_type"]
          primary_color?: string | null
          proximo_vencimento?: string | null
          razao_social?: string | null
          selected_plan_slug?: string | null
          slug?: string | null
          status_cobranca?: Database["public"]["Enums"]["status_cobranca"]
          telefone_comercial?: string | null
          trial_ate?: string | null
          ultimo_acesso_at?: string | null
          updated_at?: string
          valor_mensal?: number
          whatsapp?: string | null
        }
        Update: {
          automatic_reminders?: boolean
          business_hours?: Json | null
          ciclo?: Database["public"]["Enums"]["ciclo_type"]
          cnpj?: string | null
          cpf_responsavel?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          email_contato?: string | null
          endereco?: Json | null
          fidelidade_ativa?: boolean
          fidelidade_meta?: number
          fidelidade_premio?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          nif?: string | null
          nome_fantasia?: string | null
          onboarding_concluido?: boolean
          onboarding_step?: number
          plano?: Database["public"]["Enums"]["plano_type"]
          primary_color?: string | null
          proximo_vencimento?: string | null
          razao_social?: string | null
          selected_plan_slug?: string | null
          slug?: string | null
          status_cobranca?: Database["public"]["Enums"]["status_cobranca"]
          telefone_comercial?: string | null
          trial_ate?: string | null
          ultimo_acesso_at?: string | null
          updated_at?: string
          valor_mensal?: number
          whatsapp?: string | null
        }
        Relationships: []
      }
      company_user: {
        Row: {
          ativo: boolean
          company_id: string
          convite_aceito: boolean
          convite_token: string | null
          created_at: string
          email: string
          forcar_troca_senha: boolean
          id: string
          nome: string | null
          role: Database["public"]["Enums"]["tenant_role"]
          ultimo_login: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          company_id: string
          convite_aceito?: boolean
          convite_token?: string | null
          created_at?: string
          email: string
          forcar_troca_senha?: boolean
          id?: string
          nome?: string | null
          role?: Database["public"]["Enums"]["tenant_role"]
          ultimo_login?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          company_id?: string
          convite_aceito?: boolean
          convite_token?: string | null
          created_at?: string
          email?: string
          forcar_troca_senha?: boolean
          id?: string
          nome?: string | null
          role?: Database["public"]["Enums"]["tenant_role"]
          ultimo_login?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_user_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      customer: {
        Row: {
          company_id: string
          created_at: string
          email: string | null
          fidelidade_contador: number
          id: string
          last_appointment_at: string | null
          name: string
          notes: string | null
          phone: string
          status: Database["public"]["Enums"]["customer_status"]
          tags: string[] | null
          total_appointments: number
          updated_at: string
          whatsapp_opt_in: boolean
          whatsapp_opt_in_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          email?: string | null
          fidelidade_contador?: number
          id?: string
          last_appointment_at?: string | null
          name: string
          notes?: string | null
          phone: string
          status?: Database["public"]["Enums"]["customer_status"]
          tags?: string[] | null
          total_appointments?: number
          updated_at?: string
          whatsapp_opt_in?: boolean
          whatsapp_opt_in_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          email?: string | null
          fidelidade_contador?: number
          id?: string
          last_appointment_at?: string | null
          name?: string
          notes?: string | null
          phone?: string
          status?: Database["public"]["Enums"]["customer_status"]
          tags?: string[] | null
          total_appointments?: number
          updated_at?: string
          whatsapp_opt_in?: boolean
          whatsapp_opt_in_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_entry: {
        Row: {
          amount: number
          category: string | null
          company_id: string
          created_at: string
          date: string
          description: string | null
          id: string
          reference_appointment_id: string | null
          status: Database["public"]["Enums"]["financial_status"]
          type: Database["public"]["Enums"]["financial_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          company_id: string
          created_at?: string
          date: string
          description?: string | null
          id?: string
          reference_appointment_id?: string | null
          status?: Database["public"]["Enums"]["financial_status"]
          type: Database["public"]["Enums"]["financial_type"]
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string | null
          company_id?: string
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          reference_appointment_id?: string | null
          status?: Database["public"]["Enums"]["financial_status"]
          type?: Database["public"]["Enums"]["financial_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_entry_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_entry_reference_appointment_id_fkey"
            columns: ["reference_appointment_id"]
            isOneToOne: false
            referencedRelation: "appointment"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_secret: {
        Row: {
          created_at: string
          key: string
          secret_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          secret_value: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          key?: string
          secret_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_movement: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          movement_type: string
          product_id: string
          quantity: number
          reason: string
          reference_id: string | null
          reference_type: string | null
          stock_after: number | null
          stock_before: number | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type: string
          product_id: string
          quantity: number
          reason: string
          reference_id?: string | null
          reference_type?: string | null
          stock_after?: number | null
          stock_before?: number | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          movement_type?: string
          product_id?: string
          quantity?: number
          reason?: string
          reference_id?: string | null
          reference_type?: string | null
          stock_after?: number | null
          stock_before?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movement_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movement_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_simulated: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          due_date: string
          id: string
          paid_at: string | null
          reference_month: string
          status: Database["public"]["Enums"]["invoice_status"]
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          due_date: string
          id?: string
          paid_at?: string | null
          reference_month: string
          status?: Database["public"]["Enums"]["invoice_status"]
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          due_date?: string
          id?: string
          paid_at?: string | null
          reference_month?: string
          status?: Database["public"]["Enums"]["invoice_status"]
        }
        Relationships: [
          {
            foreignKeyName: "invoice_simulated_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      plan: {
        Row: {
          ativo: boolean | null
          checkout_url: string | null
          created_at: string
          descricao: string | null
          destaque: boolean | null
          features: NonNullable<Json>
          id: string
          intervalo: string
          limite_agendamentos_mes: number
          limite_clientes: number
          limite_profissionais: number
          limite_usuarios: number
          moeda: string
          nome: string
          ordem: number | null
          preco_cents: number
          provider_price_ids: Json | null
          slug: string
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          checkout_url?: string | null
          created_at?: string
          descricao?: string | null
          destaque?: boolean | null
          features?: NonNullable<Json>
          id?: string
          intervalo?: string
          limite_agendamentos_mes?: number
          limite_clientes?: number
          limite_profissionais?: number
          limite_usuarios?: number
          moeda?: string
          nome: string
          ordem?: number | null
          preco_cents?: number
          provider_price_ids?: Json | null
          slug: string
          trial_days?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean | null
          checkout_url?: string | null
          created_at?: string
          descricao?: string | null
          destaque?: boolean | null
          features?: NonNullable<Json>
          id?: string
          intervalo?: string
          limite_agendamentos_mes?: number
          limite_clientes?: number
          limite_profissionais?: number
          limite_usuarios?: number
          moeda?: string
          nome?: string
          ordem?: number | null
          preco_cents?: number
          provider_price_ids?: Json | null
          slug?: string
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      product: {
        Row: {
          ativo: boolean
          company_id: string
          created_at: string
          custo_cents: number
          estoque: number | null
          estoque_minimo: number
          id: string
          nome: string
          preco_cents: number
          sku: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          company_id: string
          created_at?: string
          custo_cents?: number
          estoque?: number | null
          estoque_minimo?: number
          id?: string
          nome: string
          preco_cents?: number
          sku?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          company_id?: string
          created_at?: string
          custo_cents?: number
          estoque?: number | null
          estoque_minimo?: number
          id?: string
          nome?: string
          preco_cents?: number
          sku?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      professional: {
        Row: {
          active: boolean
          comissao_percentual: number
          commission_type: string | null
          commission_value: number | null
          company_id: string
          created_at: string
          id: string
          name: string
          photo_url: string | null
          specialty: string | null
          updated_at: string
          work_schedule: Json | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          comissao_percentual?: number
          commission_type?: string | null
          commission_value?: number | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          photo_url?: string | null
          specialty?: string | null
          updated_at?: string
          work_schedule?: Json | null
        }
        Update: {
          active?: boolean
          comissao_percentual?: number
          commission_type?: string | null
          commission_value?: number | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          photo_url?: string | null
          specialty?: string | null
          updated_at?: string
          work_schedule?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "professional_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_service: {
        Row: {
          comissao_percentual: number | null
          commission_type: string | null
          commission_value: number | null
          professional_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          comissao_percentual?: number | null
          commission_type?: string | null
          commission_value?: number | null
          professional_id: string
          service_id: string
        }
        Update: {
          comissao_percentual?: number | null
          commission_type?: string | null
          commission_value?: number | null
          professional_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_service_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_service_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
        ]
      }
      sale: {
        Row: {
          appointment_id: string | null
          closed_at: string | null
          club_discount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          desconto_cents: number
          forma_pagamento: string | null
          id: string
          loyalty_credited: number | null
          observacao: string | null
          professional_id: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          total_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          closed_at?: string | null
          club_discount_cents?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          desconto_cents?: number
          forma_pagamento?: string | null
          id?: string
          loyalty_credited?: number | null
          observacao?: string | null
          professional_id?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          status?: string
          total_cents?: number
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          closed_at?: string | null
          club_discount_cents?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          desconto_cents?: number
          forma_pagamento?: string | null
          id?: string
          loyalty_credited?: number | null
          observacao?: string | null
          professional_id?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          status?: string
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_item: {
        Row: {
          club_period_id: string | null
          comissao_cents: number
          comissao_percentual: number
          company_id: string
          created_at: string
          descricao: string
          id: string
          preco_cents: number
          professional_id: string | null
          quantidade: number
          ref_id: string | null
          sale_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          club_period_id?: string | null
          comissao_cents?: number
          comissao_percentual?: number
          company_id: string
          created_at?: string
          descricao: string
          id?: string
          preco_cents?: number
          professional_id?: string | null
          quantidade?: number
          ref_id?: string | null
          sale_id: string
          tipo: string
        }
        Update: {
          club_period_id?: string | null
          comissao_cents?: number
          comissao_percentual?: number
          company_id?: string
          created_at?: string
          descricao?: string
          id?: string
          preco_cents?: number
          professional_id?: string | null
          quantidade?: number
          ref_id?: string | null
          sale_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_item_club_period_id_fkey"
            columns: ["club_period_id"]
            isOneToOne: false
            referencedRelation: "club_period"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_item_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_item_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_item_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sale"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_payment: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          id: string
          method: string
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          id?: string
          method: string
          sale_id: string
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          id?: string
          method?: string
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_payment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_payment_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sale"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_block: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          professional_id: string | null
          reason: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          professional_id?: string | null
          reason?: string
          starts_at: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          professional_id?: string | null
          reason?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_block_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_block_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
        ]
      }
      service: {
        Row: {
          active: boolean
          category_id: string | null
          company_id: string
          created_at: string
          description: string | null
          duration_minutes: number
          featured: boolean
          id: string
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_id?: string | null
          company_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          featured?: boolean
          id?: string
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          company_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          featured?: boolean
          id?: string
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_category"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      service_category: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_category_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription: {
        Row: {
          buyer_email: string | null
          cancel_at_period_end: boolean | null
          canceled_at: string | null
          company_id: string
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          external_customer_id: string | null
          external_subscription_id: string | null
          id: string
          metadata: Json | null
          plan_id: string | null
          provider: string
          status: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_email?: string | null
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          company_id: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_customer_id?: string | null
          external_subscription_id?: string | null
          id?: string
          metadata?: Json | null
          plan_id?: string | null
          provider?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          buyer_email?: string | null
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          company_id?: string
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          external_customer_id?: string | null
          external_subscription_id?: string | null
          id?: string
          metadata?: Json | null
          plan_id?: string | null
          provider?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_identity: {
        Row: {
          company_id: string | null
          cpf: string
          created_at: string
          email: string
          id: string
          phone: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          cpf: string
          created_at?: string
          email: string
          id?: string
          phone: string
          user_id?: string | null
        }
        Update: {
          company_id?: string | null
          cpf?: string
          created_at?: string
          email?: string
          id?: string
          phone?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trial_identity_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist_entry: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string
          desired_date: string | null
          id: string
          notes: string | null
          period: string | null
          professional_id: string | null
          service_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone: string
          desired_date?: string | null
          id?: string
          notes?: string | null
          period?: string | null
          professional_id?: string | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          desired_date?: string | null
          id?: string
          notes?: string | null
          period?: string | null
          professional_id?: string | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entry_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entry_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entry_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professional"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entry_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "service"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_ai_settings: {
        Row: {
          allow_booking: boolean
          assistant_name: string
          company_id: string
          created_at: string
          enabled: boolean
          greeting_message: string
          handoff_keywords: string[]
          handoff_message: string
          instructions: string
          show_prices: boolean
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_booking?: boolean
          assistant_name?: string
          company_id: string
          created_at?: string
          enabled?: boolean
          greeting_message?: string
          handoff_keywords?: string[]
          handoff_message?: string
          instructions?: string
          show_prices?: boolean
          timezone?: string
          updated_at?: string
        }
        Update: {
          allow_booking?: boolean
          assistant_name?: string
          company_id?: string
          created_at?: string
          enabled?: boolean
          greeting_message?: string
          handoff_keywords?: string[]
          handoff_message?: string
          instructions?: string
          show_prices?: boolean
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_ai_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_campaign: {
        Row: {
          audience: string
          company_id: string
          content: string
          created_at: string
          created_by: string | null
          failed_count: number
          id: string
          name: string
          sent_at: string | null
          sent_count: number
          status: string
          total_recipients: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          company_id: string
          content: string
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          name: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          total_recipients?: number
          updated_at?: string
        }
        Update: {
          audience?: string
          company_id?: string
          content?: string
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          name?: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          total_recipients?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_campaign_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_conversation: {
        Row: {
          company_id: string
          context: NonNullable<Json>
          created_at: string
          customer_name: string | null
          id: string
          instance_id: string | null
          last_message: string | null
          last_message_at: string
          phone: string
          status: string
          unread_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          context?: NonNullable<Json>
          created_at?: string
          customer_name?: string | null
          id?: string
          instance_id?: string | null
          last_message?: string | null
          last_message_at?: string
          phone: string
          status?: string
          unread_count?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          context?: NonNullable<Json>
          created_at?: string
          customer_name?: string | null
          id?: string
          instance_id?: string | null
          last_message?: string | null
          last_message_at?: string
          phone?: string
          status?: string
          unread_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversation_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instance"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_instance: {
        Row: {
          company_id: string
          created_at: string
          display_name: string | null
          id: string
          instance_name: string
          last_connected_at: string | null
          last_error: string | null
          last_sync_at: string | null
          phone: string | null
          provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          display_name?: string | null
          id?: string
          instance_name: string
          last_connected_at?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          phone?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          display_name?: string | null
          id?: string
          instance_name?: string
          last_connected_at?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          phone?: string | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_instance_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_message_log: {
        Row: {
          appointment_id: string | null
          campaign_id: string | null
          company_id: string
          content: string | null
          created_at: string
          customer_id: string | null
          delivered_at: string | null
          direction: string
          error: string | null
          event_key: string | null
          external_id: string | null
          id: string
          instance_id: string | null
          phone: string
          read_at: string | null
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          campaign_id?: string | null
          company_id: string
          content?: string | null
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          direction?: string
          error?: string | null
          event_key?: string | null
          external_id?: string | null
          id?: string
          instance_id?: string | null
          phone: string
          read_at?: string | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          appointment_id?: string | null
          campaign_id?: string | null
          company_id?: string
          content?: string | null
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          direction?: string
          error?: string | null
          event_key?: string | null
          external_id?: string | null
          id?: string
          instance_id?: string | null
          phone?: string
          read_at?: string | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_log_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_log_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_campaign"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_log_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instance"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_message_template: {
        Row: {
          active: boolean
          company_id: string
          content: string
          created_at: string
          delay_minutes: number
          event_key: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          content: string
          created_at?: string
          delay_minutes?: number
          event_key: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          content?: string
          created_at?: string
          delay_minutes?: number
          event_key?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_template_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "company"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_product_stock: {
        Args: {
          _movement_type: string
          _product_id: string
          _quantity: number
          _reason: string
        }
        Returns: {
          ativo: boolean
          company_id: string
          created_at: string
          custo_cents: number
          estoque: number | null
          estoque_minimo: number
          id: string
          nome: string
          preco_cents: number
          sku: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "product"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_manage_company: {
        Args: { _company_id: string; _roles: string[] }
        Returns: boolean
      }
      cancel_appointment_by_token: {
        Args: { _token: string }
        Returns: boolean
      }
      canonical_br_phone: { Args: { _phone: string }; Returns: string }
      canonical_company_phone: {
        Args: { _company_id: string; _phone: string }
        Returns: string
      }
      claim_appointment_reminders: {
        Args: Record<PropertyKey, never>
        Returns: {
          appointment_id: string
          attempts: number
          claimed_at: string | null
          company_id: string
          due_at: string
          event_key: string
          finished_at: string | null
          id: string
          last_error: string | null
          log_id: string | null
          next_attempt_at: string
          scheduled_at: string
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "appointment_reminder_job"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_manual_reminder: {
        Args: {
          _appointment_id: string
          _event_key: string
          _scheduled_at: string
        }
        Returns: {
          appointment_id: string
          attempts: number
          claimed_at: string | null
          company_id: string
          due_at: string
          event_key: string
          finished_at: string | null
          id: string
          last_error: string | null
          log_id: string | null
          next_attempt_at: string
          scheduled_at: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "appointment_reminder_job"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_sale: {
        Args: {
          _desconto_cents?: number
          _forma_pagamento?: string
          _sale_id: string
        }
        Returns: {
          appointment_id: string | null
          closed_at: string | null
          club_discount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          desconto_cents: number
          forma_pagamento: string | null
          id: string
          loyalty_credited: number | null
          observacao: string | null
          professional_id: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          total_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sale"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_sale_core: {
        Args: {
          _desconto_cents?: number
          _forma_pagamento?: string
          _sale_id: string
        }
        Returns: {
          appointment_id: string | null
          closed_at: string | null
          club_discount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          desconto_cents: number
          forma_pagamento: string | null
          id: string
          loyalty_credited: number | null
          observacao: string | null
          professional_id: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          total_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sale"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_sale_v2: {
        Args: { _discount_cents?: number; _payments: Json; _sale_id: string }
        Returns: {
          appointment_id: string | null
          closed_at: string | null
          club_discount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          desconto_cents: number
          forma_pagamento: string | null
          id: string
          loyalty_credited: number | null
          observacao: string | null
          professional_id: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          total_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sale"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_appointment_by_token: {
        Args: { _token: string }
        Returns: boolean
      }
      create_internal_appointment: {
        Args: {
          _company_id: string
          _customer_email: string
          _customer_id: string
          _customer_name: string
          _customer_phone: string
          _notes?: string
          _professional_id: string
          _scheduled_at: string
          _service_id: string
        }
        Returns: string
      }
      create_internal_booking_series: {
        Args: {
          _company_id: string
          _customer_email: string
          _customer_id: string
          _customer_name: string
          _customer_phone: string
          _interval_weeks?: number
          _notes?: string
          _occurrences?: number
          _professional_id: string
          _scheduled_at: string
          _service_ids: string[]
        }
        Returns: string[]
      }
      create_public_appointment: {
        Args: {
          _company_id: string
          _customer_email: string
          _customer_name: string
          _customer_phone: string
          _professional_id: string
          _scheduled_at: string
          _service_id: string
        }
        Returns: string
      }
      create_public_booking_bundle: {
        Args: {
          _company_id: string
          _customer_email: string
          _customer_name: string
          _customer_phone: string
          _professional_id: string
          _scheduled_at: string
          _service_ids: string[]
        }
        Returns: string
      }
      current_company_id: { Args: Record<PropertyKey, never>; Returns: string }
      enqueue_appointment_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_appointment_by_token: {
        Args: { _token: string }
        Returns: {
          company_endereco: string
          company_id: string
          company_nome: string
          company_primary_color: string
          company_telefone: string
          confirmed_at: string
          customer_name: string
          id: string
          professional_name: string
          scheduled_at: string
          service_name: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      get_busy_slots: {
        Args: { _company_id: string; _date: string; _professional_id: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_busy_slots_v2: {
        Args: {
          _company_id: string
          _date: string
          _exclude_appointment_id?: string
          _professional_id: string
        }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      get_whatsapp_future_appointments: {
        Args: { _company_id: string; _phone: string }
        Returns: {
          id: string
          professional_id: string
          professional_name: string
          scheduled_at: string
          service_id: string
          service_name: string
          status: Database["public"]["Enums"]["appointment_status"]
        }[]
      }
      has_any_company_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_company_access: { Args: { _company_id: string }; Returns: boolean }
      has_company_role: {
        Args: { _company_id: string; _roles: string[] }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_subscription_paid: {
        Args: { _subscription_id: string }
        Returns: undefined
      }
      operational_report: {
        Args: { _company_id: string; _from: string; _to: string }
        Returns: Json
      }
      pay_commission_balance: {
        Args: { _company_id: string; _method: string; _professional_id: string }
        Returns: string
      }
      refund_sale: {
        Args: { _reason: string; _restock?: boolean; _sale_id: string }
        Returns: {
          appointment_id: string | null
          closed_at: string | null
          club_discount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          desconto_cents: number
          forma_pagamento: string | null
          id: string
          loyalty_credited: number | null
          observacao: string | null
          professional_id: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          total_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sale"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      renew_club_period: {
        Args: {
          _company_id: string
          _customer_id: string
          _method: string
          _plan_id: string
          _request_id: string
          _start_date: string
        }
        Returns: string
      }
      reschedule_whatsapp_appointment: {
        Args: {
          _appointment_id: string
          _company_id: string
          _phone: string
          _scheduled_at: string
        }
        Returns: string
      }
      set_company_billing_status: {
        Args: {
          _company_id: string
          _status: Database["public"]["Enums"]["status_cobranca"]
        }
        Returns: undefined
      }
      set_superadmin_access: { Args: { _emails: string[] }; Returns: string[] }
      tick_appointment_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trial_identity_conflict: {
        Args: { _cpf: string; _email: string; _phone: string }
        Returns: string
      }
      upsert_customer_public: {
        Args: { _company_id: string; _name: string; _phone: string }
        Returns: string
      }
      upsert_customer_public_v2: {
        Args: {
          _company_id: string
          _email?: string
          _name: string
          _phone: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "super_admin"
      appointment_source: "interno" | "online" | "demo"
      appointment_status:
        | "agendado"
        | "confirmado"
        | "em_andamento"
        | "concluido"
        | "cancelado"
        | "nao_compareceu"
      ciclo_type: "mensal" | "anual"
      commission_type: "percent" | "fixed"
      customer_status: "active" | "inactive" | "vip"
      financial_status: "confirmado" | "pendente" | "cancelado"
      financial_type: "entrada" | "saida"
      invoice_status: "pago" | "pendente" | "vencido" | "cancelado"
      plano_type: "starter" | "pro" | "premium"
      status_cobranca:
        | "trial"
        | "ativo"
        | "inadimplente"
        | "suspenso"
        | "cancelado"
      tenant_role: "owner" | "admin" | "recepcao" | "barbeiro" | "financeiro"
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
      app_role: ["super_admin"],
      appointment_source: ["interno", "online", "demo"],
      appointment_status: [
        "agendado",
        "confirmado",
        "em_andamento",
        "concluido",
        "cancelado",
        "nao_compareceu",
      ],
      ciclo_type: ["mensal", "anual"],
      commission_type: ["percent", "fixed"],
      customer_status: ["active", "inactive", "vip"],
      financial_status: ["confirmado", "pendente", "cancelado"],
      financial_type: ["entrada", "saida"],
      invoice_status: ["pago", "pendente", "vencido", "cancelado"],
      plano_type: ["starter", "pro", "premium"],
      status_cobranca: [
        "trial",
        "ativo",
        "inadimplente",
        "suspenso",
        "cancelado",
      ],
      tenant_role: ["owner", "admin", "recepcao", "barbeiro", "financeiro"],
    },
  },
} as const
