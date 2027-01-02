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
      analytics_events: {
        Row: {
          anonymous_id: string | null
          created_at: string
          customer_id: string | null
          event_name: string
          id: number
          partner_id: string | null
          properties: NonNullable<Json>
          qr_link_id: string | null
          source_channel: string | null
          utm: Json | null
        }
        ComputedFields: never
        Insert: {
          anonymous_id?: string | null
          created_at?: string
          customer_id?: string | null
          event_name: string
          id?: never
          partner_id?: string | null
          properties?: NonNullable<Json>
          qr_link_id?: string | null
          source_channel?: string | null
          utm?: Json | null
        }
        Update: {
          anonymous_id?: string | null
          created_at?: string
          customer_id?: string | null
          event_name?: string
          id?: never
          partner_id?: string | null
          properties?: NonNullable<Json>
          qr_link_id?: string | null
          source_channel?: string | null
          utm?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_qr_link_id_fkey"
            columns: ["qr_link_id"]
            isOneToOne: false
            referencedRelation: "partner_qr_links"
            referencedColumns: ["id"]
          },
        ]
      }
      app_users: {
        Row: {
          auth_uid: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          merchant_subrole: string | null
          partner_id: string | null
          phone: string | null
          role: string
          telegram_chat_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_uid?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          merchant_subrole?: string | null
          partner_id?: string | null
          phone?: string | null
          role: string
          telegram_chat_id?: number | null
          updated_at?: string
        }
        Update: {
          auth_uid?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          merchant_subrole?: string | null
          partner_id?: string | null
          phone?: string | null
          role?: string
          telegram_chat_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_users_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      calligrapher_inventory: {
        Row: {
          calligrapher_id: string
          id: string
          low_stock_threshold: number
          media_type_id: string
          quantity_available: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calligrapher_id: string
          id?: string
          low_stock_threshold?: number
          media_type_id: string
          quantity_available?: number
          updated_at?: string
        }
        Update: {
          calligrapher_id?: string
          id?: string
          low_stock_threshold?: number
          media_type_id?: string
          quantity_available?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calligrapher_inventory_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calligrapher_inventory_media_type_id_fkey"
            columns: ["media_type_id"]
            isOneToOne: false
            referencedRelation: "media_types"
            referencedColumns: ["id"]
          },
        ]
      }
      calligrapher_styles: {
        Row: {
          calligrapher_id: string
          style_id: string
        }
        ComputedFields: never
        Insert: {
          calligrapher_id: string
          style_id: string
        }
        Update: {
          calligrapher_id?: string
          style_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calligrapher_styles_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calligrapher_styles_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "calligraphy_styles"
            referencedColumns: ["id"]
          },
        ]
      }
      calligraphers: {
        Row: {
          city_name: string
          city_np_ref: string | null
          created_at: string
          daily_capacity: number
          id: string
          is_available: boolean
          qa_required: boolean
          rating: number
          same_day_lead_minutes: number
          sender_warehouse_np_ref: string | null
          ship_cutoff: string
          updated_at: string
          user_id: string
          work_days: number[]
        }
        ComputedFields: never
        Insert: {
          city_name: string
          city_np_ref?: string | null
          created_at?: string
          daily_capacity?: number
          id?: string
          is_available?: boolean
          qa_required?: boolean
          rating?: number
          same_day_lead_minutes?: number
          sender_warehouse_np_ref?: string | null
          ship_cutoff?: string
          updated_at?: string
          user_id: string
          work_days?: number[]
        }
        Update: {
          city_name?: string
          city_np_ref?: string | null
          created_at?: string
          daily_capacity?: number
          id?: string
          is_available?: boolean
          qa_required?: boolean
          rating?: number
          same_day_lead_minutes?: number
          sender_warehouse_np_ref?: string | null
          ship_cutoff?: string
          updated_at?: string
          user_id?: string
          work_days?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "calligraphers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      calligraphy_styles: {
        Row: {
          code: string
          extra_price_minor: number
          id: string
          is_active: boolean
          sample_image_url: string | null
          title: string
          tool_name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          extra_price_minor?: number
          id?: string
          is_active?: boolean
          sample_image_url?: string | null
          title: string
          tool_name: string
        }
        Update: {
          code?: string
          extra_price_minor?: number
          id?: string
          is_active?: boolean
          sample_image_url?: string | null
          title?: string
          tool_name?: string
        }
        Relationships: []
      }
      card_designs: {
        Row: {
          code: string
          created_at: string
          image_path: string
          is_active: boolean
          price_minor: number
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          image_path: string
          is_active?: boolean
          price_minor?: number
          sort_order?: number
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          image_path?: string
          is_active?: boolean
          price_minor?: number
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          handwriting: Json | null
          id: string
          quantity: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          cart_id: string
          created_at?: string
          handwriting?: Json | null
          id?: string
          quantity: number
          variant_id: string
        }
        Update: {
          cart_id?: string
          created_at?: string
          handwriting?: Json | null
          id?: string
          quantity?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          anonymous_id: string
          created_at: string
          customer_id: string | null
          id: string
          promo_code_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymous_id: string
          created_at?: string
          customer_id?: string | null
          id?: string
          promo_code_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          anonymous_id?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          promo_code_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_carts_promo"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_rules: {
        Row: {
          base: string
          channel: string | null
          comment: string | null
          created_at: string
          created_by: string | null
          fixed_minor: number
          id: string
          is_active: boolean
          max_minor: number | null
          min_minor: number | null
          partner_id: string | null
          percent_bp: number
          product_kind: string | null
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          base?: string
          channel?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          fixed_minor?: number
          id?: string
          is_active?: boolean
          max_minor?: number | null
          min_minor?: number | null
          partner_id?: string | null
          percent_bp?: number
          product_kind?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          base?: string
          channel?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          fixed_minor?: number
          id?: string
          is_active?: boolean
          max_minor?: number | null
          min_minor?: number | null
          partner_id?: string | null
          percent_bp?: number
          product_kind?: string | null
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commission_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_rules_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_texts: {
        Row: {
          body: string
          id: string
          is_draft: boolean
          published_at: string | null
          purpose: string
          version: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          is_draft?: boolean
          published_at?: string | null
          purpose: string
          version: string
        }
        Update: {
          body?: string
          id?: string
          is_draft?: boolean
          published_at?: string | null
          purpose?: string
          version?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          contact: string
          created_at: string
          id: string
          ip_hash: string | null
          locale: string
          message: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          contact: string
          created_at?: string
          id?: string
          ip_hash?: string | null
          locale?: string
          message: string
          name: string
          status?: string
        }
        Update: {
          contact?: string
          created_at?: string
          id?: string
          ip_hash?: string | null
          locale?: string
          message?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      customer_consents: {
        Row: {
          channel: string
          consent_text_id: string
          created_at: string
          customer_id: string
          granted: boolean
          id: string
          ip: unknown
          purpose: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          consent_text_id: string
          created_at?: string
          customer_id: string
          granted: boolean
          id?: string
          ip?: unknown
          purpose: string
          user_agent?: string | null
        }
        Update: {
          channel?: string
          consent_text_id?: string
          created_at?: string
          customer_id?: string
          granted?: boolean
          id?: string
          ip?: unknown
          purpose?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_consents_consent_text_id_fkey"
            columns: ["consent_text_id"]
            isOneToOne: false
            referencedRelation: "consent_texts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_consents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          anonymized_at: string | null
          city_name: string | null
          created_at: string
          email: string | null
          first_order_at: string | null
          id: string
          last_order_at: string | null
          orders_count: number
          phone: string | null
          source_first: string | null
          telegram_chat_id: number | null
          total_spent_minor: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          city_name?: string | null
          created_at?: string
          email?: string | null
          first_order_at?: string | null
          id?: string
          last_order_at?: string | null
          orders_count?: number
          phone?: string | null
          source_first?: string | null
          telegram_chat_id?: number | null
          total_spent_minor?: number
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          city_name?: string | null
          created_at?: string
          email?: string | null
          first_order_at?: string | null
          id?: string
          last_order_at?: string | null
          orders_count?: number
          phone?: string | null
          source_first?: string | null
          telegram_chat_id?: number | null
          total_spent_minor?: number
          updated_at?: string
        }
        Relationships: []
      }
      fiscal_receipts: {
        Row: {
          created_at: string
          fiscal_code: string | null
          id: string
          payment_id: string
          provider: string
          receipt_type: string
          receipt_url: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fiscal_code?: string | null
          id?: string
          payment_id: string
          provider: string
          receipt_type: string
          receipt_url?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          fiscal_code?: string | null
          id?: string
          payment_id?: string
          provider?: string
          receipt_type?: string
          receipt_url?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      important_dates: {
        Row: {
          created_at: string
          customer_id: string
          day: number
          id: string
          is_active: boolean
          last_reminded_year: number | null
          month: number
          occasion_type: string
          relation_label: string | null
          remind_days_before: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          day: number
          id?: string
          is_active?: boolean
          last_reminded_year?: number | null
          month: number
          occasion_type: string
          relation_label?: string | null
          remind_days_before?: number
        }
        Update: {
          created_at?: string
          customer_id?: string
          day?: number
          id?: string
          is_active?: boolean
          last_reminded_year?: number | null
          month?: number
          occasion_type?: string
          relation_label?: string | null
          remind_days_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "important_dates_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_events: {
        Row: {
          attempts: number
          created_at: string
          direction: string
          error: string | null
          event_type: string
          external_id: string | null
          id: string
          integration_id: string
          next_retry_at: string | null
          payload: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          direction: string
          error?: string | null
          event_type: string
          external_id?: string | null
          id?: string
          integration_id: string
          next_retry_at?: string | null
          payload?: Json | null
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          direction?: string
          error?: string | null
          event_type?: string
          external_id?: string | null
          id?: string
          integration_id?: string
          next_retry_at?: string | null
          payload?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_product_mappings: {
        Row: {
          default_wax_seal_color: string | null
          external_sku: string
          id: string
          integration_id: string
          media_type_id: string | null
          price_override_minor: number | null
          style_id: string | null
        }
        ComputedFields: never
        Insert: {
          default_wax_seal_color?: string | null
          external_sku: string
          id?: string
          integration_id: string
          media_type_id?: string | null
          price_override_minor?: number | null
          style_id?: string | null
        }
        Update: {
          default_wax_seal_color?: string | null
          external_sku?: string
          id?: string
          integration_id?: string
          media_type_id?: string | null
          price_override_minor?: number | null
          style_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_product_mappings_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_product_mappings_media_type_id_fkey"
            columns: ["media_type_id"]
            isOneToOne: false
            referencedRelation: "media_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_product_mappings_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "calligraphy_styles"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          created_at: string
          error_count: number
          id: string
          last_sync_at: string | null
          partner_id: string
          platform: string
          settings: NonNullable<Json>
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_count?: number
          id?: string
          last_sync_at?: string | null
          partner_id: string
          platform: string
          settings?: NonNullable<Json>
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_count?: number
          id?: string
          last_sync_at?: string | null
          partner_id?: string
          platform?: string
          settings?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          calligrapher_id: string
          created_at: string
          created_by_user_id: string | null
          delta: number
          id: string
          media_type_id: string
          order_id: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          calligrapher_id: string
          created_at?: string
          created_by_user_id?: string | null
          delta: number
          id?: string
          media_type_id: string
          order_id?: string | null
          reason: string
        }
        Update: {
          calligrapher_id?: string
          created_at?: string
          created_by_user_id?: string | null
          delta?: number
          id?: string
          media_type_id?: string
          order_id?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_media_type_id_fkey"
            columns: ["media_type_id"]
            isOneToOne: false
            referencedRelation: "media_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          account_type: string
          amount_minor: number
          calligrapher_id: string | null
          comment: string | null
          created_at: string
          entry_type: string
          id: string
          is_test: boolean
          order_id: string | null
          partner_id: string | null
          payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_type: string
          amount_minor: number
          calligrapher_id?: string | null
          comment?: string | null
          created_at?: string
          entry_type: string
          id?: string
          is_test?: boolean
          order_id?: string | null
          partner_id?: string | null
          payment_id?: string | null
        }
        Update: {
          account_type?: string
          amount_minor?: number
          calligrapher_id?: string | null
          comment?: string | null
          created_at?: string
          entry_type?: string
          id?: string
          is_test?: boolean
          order_id?: string | null
          partner_id?: string | null
          payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "ledger_entries_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_suppression: {
        Row: {
          contact_hash: string
          created_at: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          contact_hash: string
          created_at?: string
          id?: string
          reason: string
        }
        Update: {
          contact_hash?: string
          created_at?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      media_types: {
        Row: {
          calligrapher_fee_minor: number
          code: string
          description: string | null
          id: string
          is_active: boolean
          max_chars: number
          preview_image_url: string | null
          price_minor: number
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          calligrapher_fee_minor: number
          code: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_chars?: number
          preview_image_url?: string | null
          price_minor: number
          sort_order?: number
          title: string
        }
        Update: {
          calligrapher_fee_minor?: number
          code?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_chars?: number
          preview_image_url?: string | null
          price_minor?: number
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      notification_jobs: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          id: string
          idempotency_key: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          recipient_ref: string
          sent_at: string | null
          status: string
          template: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          recipient_ref: string
          sent_at?: string | null
          status?: string
          template: string
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          recipient_ref?: string
          sent_at?: string | null
          status?: string
          template?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          quantity: number
          sku_snapshot: string
          title_snapshot: string
          unit_price_minor: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          quantity: number
          sku_snapshot: string
          title_snapshot: string
          unit_price_minor: number
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          quantity?: number
          sku_snapshot?: string
          title_snapshot?: string
          unit_price_minor?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_logs: {
        Row: {
          changed_by_user_id: string | null
          comment: string | null
          created_at: string
          id: string
          new_status: string
          old_status: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by_user_id?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          new_status: string
          old_status?: string | null
          order_id: string
        }
        Update: {
          changed_by_user_id?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          new_status?: string
          old_status?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_logs_changed_by_user_id_fkey"
            columns: ["changed_by_user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      orders: {
        Row: {
          calligrapher_id: string | null
          calligrapher_payout_minor: number
          campaign: string | null
          card_text: string | null
          commission_available_at: string | null
          commission_base: string | null
          commission_base_minor: number | null
          commission_fixed_minor: number | null
          commission_rate_bp: number | null
          commission_rule_id: string | null
          commission_status: string
          created_at: string
          customer_id: string | null
          customer_photo_path: string | null
          delivered_at: string | null
          delivery_city_name: string | null
          delivery_city_ref: string | null
          delivery_method: string
          delivery_warehouse_name: string | null
          delivery_warehouse_ref: string | null
          design_code: string | null
          desired_delivery_date: string | null
          external_order_id: string | null
          has_handwritten: boolean
          id: string
          is_sandbox: boolean
          locale: string
          media_type_id: string | null
          occasion: string | null
          order_number: number
          partner_commission_minor: number
          partner_id: string | null
          partner_sub_id: string | null
          payment_status: string
          pii_anonymized_at: string | null
          planned_calligrapher_id: string | null
          planned_ship_date: string | null
          promised_delivery_date: string | null
          qa_photo_path: string | null
          qr_link_id: string | null
          recipient_name: string | null
          recipient_phone: string | null
          sla_deadline_at: string
          source_channel: string
          source_platform: string
          special_notes: string | null
          status: string
          status_token_hash: string | null
          style_id: string | null
          text_token_hash: string | null
          total_minor: number
          updated_at: string
          wax_seal_color: string | null
        }
        ComputedFields: never
        Insert: {
          calligrapher_id?: string | null
          calligrapher_payout_minor?: number
          campaign?: string | null
          card_text?: string | null
          commission_available_at?: string | null
          commission_base?: string | null
          commission_base_minor?: number | null
          commission_fixed_minor?: number | null
          commission_rate_bp?: number | null
          commission_rule_id?: string | null
          commission_status?: string
          created_at?: string
          customer_id?: string | null
          customer_photo_path?: string | null
          delivered_at?: string | null
          delivery_city_name?: string | null
          delivery_city_ref?: string | null
          delivery_method?: string
          delivery_warehouse_name?: string | null
          delivery_warehouse_ref?: string | null
          design_code?: string | null
          desired_delivery_date?: string | null
          external_order_id?: string | null
          has_handwritten?: boolean
          id?: string
          is_sandbox?: boolean
          locale?: string
          media_type_id?: string | null
          occasion?: string | null
          order_number?: never
          partner_commission_minor?: number
          partner_id?: string | null
          partner_sub_id?: string | null
          payment_status?: string
          pii_anonymized_at?: string | null
          planned_calligrapher_id?: string | null
          planned_ship_date?: string | null
          promised_delivery_date?: string | null
          qa_photo_path?: string | null
          qr_link_id?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          sla_deadline_at: string
          source_channel?: string
          source_platform?: string
          special_notes?: string | null
          status?: string
          status_token_hash?: string | null
          style_id?: string | null
          text_token_hash?: string | null
          total_minor: number
          updated_at?: string
          wax_seal_color?: string | null
        }
        Update: {
          calligrapher_id?: string | null
          calligrapher_payout_minor?: number
          campaign?: string | null
          card_text?: string | null
          commission_available_at?: string | null
          commission_base?: string | null
          commission_base_minor?: number | null
          commission_fixed_minor?: number | null
          commission_rate_bp?: number | null
          commission_rule_id?: string | null
          commission_status?: string
          created_at?: string
          customer_id?: string | null
          customer_photo_path?: string | null
          delivered_at?: string | null
          delivery_city_name?: string | null
          delivery_city_ref?: string | null
          delivery_method?: string
          delivery_warehouse_name?: string | null
          delivery_warehouse_ref?: string | null
          design_code?: string | null
          desired_delivery_date?: string | null
          external_order_id?: string | null
          has_handwritten?: boolean
          id?: string
          is_sandbox?: boolean
          locale?: string
          media_type_id?: string | null
          occasion?: string | null
          order_number?: never
          partner_commission_minor?: number
          partner_id?: string | null
          partner_sub_id?: string | null
          payment_status?: string
          pii_anonymized_at?: string | null
          planned_calligrapher_id?: string | null
          planned_ship_date?: string | null
          promised_delivery_date?: string | null
          qa_photo_path?: string | null
          qr_link_id?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          sla_deadline_at?: string
          source_channel?: string
          source_platform?: string
          special_notes?: string | null
          status?: string
          status_token_hash?: string | null
          style_id?: string | null
          text_token_hash?: string | null
          total_minor?: number
          updated_at?: string
          wax_seal_color?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_commission_rule_id_fkey"
            columns: ["commission_rule_id"]
            isOneToOne: false
            referencedRelation: "commission_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_design_code_fkey"
            columns: ["design_code"]
            isOneToOne: false
            referencedRelation: "card_designs"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "orders_media_type_id_fkey"
            columns: ["media_type_id"]
            isOneToOne: false
            referencedRelation: "media_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_planned_calligrapher_id_fkey"
            columns: ["planned_calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_qr_link_id_fkey"
            columns: ["qr_link_id"]
            isOneToOne: false
            referencedRelation: "partner_qr_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "calligraphy_styles"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_sessions: {
        Row: {
          attempts: number
          channel: string
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone: string
        }
        Update: {
          attempts?: number
          channel?: string
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
        }
        Relationships: []
      }
      outbound_webhooks: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          last_http_status: number | null
          next_attempt_at: string
          order_id: string | null
          partner_id: string
          payload: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event_type: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          last_http_status?: number | null
          next_attempt_at?: string
          order_id?: string | null
          partner_id: string
          payload: NonNullable<Json>
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          last_http_status?: number | null
          next_attempt_at?: string
          order_id?: string | null
          partner_id?: string
          payload?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "outbound_webhooks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outbound_webhooks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "outbound_webhooks_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_api_keys: {
        Row: {
          allowed_domains: string[]
          created_at: string
          environment: string
          id: string
          is_active: boolean
          last_used_at: string | null
          partner_id: string
          public_key: string
          secret_key_hash: string
        }
        ComputedFields: never
        Insert: {
          allowed_domains?: string[]
          created_at?: string
          environment?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          partner_id: string
          public_key: string
          secret_key_hash: string
        }
        Update: {
          allowed_domains?: string[]
          created_at?: string
          environment?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          partner_id?: string
          public_key?: string
          secret_key_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_api_keys_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_qr_links: {
        Row: {
          created_at: string
          default_delivery_method: string
          id: string
          is_active: boolean
          label: string
          partner_id: string | null
          scans_count: number
          short_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_delivery_method?: string
          id?: string
          is_active?: boolean
          label: string
          partner_id?: string | null
          scans_count?: number
          short_code: string
        }
        Update: {
          created_at?: string
          default_delivery_method?: string
          id?: string
          is_active?: boolean
          label?: string
          partner_id?: string | null
          scans_count?: number
          short_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_qr_links_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          billing_model: string
          commission_hold_days: number
          company_name: string
          contact_email: string
          contact_phone: string
          contract_date: string | null
          contract_number: string | null
          created_at: string
          edrpou_or_ipn: string | null
          iban: string | null
          id: string
          legal_form: string | null
          partner_kind: string
          revenue_share_bp: number
          settlement_model: string
          slug: string
          terms_accepted_at: string
          terms_accepted_ip: unknown
          updated_at: string
          verification_status: string
          webhook_url: string | null
          widget_config: NonNullable<Json>
          widget_domains: string[]
        }
        ComputedFields: never
        Insert: {
          billing_model?: string
          commission_hold_days?: number
          company_name: string
          contact_email: string
          contact_phone: string
          contract_date?: string | null
          contract_number?: string | null
          created_at?: string
          edrpou_or_ipn?: string | null
          iban?: string | null
          id?: string
          legal_form?: string | null
          partner_kind?: string
          revenue_share_bp?: number
          settlement_model?: string
          slug: string
          terms_accepted_at: string
          terms_accepted_ip?: unknown
          updated_at?: string
          verification_status?: string
          webhook_url?: string | null
          widget_config?: NonNullable<Json>
          widget_domains?: string[]
        }
        Update: {
          billing_model?: string
          commission_hold_days?: number
          company_name?: string
          contact_email?: string
          contact_phone?: string
          contract_date?: string | null
          contract_number?: string | null
          created_at?: string
          edrpou_or_ipn?: string | null
          iban?: string | null
          id?: string
          legal_form?: string | null
          partner_kind?: string
          revenue_share_bp?: number
          settlement_model?: string
          slug?: string
          terms_accepted_at?: string
          terms_accepted_ip?: unknown
          updated_at?: string
          verification_status?: string
          webhook_url?: string | null
          widget_config?: NonNullable<Json>
          widget_domains?: string[]
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          is_test: boolean
          order_id: string
          page_url: string | null
          provider: string
          provider_ref: string
          raw_last_payload: Json | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          is_test: boolean
          order_id: string
          page_url?: string | null
          provider: string
          provider_ref: string
          raw_last_payload?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          is_test?: boolean
          order_id?: string
          page_url?: string | null
          provider?: string
          provider_ref?: string
          raw_last_payload?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount_minor: number
          calligrapher_id: string | null
          created_at: string
          id: string
          partner_id: string | null
          period_from: string | null
          period_to: string | null
          recipient_type: string
          reference: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          calligrapher_id?: string | null
          created_at?: string
          id?: string
          partner_id?: string | null
          period_from?: string | null
          period_to?: string | null
          recipient_type: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          calligrapher_id?: string | null
          created_at?: string
          id?: string
          partner_id?: string | null
          period_from?: string | null
          period_to?: string | null
          recipient_type?: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_bridge_tokens: {
        Row: {
          calligrapher_id: string
          created_at: string
          expires_at: string
          id: string
          order_id: string
          token_hash: string
          uploads: number
        }
        ComputedFields: never
        Insert: {
          calligrapher_id: string
          created_at?: string
          expires_at: string
          id?: string
          order_id: string
          token_hash: string
          uploads?: number
        }
        Update: {
          calligrapher_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          order_id?: string
          token_hash?: string
          uploads?: number
        }
        Relationships: [
          {
            foreignKeyName: "photo_bridge_tokens_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_bridge_tokens_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_bridge_tokens_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      product_categories: {
        Row: {
          id: string
          is_active: boolean
          parent_id: string | null
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          parent_id?: string | null
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          id?: string
          is_active?: boolean
          parent_id?: string | null
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string | null
          id: string
          product_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          alt?: string | null
          id?: string
          product_id: string
          sort_order?: number
          url: string
        }
        Update: {
          alt?: string | null
          id?: string
          product_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          compare_at_price_minor: number | null
          created_at: string
          height_mm: number | null
          id: string
          is_active: boolean
          length_mm: number | null
          low_stock_threshold: number
          price_minor: number
          product_id: string
          sku: string
          title: string
          updated_at: string
          weight_g: number
          width_mm: number | null
        }
        ComputedFields: never
        Insert: {
          compare_at_price_minor?: number | null
          created_at?: string
          height_mm?: number | null
          id?: string
          is_active?: boolean
          length_mm?: number | null
          low_stock_threshold?: number
          price_minor: number
          product_id: string
          sku: string
          title?: string
          updated_at?: string
          weight_g?: number
          width_mm?: number | null
        }
        Update: {
          compare_at_price_minor?: number | null
          created_at?: string
          height_mm?: number | null
          id?: string
          is_active?: boolean
          length_mm?: number | null
          low_stock_threshold?: number
          price_minor?: number
          product_id?: string
          sku?: string
          title?: string
          updated_at?: string
          weight_g?: number
          width_mm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          handwriting_allowed: boolean
          id: string
          is_active: boolean
          occasions: string[]
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          handwriting_allowed?: boolean
          id?: string
          is_active?: boolean
          occasions?: string[]
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          handwriting_allowed?: boolean
          id?: string
          is_active?: boolean
          occasions?: string[]
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_codes: {
        Row: {
          code: string
          id: string
          is_active: boolean
          kind: string
          max_uses: number | null
          used_count: number
          valid_from: string | null
          valid_to: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          is_active?: boolean
          kind: string
          max_uses?: number | null
          used_count?: number
          valid_from?: string | null
          valid_to?: string | null
          value: number
        }
        Update: {
          code?: string
          id?: string
          is_active?: boolean
          kind?: string
          max_uses?: number | null
          used_count?: number
          valid_from?: string | null
          valid_to?: string | null
          value?: number
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          bucket: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      shipments: {
        Row: {
          attempts: number
          cost_minor: number | null
          created_at: string
          id: string
          idempotency_key: string
          label_path: string | null
          last_error: string | null
          order_id: string
          provider: string
          status: string
          ttn_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cost_minor?: number | null
          created_at?: string
          id?: string
          idempotency_key: string
          label_path?: string | null
          last_error?: string | null
          order_id: string
          provider: string
          status?: string
          ttn_number?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          cost_minor?: number | null
          created_at?: string
          id?: string
          idempotency_key?: string
          label_path?: string | null
          last_error?: string | null
          order_id?: string
          provider?: string
          status?: string
          ttn_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          cart_id: string | null
          comment: string | null
          created_at: string
          delta: number
          expires_at: string | null
          id: string
          kind: string
          order_id: string | null
          released_at: string | null
          variant_id: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          cart_id?: string | null
          comment?: string | null
          created_at?: string
          delta: number
          expires_at?: string | null
          id?: string
          kind: string
          order_id?: string | null
          released_at?: string | null
          variant_id: string
          warehouse_id: string
        }
        Update: {
          cart_id?: string | null
          comment?: string | null
          created_at?: string
          delta?: number
          expires_at?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          released_at?: string | null
          variant_id?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "partner_commission_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_codes: {
        Row: {
          code_hash: string
          created_by: string | null
          expires_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_by?: string | null
          expires_at: string
          used_at?: string | null
        }
        Update: {
          code_hash?: string
          created_by?: string | null
          expires_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_link_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_subscribers: {
        Row: {
          chat_id: number
          display_name: string | null
          is_active: boolean
          linked_at: string
          linked_by: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          display_name?: string | null
          is_active?: boolean
          linked_at?: string
          linked_by?: string | null
        }
        Update: {
          chat_id?: number
          display_name?: string | null
          is_active?: boolean
          linked_at?: string
          linked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_subscribers_linked_by_fkey"
            columns: ["linked_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      text_templates: {
        Row: {
          body: string
          id: string
          is_active: boolean
          occasion: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          is_active?: boolean
          occasion: string
          sort_order?: number
          title: string
        }
        Update: {
          body?: string
          id?: string
          is_active?: boolean
          occasion?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      warehouses: {
        Row: {
          city_name: string | null
          code: string
          id: string
          is_active: boolean
          np_sender_warehouse_ref: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          city_name?: string | null
          code: string
          id?: string
          is_active?: boolean
          np_sender_warehouse_ref?: string | null
          title: string
        }
        Update: {
          city_name?: string | null
          code?: string
          id?: string
          is_active?: boolean
          np_sender_warehouse_ref?: string | null
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          account_type: string | null
          balance_minor: number | null
          calligrapher_id: string | null
          is_test: boolean | null
          partner_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ledger_entries_calligrapher_id_fkey"
            columns: ["calligrapher_id"]
            isOneToOne: false
            referencedRelation: "calligraphers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_consent_state: {
        Row: {
          customer_id: string | null
          decided_at: string | null
          granted: boolean | null
          purpose: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "customer_consents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_commission_orders: {
        Row: {
          campaign: string | null
          commission_available_at: string | null
          commission_base: string | null
          commission_base_minor: number | null
          commission_fixed_minor: number | null
          commission_rate_bp: number | null
          commission_state: string | null
          created_at: string | null
          delivered_at: string | null
          external_order_id: string | null
          has_handwritten: boolean | null
          is_sandbox: boolean | null
          order_id: string | null
          order_number: number | null
          partner_commission_minor: number | null
          partner_id: string | null
          partner_sub_id: string | null
          payment_status: string | null
          source_channel: string | null
          status: string | null
          total_minor: number | null
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          commission_available_at?: string | null
          commission_base?: string | null
          commission_base_minor?: number | null
          commission_fixed_minor?: number | null
          commission_rate_bp?: number | null
          commission_state?: never
          created_at?: string | null
          delivered_at?: string | null
          external_order_id?: string | null
          has_handwritten?: boolean | null
          is_sandbox?: boolean | null
          order_id?: string | null
          order_number?: number | null
          partner_commission_minor?: number | null
          partner_id?: string | null
          partner_sub_id?: string | null
          payment_status?: string | null
          source_channel?: string | null
          status?: string | null
          total_minor?: number | null
        }
        Update: {
          campaign?: string | null
          commission_available_at?: string | null
          commission_base?: string | null
          commission_base_minor?: number | null
          commission_fixed_minor?: number | null
          commission_rate_bp?: number | null
          commission_state?: never
          created_at?: string | null
          delivered_at?: string | null
          external_order_id?: string | null
          has_handwritten?: boolean | null
          is_sandbox?: boolean | null
          order_id?: string | null
          order_number?: number | null
          partner_commission_minor?: number | null
          partner_id?: string | null
          partner_sub_id?: string | null
          payment_status?: string | null
          source_channel?: string | null
          status?: string | null
          total_minor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_levels: {
        Row: {
          available: number | null
          on_hand: number | null
          variant_id: string | null
          warehouse_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_add_commission_rule: { Args: { p: Json }; Returns: string }
      admin_add_inventory: {
        Args: {
          p_calligrapher_id: string
          p_media_type_id: string
          p_quantity: number
        }
        Returns: number
      }
      admin_assign_order: {
        Args: { p_calligrapher_id: string; p_order_id: string }
        Returns: string
      }
      admin_cancel_order: {
        Args: { p_order_id: string; p_reason: string; p_refund: boolean }
        Returns: string
      }
      admin_disable_commission_rule: {
        Args: { p_rule_id: string }
        Returns: undefined
      }
      admin_mark_delivered: { Args: { p_order_id: string }; Returns: string }
      admin_qa_decision: {
        Args: { p_approve: boolean; p_comment?: string; p_order_id: string }
        Returns: string
      }
      admin_receive_stock: {
        Args: { p_comment?: string; p_quantity: number; p_variant_id: string }
        Returns: number
      }
      admin_set_calligrapher_schedule: {
        Args: {
          p_calligrapher_id: string
          p_city_name: string
          p_city_np_ref: string
          p_daily_capacity: number
          p_is_available: boolean
          p_same_day_lead_minutes: number
          p_ship_cutoff: string
          p_work_days: number[]
        }
        Returns: undefined
      }
      admin_set_partner_status: {
        Args: { p_partner_id: string; p_status: string }
        Returns: string
      }
      admin_shop_dispatch: { Args: { p_order_id: string }; Returns: string }
      admin_update_partner_terms: {
        Args: { p: Json; p_partner_id: string }
        Returns: undefined
      }
      admin_update_variant: {
        Args: {
          p_is_active: boolean
          p_price_minor: number
          p_variant_id: string
        }
        Returns: undefined
      }
      bridge_submit_photo: {
        Args: { p_path: string; p_token_hash: string }
        Returns: string
      }
      bridge_token_info: {
        Args: { p_token_hash: string }
        Returns: {
          expires_at: string
          media_title: string
          order_id: string
          order_number: number
          status: string
        }[]
      }
      calligrapher_mark_ready: { Args: { p_order_id: string }; Returns: string }
      calligrapher_mark_shipped: {
        Args: { p_order_id: string }
        Returns: string
      }
      calligrapher_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          card_text: string
          delivery_city_name: string
          delivery_method: string
          design_code: string
          design_title: string
          id: string
          is_sandbox: boolean
          media_code: string
          media_title: string
          occasion: string
          order_number: number
          qa_photo_path: string
          recipient_name: string
          sla_deadline_at: string
          special_notes: string
          status: string
          style_code: string
          style_title: string
          tool_name: string
          wax_seal_color: string
        }[]
      }
      calligrapher_shipment: {
        Args: { p_order_id: string }
        Returns: {
          created_at: string
          status: string
          ttn_number: string
        }[]
      }
      calligrapher_start_order: {
        Args: { p_order_id: string }
        Returns: string
      }
      calligrapher_submit_photo: {
        Args: { p_order_id: string; p_path: string }
        Returns: string
      }
      checkout_create_order: {
        Args: { p: Json }
        Returns: {
          is_sandbox: boolean
          order_id: string
          order_number: number
          total_minor: number
        }[]
      }
      cleanup_recipient_pii: {
        Args: { p_days?: number }
        Returns: {
          file_path: string
          order_id: string
        }[]
      }
      create_calligrapher: { Args: { p: Json }; Returns: string }
      hit_rate_limit: {
        Args: { p_bucket: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      order_items_by_token: {
        Args: { p_token_hash: string }
        Returns: {
          quantity: number
          title: string
          unit_price_minor: number
        }[]
      }
      order_page_partner: {
        Args: { p_slug: string }
        Returns: {
          company_name: string
          id: string
          is_sandbox: boolean
          slug: string
          widget_config: Json
        }[]
      }
      order_pending_pay_url: { Args: { p_token_hash: string }; Returns: string }
      order_schedule_by_token: {
        Args: { p_token_hash: string }
        Returns: {
          desired_delivery_date: string
          planned_ship_date: string
          promised_delivery_date: string
        }[]
      }
      order_status_by_token: {
        Args: { p_token_hash: string }
        Returns: {
          city_name: string
          created_at: string
          has_photo: boolean
          history: Json
          media_title: string
          order_number: number
          partner_name: string
          payment_status: string
          recipient_first_name: string
          sla_deadline_at: string
          status: string
          style_title: string
          total_minor: number
          ttn_number: string
        }[]
      }
      payment_page_info: {
        Args: { p_provider: string; p_provider_ref: string }
        Returns: {
          amount_minor: number
          is_test: boolean
          media_title: string
          order_number: number
          partner_name: string
          provider_ref: string
          status: string
        }[]
      }
      record_payment_failure: {
        Args: {
          p_payload?: Json
          p_provider: string
          p_provider_ref: string
          p_reason: string
          p_status: string
        }
        Returns: string
      }
      record_payment_success: {
        Args: { p_payload?: Json; p_provider: string; p_provider_ref: string }
        Returns: string
      }
      register_merchant: {
        Args: { p: Json }
        Returns: {
          partner_id: string
          slug: string
        }[]
      }
      register_qr_scan: {
        Args: { p_anonymous_id?: string; p_short_code: string; p_utm?: Json }
        Returns: {
          partner_slug: string
          qr_link_id: string
        }[]
      }
      schedule_candidates: {
        Args: {
          p_days: number
          p_from: string
          p_media_code: string
          p_style_code: string
        }
        Returns: {
          calligrapher_id: string
          city_name: string
          city_np_ref: string
          daily_capacity: number
          loads: Json
          same_day_lead_minutes: number
          ship_cutoff: string
          work_days: number[]
        }[]
      }
      shop_catalog: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: number
          category_slug: string
          category_title: string
          compare_at_price_minor: number
          description: string
          image_url: string
          occasions: string[]
          price_minor: number
          product_id: string
          sku: string
          slug: string
          title: string
          variant_id: string
          variant_title: string
        }[]
      }
      shop_checkout_create: {
        Args: { p: Json }
        Returns: {
          order_id: string
          order_number: number
          total_minor: number
        }[]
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

