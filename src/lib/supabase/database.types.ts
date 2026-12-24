export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      accountant_invitation_units: {
        Row: {
          church_id: string
          congregation_id: string
          id: number
          invitation_id: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          id?: never
          invitation_id: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          id?: never
          invitation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accountant_invitation_units_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "accountant_invitation_units_church_id_invitation_id_fkey"
            columns: ["church_id", "invitation_id"]
            isOneToOne: false
            referencedRelation: "church_invitations"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      accounts_payable: {
        Row: {
          amount: number | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cashbox_id: string | null
          category_id: string | null
          church_id: string
          congregation_id: string | null
          copied_for_month: string | null
          copied_from_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_id: string | null
          description: string
          document_number: string | null
          due_date: string
          financial_transaction_id: string | null
          has_attachment: boolean
          id: string
          is_checklist: boolean
          metadata: Json
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          paid_date: string | null
          payable_number: string | null
          payment_method_id: string | null
          payment_reference: string | null
          revision: number
          status: string
          supplier_name: string | null
          updated_at: string
        }
        Insert: {
          amount?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cashbox_id?: string | null
          category_id?: string | null
          church_id: string
          congregation_id?: string | null
          copied_for_month?: string | null
          copied_from_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          description: string
          document_number?: string | null
          due_date: string
          financial_transaction_id?: string | null
          has_attachment?: boolean
          id?: string
          is_checklist?: boolean
          metadata?: Json
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_date?: string | null
          payable_number?: string | null
          payment_method_id?: string | null
          payment_reference?: string | null
          revision?: number
          status?: string
          supplier_name?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cashbox_id?: string | null
          category_id?: string | null
          church_id?: string
          congregation_id?: string | null
          copied_for_month?: string | null
          copied_from_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          description?: string
          document_number?: string | null
          due_date?: string
          financial_transaction_id?: string | null
          has_attachment?: boolean
          id?: string
          is_checklist?: boolean
          metadata?: Json
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          paid_date?: string | null
          payable_number?: string | null
          payment_method_id?: string | null
          payment_reference?: string | null
          revision?: number
          status?: string
          supplier_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_payable_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_cashbox_id_fkey"
            columns: ["cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_payable_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "financial_payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payable_category_tenant"
            columns: ["church_id", "category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "payable_copy_tenant"
            columns: ["church_id", "copied_from_id"]
            isOneToOne: false
            referencedRelation: "accounts_payable"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "payable_unit_tenant"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      administrative_document_tags: {
        Row: {
          church_id: string
          created_at: string
          created_by: string
          document_id: string
          tag_id: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by: string
          document_id: string
          tag_id: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string
          document_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "administrative_document_tags_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_document_tags_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_document_tags_document_same_church_fk"
            columns: ["church_id", "document_id"]
            isOneToOne: false
            referencedRelation: "administrative_documents"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "administrative_document_tags_tag_same_church_fk"
            columns: ["church_id", "tag_id"]
            isOneToOne: false
            referencedRelation: "document_tags"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      administrative_documents: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          church_id: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          document_date: string | null
          file_extension: string
          file_size: number
          folder_id: string
          id: string
          mime_type: string
          notes: string | null
          original_file_name: string
          pending_by: string | null
          pending_file_extension: string | null
          pending_file_size: number | null
          pending_mime_type: string | null
          pending_original_file_name: string | null
          pending_started_at: string | null
          pending_storage_path: string | null
          physical_location: string | null
          reference_number: string | null
          status: string
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string
          updated_by: string
          upload_status: string
          uploaded_at: string
          uploaded_by: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          church_id: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          document_date?: string | null
          file_extension: string
          file_size: number
          folder_id: string
          id?: string
          mime_type: string
          notes?: string | null
          original_file_name: string
          pending_by?: string | null
          pending_file_extension?: string | null
          pending_file_size?: number | null
          pending_mime_type?: string | null
          pending_original_file_name?: string | null
          pending_started_at?: string | null
          pending_storage_path?: string | null
          physical_location?: string | null
          reference_number?: string | null
          status?: string
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string
          updated_by: string
          upload_status?: string
          uploaded_at?: string
          uploaded_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          church_id?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          document_date?: string | null
          file_extension?: string
          file_size?: number
          folder_id?: string
          id?: string
          mime_type?: string
          notes?: string | null
          original_file_name?: string
          pending_by?: string | null
          pending_file_extension?: string | null
          pending_file_size?: number | null
          pending_mime_type?: string | null
          pending_original_file_name?: string | null
          pending_started_at?: string | null
          pending_storage_path?: string | null
          physical_location?: string | null
          reference_number?: string | null
          status?: string
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string
          updated_by?: string
          upload_status?: string
          uploaded_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "administrative_documents_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_documents_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_documents_folder_same_church_fk"
            columns: ["church_id", "folder_id"]
            isOneToOne: false
            referencedRelation: "document_folders"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "administrative_documents_pending_by_fkey"
            columns: ["pending_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_documents_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "administrative_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          allow_sensitive_documents: boolean
          app_name: string
          church_id: string
          created_at: string
          dashboard_settings: Json
          default_city: string | null
          default_country: string
          default_state: string | null
          deleted_at: string | null
          display_church_name: string | null
          document_settings: Json
          enable_audit_logs: boolean
          enable_member_auto_code: boolean
          enable_notifications: boolean
          favicon_url: string | null
          id: string
          logo_url: string | null
          max_upload_size_mb: number
          member_code_next_number: number
          member_code_padding: number
          member_code_prefix: string | null
          notification_channels: Json
          primary_color: string | null
          report_settings: Json
          secondary_color: string | null
          status: string
          updated_at: string
        }
        Insert: {
          allow_sensitive_documents?: boolean
          app_name?: string
          church_id: string
          created_at?: string
          dashboard_settings?: Json
          default_city?: string | null
          default_country?: string
          default_state?: string | null
          deleted_at?: string | null
          display_church_name?: string | null
          document_settings?: Json
          enable_audit_logs?: boolean
          enable_member_auto_code?: boolean
          enable_notifications?: boolean
          favicon_url?: string | null
          id?: string
          logo_url?: string | null
          max_upload_size_mb?: number
          member_code_next_number?: number
          member_code_padding?: number
          member_code_prefix?: string | null
          notification_channels?: Json
          primary_color?: string | null
          report_settings?: Json
          secondary_color?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          allow_sensitive_documents?: boolean
          app_name?: string
          church_id?: string
          created_at?: string
          dashboard_settings?: Json
          default_city?: string | null
          default_country?: string
          default_state?: string | null
          deleted_at?: string | null
          display_church_name?: string | null
          document_settings?: Json
          enable_audit_logs?: boolean
          enable_member_auto_code?: boolean
          enable_notifications?: boolean
          favicon_url?: string | null
          id?: string
          logo_url?: string | null
          max_upload_size_mb?: number
          member_code_next_number?: number
          member_code_padding?: number
          member_code_prefix?: string | null
          notification_channels?: Json
          primary_color?: string | null
          report_settings?: Json
          secondary_color?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_profile_id: string | null
          church_id: string | null
          created_at: string
          description: string | null
          entity_id: string | null
          entity_label: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          module: string
          new_values: Json | null
          old_values: Json | null
          severity: string
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_profile_id?: string | null
          church_id?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          module: string
          new_values?: Json | null
          old_values?: Json | null
          severity?: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_profile_id?: string | null
          church_id?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          module?: string
          new_values?: Json | null
          old_values?: Json | null
          severity?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      church_assets: {
        Row: {
          acquired_on: string | null
          asset_number: number
          block_number: string | null
          brand: string | null
          built_area_m2: number | null
          category: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          dimensions: string | null
          energy_unit: string | null
          id: string
          is_estimated: boolean
          land_area_m2: number | null
          license_plate: string | null
          location: string | null
          lot_number: string | null
          model: string | null
          name: string
          notes: string | null
          quantity: number
          registry_number: string | null
          renavam: string | null
          revision: number
          serial_number: string | null
          unit_value: number
          updated_at: string
          updated_by: string
          vehicle_year: number | null
          water_account: string | null
        }
        Insert: {
          acquired_on?: string | null
          asset_number?: number
          block_number?: string | null
          brand?: string | null
          built_area_m2?: number | null
          category: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          dimensions?: string | null
          energy_unit?: string | null
          id?: string
          is_estimated?: boolean
          land_area_m2?: number | null
          license_plate?: string | null
          location?: string | null
          lot_number?: string | null
          model?: string | null
          name: string
          notes?: string | null
          quantity?: number
          registry_number?: string | null
          renavam?: string | null
          revision?: number
          serial_number?: string | null
          unit_value: number
          updated_at?: string
          updated_by?: string
          vehicle_year?: number | null
          water_account?: string | null
        }
        Update: {
          acquired_on?: string | null
          asset_number?: number
          block_number?: string | null
          brand?: string | null
          built_area_m2?: number | null
          category?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          dimensions?: string | null
          energy_unit?: string | null
          id?: string
          is_estimated?: boolean
          land_area_m2?: number | null
          license_plate?: string | null
          location?: string | null
          lot_number?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          quantity?: number
          registry_number?: string | null
          renavam?: string | null
          revision?: number
          serial_number?: string | null
          unit_value?: number
          updated_at?: string
          updated_by?: string
          vehicle_year?: number | null
          water_account?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "church_assets_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "church_assets_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_assets_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_assets_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      church_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          access_id: string | null
          access_scope: string
          cancelled_at: string | null
          church_id: string
          congregation_id: string | null
          created_at: string
          deleted_at: string | null
          email: string
          email_normalized: string
          expires_at: string
          id: string
          invited_at: string
          invited_by: string
          invited_name: string
          ministry_id: string | null
          notes: string | null
          permission_overrides: Json
          region_id: string | null
          role: string
          status: string
          token_hash: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          access_id?: string | null
          access_scope: string
          cancelled_at?: string | null
          church_id: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          email_normalized: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by: string
          invited_name: string
          ministry_id?: string | null
          notes?: string | null
          permission_overrides?: Json
          region_id?: string | null
          role: string
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          access_id?: string | null
          access_scope?: string
          cancelled_at?: string | null
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          email_normalized?: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by?: string
          invited_name?: string
          ministry_id?: string | null
          notes?: string | null
          permission_overrides?: Json
          region_id?: string | null
          role?: string
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "church_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "user_church_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_invitations_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      churches: {
        Row: {
          address: string | null
          city: string | null
          complement: string | null
          country: string
          created_at: string
          deleted_at: string | null
          district: string | null
          document: string | null
          email: string | null
          id: string
          legal_name: string | null
          logo_url: string | null
          name: string
          notes: string | null
          number: string | null
          phone: string | null
          senior_pastor_name: string | null
          senior_pastor_spouse_name: string | null
          state: string | null
          status: string
          updated_at: string
          whatsapp: string | null
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          complement?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          document?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name: string
          notes?: string | null
          number?: string | null
          phone?: string | null
          senior_pastor_name?: string | null
          senior_pastor_spouse_name?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          complement?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          document?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          notes?: string | null
          number?: string | null
          phone?: string | null
          senior_pastor_name?: string | null
          senior_pastor_spouse_name?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Relationships: []
      }
      congregation_documents: {
        Row: {
          category: string
          church_id: string
          congregation_id: string
          deleted_at: string | null
          deleted_by: string | null
          file_size: number
          id: string
          mime_type: string
          original_file_name: string
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string
          upload_status: string
          uploaded_at: string
          uploaded_by: string
        }
        Insert: {
          category?: string
          church_id: string
          congregation_id: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_size: number
          id?: string
          mime_type: string
          original_file_name: string
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string
          upload_status?: string
          uploaded_at?: string
          uploaded_by: string
        }
        Update: {
          category?: string
          church_id?: string
          congregation_id?: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_size?: number
          id?: string
          mime_type?: string
          original_file_name?: string
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string
          upload_status?: string
          uploaded_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "congregation_documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "congregation_documents_congregation_same_church_fk"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "congregation_documents_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "congregation_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      congregation_utility_accounts: {
        Row: {
          church_id: string
          congregation_id: string
          energy_unit: string | null
          water_account: string | null
        }
        Insert: {
          church_id: string
          congregation_id: string
          energy_unit?: string | null
          water_account?: string | null
        }
        Update: {
          church_id?: string
          congregation_id?: string
          energy_unit?: string | null
          water_account?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "congregation_utility_accounts_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: true
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      congregations: {
        Row: {
          address: string | null
          church_id: string
          city: string | null
          code: string | null
          complement: string | null
          country: string
          created_at: string
          deleted_at: string | null
          display_order: number
          district: string | null
          email: string | null
          id: string
          is_headquarters: boolean
          name: string
          notes: string | null
          number: string | null
          pastor_name: string | null
          pastor_spouse_name: string | null
          phone: string | null
          region_id: string | null
          state: string | null
          status: string
          updated_at: string
          whatsapp: string | null
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          church_id: string
          city?: string | null
          code?: string | null
          complement?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          display_order?: number
          district?: string | null
          email?: string | null
          id?: string
          is_headquarters?: boolean
          name: string
          notes?: string | null
          number?: string | null
          pastor_name?: string | null
          pastor_spouse_name?: string | null
          phone?: string | null
          region_id?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          church_id?: string
          city?: string | null
          code?: string | null
          complement?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          display_order?: number
          district?: string | null
          email?: string | null
          id?: string
          is_headquarters?: boolean
          name?: string
          notes?: string | null
          number?: string | null
          pastor_name?: string | null
          pastor_spouse_name?: string | null
          phone?: string | null
          region_id?: string | null
          state?: string | null
          status?: string
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "congregations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "congregations_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      document_categories: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          church_id: string
          color: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          status: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          church_id: string
          color?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          church_id?: string
          color?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_categories_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_categories_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_categories_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_categories_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      document_folders: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          category_id: string
          church_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          id: string
          name: string
          physical_location: string | null
          status: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          category_id: string
          church_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: string
          name: string
          physical_location?: string | null
          status?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          category_id?: string
          church_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          id?: string
          name?: string
          physical_location?: string | null
          status?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_folders_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_folders_category_same_church_fk"
            columns: ["church_id", "category_id"]
            isOneToOne: false
            referencedRelation: "document_categories"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "document_folders_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_folders_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_folders_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      document_tags: {
        Row: {
          church_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          name: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          name: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          name?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_tags_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_tags_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_tags_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_tags_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_checkins: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          checkin_code: string | null
          checkin_method: string
          church_id: string
          created_at: string
          deleted_at: string | null
          device_info: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string
          id: string
          idempotency_key: string | null
          metadata: Json
          notes: string | null
          status: string
          updated_at: string
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checkin_code?: string | null
          checkin_method?: string
          church_id: string
          created_at?: string
          deleted_at?: string | null
          device_info?: string | null
          event_group_id?: string | null
          event_id: string
          event_registration_id: string
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checkin_code?: string | null
          checkin_method?: string
          church_id?: string
          created_at?: string
          deleted_at?: string | null
          device_info?: string | null
          event_group_id?: string | null
          event_id?: string
          event_registration_id?: string
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_checkins_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_checked_in_by_fkey"
            columns: ["checked_in_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_event_group_id_fkey"
            columns: ["event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkins_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_checkins_registration_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["church_id", "event_id", "id"]
          },
        ]
      }
      event_city_quotas: {
        Row: {
          church_id: string
          city: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          id: string
          notes: string | null
          quota_total: number
          state: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          church_id: string
          city: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          id?: string
          notes?: string | null
          quota_total?: number
          state: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          church_id?: string
          city?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          id?: string
          notes?: string | null
          quota_total?: number
          state?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_city_quotas_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_city_quotas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_city_quotas_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_city_quotas_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_city_quotas_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_city_quotas_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_congregation_quotas: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          id: string
          notes: string | null
          quota_total: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          id?: string
          notes?: string | null
          quota_total?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          id?: string
          notes?: string | null
          quota_total?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_congregation_quotas_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_target_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_congregation_quotas_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_documents: {
        Row: {
          checksum: string | null
          church_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          document_type: string
          event_group_id: string | null
          event_id: string
          event_payment_id: string | null
          event_registration_id: string | null
          file_name: string
          file_size: number | null
          file_url: string | null
          id: string
          is_sensitive: boolean
          metadata: Json
          mime_type: string | null
          pending_by: string | null
          pending_expires_at: string | null
          pending_storage_path: string | null
          status: string
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string
          updated_by: string | null
          upload_status: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          checksum?: string | null
          church_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          document_type?: string
          event_group_id?: string | null
          event_id: string
          event_payment_id?: string | null
          event_registration_id?: string | null
          file_name: string
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_sensitive?: boolean
          metadata?: Json
          mime_type?: string | null
          pending_by?: string | null
          pending_expires_at?: string | null
          pending_storage_path?: string | null
          status?: string
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string
          updated_by?: string | null
          upload_status?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          checksum?: string | null
          church_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          document_type?: string
          event_group_id?: string | null
          event_id?: string
          event_payment_id?: string | null
          event_registration_id?: string | null
          file_name?: string
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_sensitive?: boolean
          metadata?: Json
          mime_type?: string | null
          pending_by?: string | null
          pending_expires_at?: string | null
          pending_storage_path?: string | null
          status?: string
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          upload_status?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_event_group_id_fkey"
            columns: ["event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_event_payment_id_fkey"
            columns: ["event_payment_id"]
            isOneToOne: false
            referencedRelation: "event_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_documents_group_tenant_fkey"
            columns: ["church_id", "event_id", "event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_documents_payment_tenant_fkey"
            columns: ["church_id", "event_id", "event_payment_id"]
            isOneToOne: false
            referencedRelation: "event_payments"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_documents_pending_by_fkey"
            columns: ["pending_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_registration_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_documents_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_expenses: {
        Row: {
          amount: number
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          expense_date: string
          id: string
          name: string
          notes: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_mime_type: string | null
          receipt_storage_bucket: string | null
          receipt_storage_path: string | null
          updated_at: string
          updated_by: string | null
          upload_status: string
        }
        Insert: {
          amount: number
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          expense_date: string
          id?: string
          name: string
          notes?: string | null
          receipt_file_name?: string | null
          receipt_file_size?: number | null
          receipt_mime_type?: string | null
          receipt_storage_bucket?: string | null
          receipt_storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          upload_status?: string
        }
        Update: {
          amount?: number
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          expense_date?: string
          id?: string
          name?: string
          notes?: string | null
          receipt_file_name?: string | null
          receipt_file_size?: number | null
          receipt_mime_type?: string | null
          receipt_storage_bucket?: string | null
          receipt_storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          upload_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_expenses_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_expenses_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_expenses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_expenses_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_expenses_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_groups: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          female_count: number
          group_number: string | null
          id: string
          idempotency_key: string | null
          male_count: number
          metadata: Json
          notes: string | null
          origin_church_name: string | null
          origin_city: string
          origin_field_name: string | null
          origin_state: string
          paid_amount: number
          pastor_name: string | null
          pastor_phone: string | null
          payment_status: string
          responsible_email: string | null
          responsible_name: string
          responsible_phone: string | null
          source: string
          status: string
          total_amount: number
          total_registrations: number
          unspecified_count: number
          updated_at: string
          updated_by: string | null
          verification_token_hash: string | null
          verification_token_last4: string | null
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          female_count?: number
          group_number?: string | null
          id?: string
          idempotency_key?: string | null
          male_count?: number
          metadata?: Json
          notes?: string | null
          origin_church_name?: string | null
          origin_city: string
          origin_field_name?: string | null
          origin_state?: string
          paid_amount?: number
          pastor_name?: string | null
          pastor_phone?: string | null
          payment_status?: string
          responsible_email?: string | null
          responsible_name: string
          responsible_phone?: string | null
          source?: string
          status?: string
          total_amount?: number
          total_registrations?: number
          unspecified_count?: number
          updated_at?: string
          updated_by?: string | null
          verification_token_hash?: string | null
          verification_token_last4?: string | null
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id?: string
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          female_count?: number
          group_number?: string | null
          id?: string
          idempotency_key?: string | null
          male_count?: number
          metadata?: Json
          notes?: string | null
          origin_church_name?: string | null
          origin_city?: string
          origin_field_name?: string | null
          origin_state?: string
          paid_amount?: number
          pastor_name?: string | null
          pastor_phone?: string | null
          payment_status?: string
          responsible_email?: string | null
          responsible_name?: string
          responsible_phone?: string | null
          source?: string
          status?: string
          total_amount?: number
          total_registrations?: number
          unspecified_count?: number
          updated_at?: string
          updated_by?: string | null
          verification_token_hash?: string | null
          verification_token_last4?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_groups_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_groups_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_groups_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_groups_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_groups_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_groups_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_items: {
        Row: {
          allow_quantity: boolean
          available_quantity: number | null
          church_id: string
          cost_price: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          event_id: string
          id: string
          is_active: boolean
          is_required: boolean
          item_type: string
          max_quantity: number | null
          min_quantity: number
          name: string
          notes: string | null
          price: number
          settings: Json
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          allow_quantity?: boolean
          available_quantity?: number | null
          church_id: string
          cost_price?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          event_id: string
          id?: string
          is_active?: boolean
          is_required?: boolean
          item_type?: string
          max_quantity?: number | null
          min_quantity?: number
          name: string
          notes?: string | null
          price?: number
          settings?: Json
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_quantity?: boolean
          available_quantity?: number | null
          church_id?: string
          cost_price?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          event_id?: string
          id?: string
          is_active?: boolean
          is_required?: boolean
          item_type?: string
          max_quantity?: number | null
          min_quantity?: number
          name?: string
          notes?: string | null
          price?: number
          settings?: Json
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_items_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_items_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_payment_settings: {
        Row: {
          allow_participant_list: boolean
          allowed_file_types: string[]
          caravan_registration_item_id: string | null
          cash_enabled: boolean
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          id: string
          individual_card_enabled: boolean
          individual_cash_enabled: boolean
          individual_payment_instructions: string | null
          individual_pix_holder_name: string | null
          individual_pix_key: string | null
          individual_pix_mode: string
          individual_pix_qr_file_name: string | null
          individual_pix_qr_storage_bucket: string | null
          individual_pix_qr_storage_path: string | null
          individual_whatsapp_number: string | null
          max_file_size: number
          payment_instructions: string | null
          pix_enabled: boolean
          pix_holder_name: string | null
          pix_key: string | null
          pix_qr_file_name: string | null
          pix_qr_storage_bucket: string | null
          pix_qr_storage_path: string | null
          updated_at: string
          updated_by: string | null
          whatsapp_number: string | null
        }
        Insert: {
          allow_participant_list?: boolean
          allowed_file_types?: string[]
          caravan_registration_item_id?: string | null
          cash_enabled?: boolean
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          id?: string
          individual_card_enabled?: boolean
          individual_cash_enabled?: boolean
          individual_payment_instructions?: string | null
          individual_pix_holder_name?: string | null
          individual_pix_key?: string | null
          individual_pix_mode?: string
          individual_pix_qr_file_name?: string | null
          individual_pix_qr_storage_bucket?: string | null
          individual_pix_qr_storage_path?: string | null
          individual_whatsapp_number?: string | null
          max_file_size?: number
          payment_instructions?: string | null
          pix_enabled?: boolean
          pix_holder_name?: string | null
          pix_key?: string | null
          pix_qr_file_name?: string | null
          pix_qr_storage_bucket?: string | null
          pix_qr_storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          whatsapp_number?: string | null
        }
        Update: {
          allow_participant_list?: boolean
          allowed_file_types?: string[]
          caravan_registration_item_id?: string | null
          cash_enabled?: boolean
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          id?: string
          individual_card_enabled?: boolean
          individual_cash_enabled?: boolean
          individual_payment_instructions?: string | null
          individual_pix_holder_name?: string | null
          individual_pix_key?: string | null
          individual_pix_mode?: string
          individual_pix_qr_file_name?: string | null
          individual_pix_qr_storage_bucket?: string | null
          individual_pix_qr_storage_path?: string | null
          individual_whatsapp_number?: string | null
          max_file_size?: number
          payment_instructions?: string | null
          pix_enabled?: boolean
          pix_holder_name?: string | null
          pix_key?: string | null
          pix_qr_file_name?: string | null
          pix_qr_storage_bucket?: string | null
          pix_qr_storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          whatsapp_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_payment_settings_caravan_registration_item_id_fkey"
            columns: ["caravan_registration_item_id"]
            isOneToOne: false
            referencedRelation: "event_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payment_settings_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payment_settings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payment_settings_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payment_settings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payment_settings_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_payment_settings_item_tenant_fkey"
            columns: ["church_id", "event_id", "caravan_registration_item_id"]
            isOneToOne: false
            referencedRelation: "event_items"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_payment_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_payment_webhook_events: {
        Row: {
          event_id: string | null
          id: string
          payload: Json
          processed_at: string | null
          processing_status: string
          provider: string
          provider_event_id: string
          provider_payment_id: string | null
          received_at: string
        }
        Insert: {
          event_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id: string
          provider_payment_id?: string | null
          received_at?: string
        }
        Update: {
          event_id?: string | null
          id?: string
          payload?: Json
          processed_at?: string | null
          processing_status?: string
          provider?: string
          provider_event_id?: string
          provider_payment_id?: string | null
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_payment_webhook_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_payments: {
        Row: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id: string
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          due_date?: string | null
          event_group_id?: string | null
          event_id: string
          event_registration_id?: string | null
          expires_at?: string | null
          external_reference?: string | null
          failed_at?: string | null
          failed_by?: string | null
          failure_reason?: string | null
          financial_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          installment_number?: number
          installments_total?: number
          metadata?: Json
          notes?: string | null
          paid_at?: string | null
          payer_document?: string | null
          payer_name?: string | null
          payment_channel?: string
          payment_method?: string
          payment_number?: string | null
          payment_status?: string
          provider?: string
          provider_payment_id?: string | null
          provider_status?: string | null
          provider_status_updated_at?: string | null
          receipt_file_name?: string | null
          receipt_file_size?: number | null
          receipt_file_url?: string | null
          receipt_mime_type?: string | null
          receipt_storage_path?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          transaction_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id?: string
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          due_date?: string | null
          event_group_id?: string | null
          event_id?: string
          event_registration_id?: string | null
          expires_at?: string | null
          external_reference?: string | null
          failed_at?: string | null
          failed_by?: string | null
          failure_reason?: string | null
          financial_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          installment_number?: number
          installments_total?: number
          metadata?: Json
          notes?: string | null
          paid_at?: string | null
          payer_document?: string | null
          payer_name?: string | null
          payment_channel?: string
          payment_method?: string
          payment_number?: string | null
          payment_status?: string
          provider?: string
          provider_payment_id?: string | null
          provider_status?: string | null
          provider_status_updated_at?: string | null
          receipt_file_name?: string | null
          receipt_file_size?: number | null
          receipt_file_url?: string | null
          receipt_mime_type?: string | null
          receipt_storage_path?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          transaction_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_payments_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_event_group_id_fkey"
            columns: ["event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_payments_failed_by_fkey"
            columns: ["failed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_group_tenant_fkey"
            columns: ["church_id", "event_id", "event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_payments_refunded_by_fkey"
            columns: ["refunded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_registration_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_payments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_public_checkouts: {
        Row: {
          access_token_hash: string
          checkout_type: string
          church_id: string
          completed_at: string | null
          created_at: string
          draft_payload: Json
          event_id: string
          expires_at: string | null
          group_id: string | null
          id: string
          idempotency_key: string
          payment_flow: string
          payment_method: string
          registration_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          access_token_hash: string
          checkout_type?: string
          church_id: string
          completed_at?: string | null
          created_at?: string
          draft_payload?: Json
          event_id: string
          expires_at?: string | null
          group_id?: string | null
          id?: string
          idempotency_key: string
          payment_flow?: string
          payment_method: string
          registration_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          access_token_hash?: string
          checkout_type?: string
          church_id?: string
          completed_at?: string | null
          created_at?: string
          draft_payload?: Json
          event_id?: string
          expires_at?: string | null
          group_id?: string | null
          id?: string
          idempotency_key?: string
          payment_flow?: string
          payment_method?: string
          registration_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_public_checkouts_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_public_checkouts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_public_checkouts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_public_checkouts_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registration_batches: {
        Row: {
          capacity: number | null
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          ends_at: string | null
          event_id: string
          id: string
          is_active: boolean
          name: string
          price: number
          sort_order: number
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          capacity?: number | null
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_id: string
          id?: string
          is_active?: boolean
          name: string
          price?: number
          sort_order?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          capacity?: number | null
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_id?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          sort_order?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_registration_batches_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_batches_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_batches_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_batches_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registration_batches_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registration_field_values: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          event_registration_field_id: string
          event_registration_id: string
          field_key_snapshot: string
          field_type_snapshot: string
          id: string
          label_snapshot: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          event_registration_field_id: string
          event_registration_id: string
          field_key_snapshot: string
          field_type_snapshot: string
          id?: string
          label_snapshot: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          event_registration_field_id?: string
          event_registration_id?: string
          field_key_snapshot?: string
          field_type_snapshot?: string
          id?: string
          label_snapshot?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "event_registration_field_value_event_registration_field_id_fkey"
            columns: ["event_registration_field_id"]
            isOneToOne: false
            referencedRelation: "event_registration_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_field_values_field_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_field_id"]
            isOneToOne: false
            referencedRelation: "event_registration_fields"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registration_field_values_registration_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registration_field_values_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registration_fields: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          field_key: string
          field_kind: string
          field_type: string
          help_text: string | null
          id: string
          is_active: boolean
          label: string
          options: Json
          sort_order: number
          system_locked: boolean
          updated_at: string
          updated_by: string | null
          visibility: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id: string
          field_key: string
          field_kind?: string
          field_type?: string
          help_text?: string | null
          id?: string
          is_active?: boolean
          label: string
          options?: Json
          sort_order?: number
          system_locked?: boolean
          updated_at?: string
          updated_by?: string | null
          visibility?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_id?: string
          field_key?: string
          field_kind?: string
          field_type?: string
          help_text?: string | null
          id?: string
          is_active?: boolean
          label?: string
          options?: Json
          sort_order?: number
          system_locked?: boolean
          updated_at?: string
          updated_by?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registration_fields_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_fields_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_fields_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_fields_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_fields_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registration_fields_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registration_items: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_group_id: string | null
          event_id: string
          event_item_id: string
          event_registration_batch_id: string | null
          event_registration_id: string | null
          id: string
          item_name: string
          item_type: string
          metadata: Json
          observation: string | null
          quantity: number
          size: string | null
          total_price: number | null
          unit_price: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_group_id?: string | null
          event_id: string
          event_item_id: string
          event_registration_batch_id?: string | null
          event_registration_id?: string | null
          id?: string
          item_name: string
          item_type: string
          metadata?: Json
          observation?: string | null
          quantity?: number
          size?: string | null
          total_price?: number | null
          unit_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          event_group_id?: string | null
          event_id?: string
          event_item_id?: string
          event_registration_batch_id?: string | null
          event_registration_id?: string | null
          id?: string
          item_name?: string
          item_type?: string
          metadata?: Json
          observation?: string | null
          quantity?: number
          size?: string | null
          total_price?: number | null
          unit_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_registration_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_group_id_fkey"
            columns: ["event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_item_id_fkey"
            columns: ["event_item_id"]
            isOneToOne: false
            referencedRelation: "event_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_registration_batch_id_fkey"
            columns: ["event_registration_batch_id"]
            isOneToOne: false
            referencedRelation: "event_registration_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registration_items_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registration_items_group_tenant_fkey"
            columns: ["church_id", "event_id", "event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registration_items_item_tenant_fkey"
            columns: ["church_id", "event_id", "event_item_id"]
            isOneToOne: false
            referencedRelation: "event_items"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registration_items_registration_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registration_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          congregation_id: string | null
          consent_at: string | null
          consent_version: string | null
          created_at: string
          created_by: string | null
          credential_version: number
          deleted_at: string | null
          deleted_by: string | null
          event_group_id: string | null
          event_id: string
          event_registration_batch_id: string | null
          id: string
          idempotency_key: string | null
          member_id: string | null
          metadata: Json
          notes: string | null
          paid_amount: number
          participant_birth_date: string | null
          participant_city: string | null
          participant_document: string | null
          participant_document_normalized: string | null
          participant_email: string | null
          participant_gender: string | null
          participant_name: string
          participant_phone: string | null
          participant_state: string | null
          participant_type: string
          payment_status: string
          preferred_payment_method: string | null
          qr_code_value: string | null
          qr_token_hash: string | null
          qr_token_last4: string | null
          registered_at: string
          registration_number: string | null
          registration_source: string
          remaining_amount: number | null
          reservation_expires_at: string | null
          responsible_name: string | null
          responsible_phone: string | null
          responsible_registration_id: string | null
          status: string
          total_amount: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id: string
          confirmed_at?: string | null
          congregation_id?: string | null
          consent_at?: string | null
          consent_version?: string | null
          created_at?: string
          created_by?: string | null
          credential_version?: number
          deleted_at?: string | null
          deleted_by?: string | null
          event_group_id?: string | null
          event_id: string
          event_registration_batch_id?: string | null
          id?: string
          idempotency_key?: string | null
          member_id?: string | null
          metadata?: Json
          notes?: string | null
          paid_amount?: number
          participant_birth_date?: string | null
          participant_city?: string | null
          participant_document?: string | null
          participant_document_normalized?: string | null
          participant_email?: string | null
          participant_gender?: string | null
          participant_name: string
          participant_phone?: string | null
          participant_state?: string | null
          participant_type?: string
          payment_status?: string
          preferred_payment_method?: string | null
          qr_code_value?: string | null
          qr_token_hash?: string | null
          qr_token_last4?: string | null
          registered_at?: string
          registration_number?: string | null
          registration_source?: string
          remaining_amount?: number | null
          reservation_expires_at?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          responsible_registration_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id?: string
          confirmed_at?: string | null
          congregation_id?: string | null
          consent_at?: string | null
          consent_version?: string | null
          created_at?: string
          created_by?: string | null
          credential_version?: number
          deleted_at?: string | null
          deleted_by?: string | null
          event_group_id?: string | null
          event_id?: string
          event_registration_batch_id?: string | null
          id?: string
          idempotency_key?: string | null
          member_id?: string | null
          metadata?: Json
          notes?: string | null
          paid_amount?: number
          participant_birth_date?: string | null
          participant_city?: string | null
          participant_document?: string | null
          participant_document_normalized?: string | null
          participant_email?: string | null
          participant_gender?: string | null
          participant_name?: string
          participant_phone?: string | null
          participant_state?: string | null
          participant_type?: string
          payment_status?: string
          preferred_payment_method?: string | null
          qr_code_value?: string | null
          qr_token_hash?: string | null
          qr_token_last4?: string | null
          registered_at?: string
          registration_number?: string | null
          registration_source?: string
          remaining_amount?: number | null
          reservation_expires_at?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          responsible_registration_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_batch_tenant_fkey"
            columns: ["church_id", "event_id", "event_registration_batch_id"]
            isOneToOne: false
            referencedRelation: "event_registration_batches"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_congregation_tenant_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_group_id_fkey"
            columns: ["event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_registration_batch_id_fkey"
            columns: ["event_registration_batch_id"]
            isOneToOne: false
            referencedRelation: "event_registration_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_tenant_fkey"
            columns: ["church_id", "event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_group_tenant_fkey"
            columns: ["church_id", "event_id", "event_group_id"]
            isOneToOne: false
            referencedRelation: "event_groups"
            referencedColumns: ["church_id", "event_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_member_tenant_fkey"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "event_registrations_responsible_registration_id_fkey"
            columns: ["responsible_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          allow_installments: boolean
          allow_waitlist: boolean
          banner_storage_bucket: string | null
          banner_storage_path: string | null
          banner_url: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          capacity: number | null
          caravan_sequence: number
          church_id: string
          city: string | null
          complement: string | null
          congregation_id: string | null
          country: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          district: string | null
          ends_at: string | null
          event_scope: string
          event_type: string
          finished_at: string | null
          finished_by: string | null
          host_city: string | null
          host_state: string | null
          id: string
          location_name: string | null
          max_installments: number
          ministry_id: string | null
          name: string
          notes: string | null
          number: string | null
          public_code: string
          published_at: string | null
          published_by: string | null
          quota_mode: string
          region_id: string | null
          registration_ends_at: string | null
          registration_mode: string
          registration_sequence: number
          registration_starts_at: string | null
          registration_status: string
          registrations_closed_at: string | null
          registrations_closed_by: string | null
          registrations_opened_at: string | null
          registrations_opened_by: string | null
          requires_gender_totals: boolean
          requires_group_responsible: boolean
          requires_pastor_info: boolean
          requires_payment: boolean
          settings: Json
          slug: string | null
          starts_at: string
          state: string | null
          status: string
          timezone: string
          updated_at: string
          updated_by: string | null
          uses_registration_batches: boolean
          visibility: string
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          allow_installments?: boolean
          allow_waitlist?: boolean
          banner_storage_bucket?: string | null
          banner_storage_path?: string | null
          banner_url?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          capacity?: number | null
          caravan_sequence?: number
          church_id: string
          city?: string | null
          complement?: string | null
          congregation_id?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          district?: string | null
          ends_at?: string | null
          event_scope?: string
          event_type?: string
          finished_at?: string | null
          finished_by?: string | null
          host_city?: string | null
          host_state?: string | null
          id?: string
          location_name?: string | null
          max_installments?: number
          ministry_id?: string | null
          name: string
          notes?: string | null
          number?: string | null
          public_code?: string
          published_at?: string | null
          published_by?: string | null
          quota_mode?: string
          region_id?: string | null
          registration_ends_at?: string | null
          registration_mode?: string
          registration_sequence?: number
          registration_starts_at?: string | null
          registration_status?: string
          registrations_closed_at?: string | null
          registrations_closed_by?: string | null
          registrations_opened_at?: string | null
          registrations_opened_by?: string | null
          requires_gender_totals?: boolean
          requires_group_responsible?: boolean
          requires_pastor_info?: boolean
          requires_payment?: boolean
          settings?: Json
          slug?: string | null
          starts_at: string
          state?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          uses_registration_batches?: boolean
          visibility?: string
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          allow_installments?: boolean
          allow_waitlist?: boolean
          banner_storage_bucket?: string | null
          banner_storage_path?: string | null
          banner_url?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          capacity?: number | null
          caravan_sequence?: number
          church_id?: string
          city?: string | null
          complement?: string | null
          congregation_id?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          district?: string | null
          ends_at?: string | null
          event_scope?: string
          event_type?: string
          finished_at?: string | null
          finished_by?: string | null
          host_city?: string | null
          host_state?: string | null
          id?: string
          location_name?: string | null
          max_installments?: number
          ministry_id?: string | null
          name?: string
          notes?: string | null
          number?: string | null
          public_code?: string
          published_at?: string | null
          published_by?: string | null
          quota_mode?: string
          region_id?: string | null
          registration_ends_at?: string | null
          registration_mode?: string
          registration_sequence?: number
          registration_starts_at?: string | null
          registration_status?: string
          registrations_closed_at?: string | null
          registrations_closed_by?: string | null
          registrations_opened_at?: string | null
          registrations_opened_by?: string | null
          requires_gender_totals?: boolean
          requires_group_responsible?: boolean
          requires_pastor_info?: boolean
          requires_payment?: boolean
          settings?: Json
          slug?: string | null
          starts_at?: string
          state?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          uses_registration_batches?: boolean
          visibility?: string
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_congregation_tenant_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_finished_by_fkey"
            columns: ["finished_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_ministry_tenant_fkey"
            columns: ["church_id", "ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "events_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_region_tenant_fkey"
            columns: ["church_id", "region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "events_registrations_closed_by_fkey"
            columns: ["registrations_closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_registrations_opened_by_fkey"
            columns: ["registrations_opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_bank_import_batches: {
        Row: {
          balances: Json
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          file_hash: string
          file_name: string
          id: string
          parser_version: string
          reconciliation: string
          reconciliation_reason: string | null
          updated_at: string
        }
        Insert: {
          balances?: Json
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          file_hash: string
          file_name: string
          id?: string
          parser_version: string
          reconciliation: string
          reconciliation_reason?: string | null
          updated_at?: string
        }
        Update: {
          balances?: Json
          cashbox_id?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          file_hash?: string
          file_name?: string
          id?: string
          parser_version?: string
          reconciliation?: string
          reconciliation_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_bank_import_batches_church_id_cashbox_id_fkey"
            columns: ["church_id", "cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_bank_import_batches_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_bank_import_batches_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_bank_import_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_bank_import_events: {
        Row: {
          action: string
          actor_name: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          id: string
          item_id: string
          reason: string | null
          revision: number
        }
        Insert: {
          action: string
          actor_name: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          id?: string
          item_id: string
          reason?: string | null
          revision: number
        }
        Update: {
          action?: string
          actor_name?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          reason?: string | null
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "finance_bank_import_events_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_bank_import_events_church_id_item_id_fkey"
            columns: ["church_id", "item_id"]
            isOneToOne: false
            referencedRelation: "finance_bank_import_items"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_bank_import_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_bank_import_items: {
        Row: {
          amount_cents: number | null
          batch_id: string
          canonical_id: string | null
          cashbox_id: string
          church_id: string
          complement: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          document: string
          draft: Json
          fingerprint: string
          history: string
          id: string
          issue: string | null
          reason: string | null
          result: Json | null
          revision: number
          row_number: number
          source_date: string
          source_value: string
          status: string
          transaction_date: string | null
          updated_at: string
        }
        Insert: {
          amount_cents?: number | null
          batch_id: string
          canonical_id?: string | null
          cashbox_id: string
          church_id: string
          complement?: string
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          document?: string
          draft?: Json
          fingerprint: string
          history?: string
          id?: string
          issue?: string | null
          reason?: string | null
          result?: Json | null
          revision?: number
          row_number: number
          source_date?: string
          source_value?: string
          status?: string
          transaction_date?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          batch_id?: string
          canonical_id?: string | null
          cashbox_id?: string
          church_id?: string
          complement?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          document?: string
          draft?: Json
          fingerprint?: string
          history?: string
          id?: string
          issue?: string | null
          reason?: string | null
          result?: Json | null
          revision?: number
          row_number?: number
          source_date?: string
          source_value?: string
          status?: string
          transaction_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_bank_import_items_church_id_congregation_id_cashb_fkey1"
            columns: [
              "church_id",
              "congregation_id",
              "cashbox_id",
              "canonical_id",
            ]
            isOneToOne: false
            referencedRelation: "finance_bank_import_items"
            referencedColumns: [
              "church_id",
              "congregation_id",
              "cashbox_id",
              "id",
            ]
          },
          {
            foreignKeyName: "finance_bank_import_items_church_id_congregation_id_cashbo_fkey"
            columns: ["church_id", "congregation_id", "cashbox_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "finance_bank_import_batches"
            referencedColumns: [
              "church_id",
              "congregation_id",
              "cashbox_id",
              "id",
            ]
          },
          {
            foreignKeyName: "finance_bank_import_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_bank_import_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_bank_import_links: {
        Row: {
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at: string
          deleted_at: string | null
          finance_revision: number
          id: string
          item_id: string
          transaction_id: string | null
          transfer_id: string | null
        }
        Insert: {
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at?: string
          deleted_at?: string | null
          finance_revision: number
          id?: string
          item_id: string
          transaction_id?: string | null
          transfer_id?: string | null
        }
        Update: {
          cashbox_id?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          deleted_at?: string | null
          finance_revision?: number
          id?: string
          item_id?: string
          transaction_id?: string | null
          transfer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_bank_import_links_church_id_congregation_id_cashbo_fkey"
            columns: ["church_id", "congregation_id", "cashbox_id", "item_id"]
            isOneToOne: false
            referencedRelation: "finance_bank_import_items"
            referencedColumns: [
              "church_id",
              "congregation_id",
              "cashbox_id",
              "id",
            ]
          },
          {
            foreignKeyName: "finance_bank_import_links_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_bank_import_links_church_id_transaction_id_fkey"
            columns: ["church_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_bank_import_links_church_id_transfer_id_fkey"
            columns: ["church_id", "transfer_id"]
            isOneToOne: false
            referencedRelation: "financial_transfers"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      finance_bank_import_operations: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          id: string
          item_id: string
          operation_key: string
          payload_hash: string
          result: Json
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          id?: string
          item_id: string
          operation_key: string
          payload_hash: string
          result: Json
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          operation_key?: string
          payload_hash?: string
          result?: Json
        }
        Relationships: [
          {
            foreignKeyName: "finance_bank_import_operations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_bank_import_operations_church_id_item_id_fkey"
            columns: ["church_id", "item_id"]
            isOneToOne: false
            referencedRelation: "finance_bank_import_items"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_bank_import_operations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_delivery_deadlines: {
        Row: {
          church_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          due_day: number
          effective_month: string
          id: string
          operation_key: string
          payload: Json
          revision: number
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          due_day: number
          effective_month: string
          id?: string
          operation_key: string
          payload: Json
          revision: number
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          due_day?: number
          effective_month?: string
          id?: string
          operation_key?: string
          payload?: Json
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "finance_delivery_deadlines_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_delivery_deadlines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_delivery_events: {
        Row: {
          action: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          delivery_date: string | null
          due_date: string
          id: string
          operation_key: string
          payload: Json
          reason: string
          reference_month: string
          report_delivery_id: string
          revision: number
        }
        Insert: {
          action: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          delivery_date?: string | null
          due_date: string
          id?: string
          operation_key: string
          payload: Json
          reason?: string
          reference_month: string
          report_delivery_id: string
          revision: number
        }
        Update: {
          action?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          delivery_date?: string | null
          due_date?: string
          id?: string
          operation_key?: string
          payload?: Json
          reason?: string
          reference_month?: string
          report_delivery_id?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "finance_delivery_events_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_delivery_events_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_delivery_events_church_id_report_delivery_id_fkey"
            columns: ["church_id", "report_delivery_id"]
            isOneToOne: false
            referencedRelation: "report_deliveries"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_delivery_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_attendances: {
        Row: {
          cancel_reason: string | null
          cashbox_id: string
          church_id: string
          congregation_id: string
          contributor_congregation_id: string | null
          contributor_kind: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          member_id: string | null
          payment_method_id: string
          person_name: string | null
          revision: number
          status: string
          transaction_date: string
          updated_at: string
        }
        Insert: {
          cancel_reason?: string | null
          cashbox_id: string
          church_id: string
          congregation_id: string
          contributor_congregation_id?: string | null
          contributor_kind: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          member_id?: string | null
          payment_method_id: string
          person_name?: string | null
          revision?: number
          status?: string
          transaction_date: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cashbox_id?: string
          church_id?: string
          congregation_id?: string
          contributor_congregation_id?: string | null
          contributor_kind?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          member_id?: string | null
          payment_method_id?: string
          person_name?: string | null
          revision?: number
          status?: string
          transaction_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_attendances_church_id_cashbox_id_payment_method__fkey"
            columns: ["church_id", "cashbox_id", "payment_method_id"]
            isOneToOne: false
            referencedRelation: "financial_cashbox_payment_methods"
            referencedColumns: ["church_id", "cashbox_id", "payment_method_id"]
          },
          {
            foreignKeyName: "financial_attendances_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_attendances_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_attendances_church_id_member_id_fkey"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_attendances_contributor_congregation_fk"
            columns: ["church_id", "contributor_congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_attendances_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_balance_adjustments: {
        Row: {
          amount: number
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          reason: string
          transaction_date: string
          updated_at: string
        }
        Insert: {
          amount: number
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          reason: string
          transaction_date: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cashbox_id?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          reason?: string
          transaction_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_balance_adjustments_church_id_cashbox_id_fkey"
            columns: ["church_id", "cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_balance_adjustments_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_balance_adjustments_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_balance_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_cashbox_payment_methods: {
        Row: {
          cashbox_id: string
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          payment_method_id: string
          updated_at: string
        }
        Insert: {
          cashbox_id: string
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          payment_method_id: string
          updated_at?: string
        }
        Update: {
          cashbox_id?: string
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          payment_method_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_cashbox_payment_meth_church_id_payment_method_id_fkey"
            columns: ["church_id", "payment_method_id"]
            isOneToOne: false
            referencedRelation: "financial_payment_methods"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_cashbox_payment_methods_church_id_cashbox_id_fkey"
            columns: ["church_id", "cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_cashbox_payment_methods_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_cashbox_payment_methods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_cashboxes: {
        Row: {
          account_number: string | null
          accounting_code: string | null
          agency: string | null
          bank_name: string | null
          cashbox_type: string
          church_id: string
          code: string | null
          congregation_id: string | null
          created_at: string
          created_by: string | null
          current_balance: number
          deleted_at: string | null
          description: string | null
          id: string
          is_default: boolean
          name: string
          opening_balance: number
          opening_date: string | null
          pix_key: string | null
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          account_number?: string | null
          accounting_code?: string | null
          agency?: string | null
          bank_name?: string | null
          cashbox_type?: string
          church_id: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          current_balance?: number
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          opening_balance?: number
          opening_date?: string | null
          pix_key?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          accounting_code?: string | null
          agency?: string | null
          bank_name?: string | null
          cashbox_type?: string
          church_id?: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          current_balance?: number
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          opening_balance?: number
          opening_date?: string | null
          pix_key?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_cashbox_unit_fk"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_cashboxes_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_cashboxes_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_cashboxes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_categories: {
        Row: {
          accounting_code: string | null
          category_group: string
          category_type: string
          church_id: string
          code: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_id: string | null
          description: string | null
          generate_receipt: boolean
          id: string
          informative_role: string
          is_default: boolean
          is_offering: boolean
          is_report_delivery_item: boolean
          is_tithe: boolean
          name: string
          parent_id: string | null
          requires_member: boolean
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          accounting_code?: string | null
          category_group?: string
          category_type?: string
          church_id: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          description?: string | null
          generate_receipt?: boolean
          id?: string
          informative_role?: string
          is_default?: boolean
          is_offering?: boolean
          is_report_delivery_item?: boolean
          is_tithe?: boolean
          name: string
          parent_id?: string | null
          requires_member?: boolean
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          accounting_code?: string | null
          category_group?: string
          category_type?: string
          church_id?: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          description?: string | null
          generate_receipt?: boolean
          id?: string
          informative_role?: string
          is_default?: boolean
          is_offering?: boolean
          is_report_delivery_item?: boolean
          is_tithe?: boolean
          name?: string
          parent_id?: string | null
          requires_member?: boolean
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_category_department_fk"
            columns: ["church_id", "department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_category_parent_fk"
            columns: ["church_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_categories_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_categories_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_department_base_versions: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_id: string
          effective_month: string
          id: string
          participates_in_base: boolean
          reason: string | null
          revision: number
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id: string
          effective_month: string
          id?: string
          participates_in_base: boolean
          reason?: string | null
          revision: number
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string
          effective_month?: string
          id?: string
          participates_in_base?: boolean
          reason?: string | null
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_department_base_versions_church_id_department_id_fkey"
            columns: ["church_id", "department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_department_base_versions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_department_base_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_departments: {
        Row: {
          church_id: string
          code: string | null
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_type: string
          description: string | null
          id: string
          is_default: boolean
          name: string
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_type?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_type?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_departments_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_departments_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_departments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_document_uploads: {
        Row: {
          church_id: string
          congregation_id: string
          content_hash: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          file_name: string
          file_size: number
          id: string
          mime_type: string
          pending_path: string
          status: string
          storage_path: string
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          content_hash?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          file_name: string
          file_size: number
          id?: string
          mime_type: string
          pending_path: string
          status?: string
          storage_path: string
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          content_hash?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          file_name?: string
          file_size?: number
          id?: string
          mime_type?: string
          pending_path?: string
          status?: string
          storage_path?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_document_uploads_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_document_uploads_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_document_uploads_church_id_transaction_id_fkey"
            columns: ["church_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_document_uploads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_documents: {
        Row: {
          accounts_payable_id: string | null
          church_id: string
          congregation_id: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          document_type: string
          file_name: string
          file_size: number | null
          file_url: string | null
          financial_receipt_id: string | null
          financial_transaction_id: string | null
          id: string
          is_sensitive: boolean
          metadata: Json
          mime_type: string | null
          status: string
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string
          upload_id: string | null
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          accounts_payable_id?: string | null
          church_id: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          document_type?: string
          file_name: string
          file_size?: number | null
          file_url?: string | null
          financial_receipt_id?: string | null
          financial_transaction_id?: string | null
          id?: string
          is_sensitive?: boolean
          metadata?: Json
          mime_type?: string | null
          status?: string
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string
          upload_id?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          accounts_payable_id?: string | null
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          document_type?: string
          file_name?: string
          file_size?: number | null
          file_url?: string | null
          financial_receipt_id?: string | null
          financial_transaction_id?: string | null
          id?: string
          is_sensitive?: boolean
          metadata?: Json
          mime_type?: string | null
          status?: string
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string
          upload_id?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_document_receipt_fk"
            columns: ["church_id", "financial_receipt_id"]
            isOneToOne: false
            referencedRelation: "financial_receipts"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_document_tx_fk"
            columns: ["church_id", "financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_document_unit_fk"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_document_upload_fk"
            columns: ["church_id", "upload_id"]
            isOneToOne: false
            referencedRelation: "financial_document_uploads"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_documents_accounts_payable_id_fkey"
            columns: ["accounts_payable_id"]
            isOneToOne: false
            referencedRelation: "accounts_payable"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_documents_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_documents_financial_receipt_id_fkey"
            columns: ["financial_receipt_id"]
            isOneToOne: false
            referencedRelation: "financial_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_documents_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_ledger_entries: {
        Row: {
          adjustment_id: string | null
          amount: number
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          entry_kind: string
          financial_date: string
          id: string
          operation_id: string | null
          reverses_entry_id: string | null
          source_revision: number
          transaction_id: string | null
          transfer_id: string | null
          updated_at: string
        }
        Insert: {
          adjustment_id?: string | null
          amount: number
          cashbox_id: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          entry_kind: string
          financial_date: string
          id?: string
          operation_id?: string | null
          reverses_entry_id?: string | null
          source_revision?: number
          transaction_id?: string | null
          transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          adjustment_id?: string | null
          amount?: number
          cashbox_id?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          entry_kind?: string
          financial_date?: string
          id?: string
          operation_id?: string | null
          reverses_entry_id?: string | null
          source_revision?: number
          transaction_id?: string | null
          transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_ledger_entries_church_id_adjustment_id_fkey"
            columns: ["church_id", "adjustment_id"]
            isOneToOne: false
            referencedRelation: "financial_balance_adjustments"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_cashbox_id_fkey"
            columns: ["church_id", "cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_operation_id_fkey"
            columns: ["church_id", "operation_id"]
            isOneToOne: false
            referencedRelation: "financial_operations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_reverses_entry_id_fkey"
            columns: ["church_id", "reverses_entry_id"]
            isOneToOne: false
            referencedRelation: "financial_ledger_entries"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_transaction_id_fkey"
            columns: ["church_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_church_id_transfer_id_fkey"
            columns: ["church_id", "transfer_id"]
            isOneToOne: false
            referencedRelation: "financial_transfers"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_ledger_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_operational_assignments: {
        Row: {
          access_id: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          id: string
          updated_at: string
        }
        Insert: {
          access_id: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          access_id?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_operational_assignment_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_operational_assignments_church_id_access_id_fkey"
            columns: ["church_id", "access_id"]
            isOneToOne: false
            referencedRelation: "user_church_access"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_operational_assignments_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_operational_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_operations: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          kind: string
          operation_key: string
          payload_hash: string
          result: Json | null
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind: string
          operation_key: string
          payload_hash: string
          result?: Json | null
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind?: string
          operation_key?: string
          payload_hash?: string
          result?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_operations_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_operations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_operations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_payment_methods: {
        Row: {
          church_id: string
          code: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_default: boolean
          method_type: string
          name: string
          requires_receipt_upload: boolean
          requires_reference: boolean
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean
          method_type?: string
          name: string
          requires_receipt_upload?: boolean
          requires_reference?: boolean
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean
          method_type?: string
          name?: string
          requires_receipt_upload?: boolean
          requires_reference?: boolean
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_payment_methods_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_payment_methods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_period_revisions: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          month: string
          revision: number
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          month: string
          revision?: number
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          month?: string
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_period_revisions_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_period_revisions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_period_revisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_receipt_items: {
        Row: {
          amount: number
          category_name: string
          church_id: string
          classification_name: string | null
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_name: string
          id: string
          receipt_id: string
          sort_order: number
          transaction_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          category_name: string
          church_id: string
          classification_name?: string | null
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_name: string
          id?: string
          receipt_id: string
          sort_order: number
          transaction_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category_name?: string
          church_id?: string
          classification_name?: string | null
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_name?: string
          id?: string
          receipt_id?: string
          sort_order?: number
          transaction_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_receipt_items_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_receipt_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipt_items_church_id_receipt_id_fkey"
            columns: ["church_id", "receipt_id"]
            isOneToOne: false
            referencedRelation: "financial_receipts"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_receipt_items_church_id_transaction_id_fkey"
            columns: ["church_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_receipt_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_receipt_links: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          expires_at: string
          id: string
          receipt_id: string
          revoked_at: string | null
          token_hash: string
          window_reads: number
          window_started_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          expires_at?: string
          id?: string
          receipt_id: string
          revoked_at?: string | null
          token_hash: string
          window_reads?: number
          window_started_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          expires_at?: string
          id?: string
          receipt_id?: string
          revoked_at?: string | null
          token_hash?: string
          window_reads?: number
          window_started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_receipt_links_church_id_congregation_id_receipt__fkey"
            columns: ["church_id", "congregation_id", "receipt_id"]
            isOneToOne: false
            referencedRelation: "financial_receipts"
            referencedColumns: ["church_id", "congregation_id", "id"]
          },
          {
            foreignKeyName: "financial_receipt_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_receipts: {
        Row: {
          amount: number
          attendance_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          financial_transaction_id: string | null
          id: string
          issued_at: string
          metadata: Json
          person_name: string | null
          print_count: number
          printed_at: string | null
          printed_by: string | null
          printer_name: string | null
          receipt_content: string | null
          receipt_html: string | null
          receipt_number: string
          receipt_status: string
          receipt_title: string | null
          receipt_type: string
          revision: number
          snapshot: Json | null
          supersedes_id: string | null
          updated_at: string
        }
        Insert: {
          amount?: number
          attendance_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          financial_transaction_id?: string | null
          id?: string
          issued_at?: string
          metadata?: Json
          person_name?: string | null
          print_count?: number
          printed_at?: string | null
          printed_by?: string | null
          printer_name?: string | null
          receipt_content?: string | null
          receipt_html?: string | null
          receipt_number: string
          receipt_status?: string
          receipt_title?: string | null
          receipt_type?: string
          revision?: number
          snapshot?: Json | null
          supersedes_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          attendance_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          financial_transaction_id?: string | null
          id?: string
          issued_at?: string
          metadata?: Json
          person_name?: string | null
          print_count?: number
          printed_at?: string | null
          printed_by?: string | null
          printer_name?: string | null
          receipt_content?: string | null
          receipt_html?: string | null
          receipt_number?: string
          receipt_status?: string
          receipt_title?: string | null
          receipt_type?: string
          revision?: number
          snapshot?: Json | null
          supersedes_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_receipt_attendance"
            columns: ["church_id", "attendance_id"]
            isOneToOne: false
            referencedRelation: "financial_attendances"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_receipt_previous"
            columns: ["church_id", "supersedes_id"]
            isOneToOne: false
            referencedRelation: "financial_receipts"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_receipt_transaction"
            columns: ["church_id", "financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_receipts_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipts_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipts_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipts_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_receipts_printed_by_fkey"
            columns: ["printed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_tithe_classifications: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          role_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          role_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          role_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_tithe_classifications_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_tithe_classifications_church_id_role_id_fkey"
            columns: ["church_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_tithe_classifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transaction_revisions: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          new_values: Json
          previous_values: Json | null
          reason: string
          revision: number
          transaction_id: string | null
          transfer_id: string | null
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          new_values: Json
          previous_values?: Json | null
          reason: string
          revision: number
          transaction_id?: string | null
          transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          new_values?: Json
          previous_values?: Json | null
          reason?: string
          revision?: number
          transaction_id?: string | null
          transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transaction_revisions_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transaction_revisions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transaction_revisions_church_id_transaction_id_fkey"
            columns: ["church_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transaction_revisions_church_id_transfer_id_fkey"
            columns: ["church_id", "transfer_id"]
            isOneToOne: false
            referencedRelation: "financial_transfers"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transaction_revisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          amount: number
          attendance_id: string | null
          beneficiary_name: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cashbox_id: string | null
          category_id: string
          category_name: string | null
          church_id: string
          classification_name: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          congregation_id: string | null
          contributor_congregation_id: string | null
          contributor_kind: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_id: string | null
          department_name: string | null
          description: string | null
          document_number: string | null
          generate_receipt: boolean
          has_attachment: boolean
          id: string
          is_unregistered_person: boolean
          member_id: string | null
          metadata: Json
          notes: string | null
          payment_method_id: string | null
          payment_reference: string | null
          person_name: string | null
          receipt_printed: boolean
          reference_month: number | null
          reference_year: number | null
          revision: number
          source_type: string
          status: string
          tithe_classification_id: string | null
          transaction_date: string
          transaction_number: string | null
          transaction_type: string
          updated_at: string
        }
        Insert: {
          amount?: number
          attendance_id?: string | null
          beneficiary_name?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cashbox_id?: string | null
          category_id: string
          category_name?: string | null
          church_id: string
          classification_name?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          congregation_id?: string | null
          contributor_congregation_id?: string | null
          contributor_kind?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          department_name?: string | null
          description?: string | null
          document_number?: string | null
          generate_receipt?: boolean
          has_attachment?: boolean
          id?: string
          is_unregistered_person?: boolean
          member_id?: string | null
          metadata?: Json
          notes?: string | null
          payment_method_id?: string | null
          payment_reference?: string | null
          person_name?: string | null
          receipt_printed?: boolean
          reference_month?: number | null
          reference_year?: number | null
          revision?: number
          source_type?: string
          status?: string
          tithe_classification_id?: string | null
          transaction_date?: string
          transaction_number?: string | null
          transaction_type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          attendance_id?: string | null
          beneficiary_name?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cashbox_id?: string | null
          category_id?: string
          category_name?: string | null
          church_id?: string
          classification_name?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          congregation_id?: string | null
          contributor_congregation_id?: string | null
          contributor_kind?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          department_name?: string | null
          description?: string | null
          document_number?: string | null
          generate_receipt?: boolean
          has_attachment?: boolean
          id?: string
          is_unregistered_person?: boolean
          member_id?: string | null
          metadata?: Json
          notes?: string | null
          payment_method_id?: string | null
          payment_reference?: string | null
          person_name?: string | null
          receipt_printed?: boolean
          reference_month?: number | null
          reference_year?: number | null
          revision?: number
          source_type?: string
          status?: string
          tithe_classification_id?: string | null
          transaction_date?: string
          transaction_number?: string | null
          transaction_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_tx_attendance"
            columns: ["church_id", "attendance_id"]
            isOneToOne: false
            referencedRelation: "financial_attendances"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_tx_box_method"
            columns: ["church_id", "cashbox_id", "payment_method_id"]
            isOneToOne: false
            referencedRelation: "financial_cashbox_payment_methods"
            referencedColumns: ["church_id", "cashbox_id", "payment_method_id"]
          },
          {
            foreignKeyName: "finance_tx_category"
            columns: ["church_id", "category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_tx_classification"
            columns: ["church_id", "tithe_classification_id"]
            isOneToOne: false
            referencedRelation: "financial_tithe_classifications"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_tx_department"
            columns: ["church_id", "department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_tx_member"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "finance_tx_unit"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transactions_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_cashbox_id_fkey"
            columns: ["cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_contributor_congregation_fk"
            columns: ["church_id", "contributor_congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "financial_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "financial_payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transfers: {
        Row: {
          amount: number
          cancel_reason: string | null
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          revision: number
          source_cashbox_id: string
          status: string
          target_cashbox_id: string
          transaction_date: string
          updated_at: string
        }
        Insert: {
          amount: number
          cancel_reason?: string | null
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          revision?: number
          source_cashbox_id: string
          status?: string
          target_cashbox_id: string
          transaction_date: string
          updated_at?: string
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          revision?: number
          source_cashbox_id?: string
          status?: string
          target_cashbox_id?: string
          transaction_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transfers_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transfers_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transfers_church_id_source_cashbox_id_fkey"
            columns: ["church_id", "source_cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transfers_church_id_target_cashbox_id_fkey"
            columns: ["church_id", "target_cashbox_id"]
            isOneToOne: false
            referencedRelation: "financial_cashboxes"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "financial_transfers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_credential_tokens: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          id: string
          issued_at: string | null
          member_id: string
          pending_expires_at: string
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: string
          token_hash: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string | null
          member_id: string
          pending_expires_at: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string | null
          member_id?: string
          pending_expires_at?: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_credential_tokens_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_credential_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_credential_tokens_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_credential_tokens_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_documents: {
        Row: {
          church_id: string
          created_at: string
          deleted_at: string | null
          description: string | null
          document_type: string
          file_name: string
          file_size: number | null
          id: string
          is_sensitive: boolean
          member_id: string
          mime_type: string | null
          storage_bucket: string
          storage_path: string
          title: string
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          church_id: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          document_type: string
          file_name: string
          file_size?: number | null
          id?: string
          is_sensitive?: boolean
          member_id: string
          mime_type?: string | null
          storage_bucket?: string
          storage_path: string
          title: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          church_id?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          document_type?: string
          file_name?: string
          file_size?: number | null
          id?: string
          is_sensitive?: boolean
          member_id?: string
          mime_type?: string | null
          storage_bucket?: string
          storage_path?: string
          title?: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_documents_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_documents_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_documents_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      member_history: {
        Row: {
          church_id: string
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          event_date: string
          history_type: string
          id: string
          is_sensitive: boolean
          member_id: string
          metadata: Json
          new_value: string | null
          old_value: string | null
          title: string
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          event_date?: string
          history_type: string
          id?: string
          is_sensitive?: boolean
          member_id: string
          metadata?: Json
          new_value?: string | null
          old_value?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          event_date?: string
          history_type?: string
          id?: string
          is_sensitive?: boolean
          member_id?: string
          metadata?: Json
          new_value?: string | null
          old_value?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_history_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_history_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_history_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_history_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      member_import_batches: {
        Row: {
          church_id: string
          completed_at: string | null
          confirmed_at: string | null
          congregation_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          error_rows: number
          failure_code: string | null
          failure_message: string | null
          file_sha256: string
          file_size_bytes: number
          id: string
          imported_rows: number
          normalization_version: number
          original_filename: string
          rolled_back_at: string | null
          rolled_back_by: string | null
          settings_snapshot: Json
          skipped_rows: number
          source_system: string
          status: string
          total_rows: number
          updated_at: string
          valid_rows: number
          validated_at: string | null
          warning_rows: number
          worksheet_name: string
        }
        Insert: {
          church_id: string
          completed_at?: string | null
          confirmed_at?: string | null
          congregation_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          error_rows?: number
          failure_code?: string | null
          failure_message?: string | null
          file_sha256: string
          file_size_bytes: number
          id?: string
          imported_rows?: number
          normalization_version?: number
          original_filename: string
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          settings_snapshot?: Json
          skipped_rows?: number
          source_system?: string
          status?: string
          total_rows?: number
          updated_at?: string
          valid_rows?: number
          validated_at?: string | null
          warning_rows?: number
          worksheet_name: string
        }
        Update: {
          church_id?: string
          completed_at?: string | null
          confirmed_at?: string | null
          congregation_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          error_rows?: number
          failure_code?: string | null
          failure_message?: string | null
          file_sha256?: string
          file_size_bytes?: number
          id?: string
          imported_rows?: number
          normalization_version?: number
          original_filename?: string
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          settings_snapshot?: Json
          skipped_rows?: number
          source_system?: string
          status?: string
          total_rows?: number
          updated_at?: string
          valid_rows?: number
          validated_at?: string | null
          warning_rows?: number
          worksheet_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_import_batches_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_import_batches_congregation_same_church_fk"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_import_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_import_batches_rolled_back_by_fkey"
            columns: ["rolled_back_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_import_items: {
        Row: {
          baptism_date: string | null
          batch_id: string
          birth_date: string | null
          church_id: string
          city: string | null
          classification: string
          conversion_date: string | null
          cpf: string | null
          created_at: string
          decision: string
          father_name: string | null
          full_name: string
          gender: string | null
          gender_raw: string | null
          holy_spirit_baptism_date: string | null
          id: string
          imported_at: string | null
          imported_member_code: string | null
          imported_member_id: string | null
          issues: Json
          marital_status: string | null
          marital_status_raw: string | null
          mother_name: string | null
          natural_city: string | null
          natural_state: string | null
          normalized_name_key: string
          phone_raw: string | null
          planned_member_id: string
          received_date: string | null
          role_id: string | null
          role_raw: string
          role_title_variant: string
          row_number: number
          source_data: Json
          state: string | null
          updated_at: string
          whatsapp: string | null
          zip_code: string | null
        }
        Insert: {
          baptism_date?: string | null
          batch_id: string
          birth_date?: string | null
          church_id: string
          city?: string | null
          classification: string
          conversion_date?: string | null
          cpf?: string | null
          created_at?: string
          decision?: string
          father_name?: string | null
          full_name: string
          gender?: string | null
          gender_raw?: string | null
          holy_spirit_baptism_date?: string | null
          id?: string
          imported_at?: string | null
          imported_member_code?: string | null
          imported_member_id?: string | null
          issues?: Json
          marital_status?: string | null
          marital_status_raw?: string | null
          mother_name?: string | null
          natural_city?: string | null
          natural_state?: string | null
          normalized_name_key: string
          phone_raw?: string | null
          planned_member_id?: string
          received_date?: string | null
          role_id?: string | null
          role_raw: string
          role_title_variant?: string
          row_number: number
          source_data: Json
          state?: string | null
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Update: {
          baptism_date?: string | null
          batch_id?: string
          birth_date?: string | null
          church_id?: string
          city?: string | null
          classification?: string
          conversion_date?: string | null
          cpf?: string | null
          created_at?: string
          decision?: string
          father_name?: string | null
          full_name?: string
          gender?: string | null
          gender_raw?: string | null
          holy_spirit_baptism_date?: string | null
          id?: string
          imported_at?: string | null
          imported_member_code?: string | null
          imported_member_id?: string | null
          issues?: Json
          marital_status?: string | null
          marital_status_raw?: string | null
          mother_name?: string | null
          natural_city?: string | null
          natural_state?: string | null
          normalized_name_key?: string
          phone_raw?: string | null
          planned_member_id?: string
          received_date?: string | null
          role_id?: string | null
          role_raw?: string
          role_title_variant?: string
          row_number?: number
          source_data?: Json
          state?: string | null
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_import_items_batch_same_church_fk"
            columns: ["church_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "member_import_batches"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_import_items_imported_member_id_fkey"
            columns: ["imported_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_import_items_role_same_church_fk"
            columns: ["church_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      member_ministries: {
        Row: {
          church_id: string
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_date: string | null
          id: string
          is_leader: boolean
          is_primary: boolean
          member_id: string
          ministry_id: string
          notes: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          is_leader?: boolean
          is_primary?: boolean
          member_id: string
          ministry_id: string
          notes?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          is_leader?: boolean
          is_primary?: boolean
          member_id?: string
          ministry_id?: string
          notes?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_ministries_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_ministries_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_ministries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_ministries_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
        ]
      }
      member_pastoral_notes: {
        Row: {
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          member_id: string
          notes: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          member_id: string
          notes: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          member_id?: string
          notes?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_pastoral_notes_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_pastoral_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_pastoral_notes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_pastoral_notes_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_pastoral_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_roles: {
        Row: {
          church_id: string
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          end_date: string | null
          id: string
          is_primary: boolean
          member_id: string
          notes: string | null
          role_id: string
          start_date: string | null
          status: string
          title_variant: string
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          is_primary?: boolean
          member_id: string
          notes?: string | null
          role_id: string
          start_date?: string | null
          status?: string
          title_variant?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          end_date?: string | null
          id?: string
          is_primary?: boolean
          member_id?: string
          notes?: string | null
          role_id?: string
          start_date?: string | null
          status?: string
          title_variant?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_roles_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_roles_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_roles_congregation_same_church_fk"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_roles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_roles_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_roles_role_same_church_fk"
            columns: ["church_id", "role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["church_id", "id"]
          },
        ]
      }
      member_sensitive_identity: {
        Row: {
          church_id: string
          cpf: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          issuing_agency: string | null
          member_id: string
          rg: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          church_id: string
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          issuing_agency?: string | null
          member_id: string
          rg?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          church_id?: string
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          issuing_agency?: string | null
          member_id?: string
          rg?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_sensitive_identity_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_sensitive_identity_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_sensitive_identity_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_sensitive_identity_member_same_church_fk"
            columns: ["church_id", "member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "member_sensitive_identity_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          address: string | null
          baptism_church: string | null
          baptism_date: string | null
          birth_date: string | null
          birthday_mmdd: number | null
          church_id: string
          city: string | null
          complement: string | null
          congregation_id: string
          conversion_date: string | null
          country: string
          created_at: string
          deleted_at: string | null
          district: string | null
          education_level: string | null
          email: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          has_holy_spirit_baptism: boolean
          history_migration_status: string | null
          history_migration_updated_at: string | null
          history_migration_updated_by: string | null
          holy_spirit_baptism_date: string | null
          id: string
          inactive_reason: string | null
          landline: string | null
          legacy_registration_date: string | null
          letter_destination_church: string | null
          letter_origin_church: string | null
          marital_status: string | null
          member_code: string | null
          member_status: string
          member_type: string
          mother_name: string | null
          nationality: string | null
          natural_city: string | null
          natural_state: string | null
          notes: string | null
          number: string | null
          physical_file_number: string | null
          preferred_name: string | null
          previous_church: string | null
          profession: string | null
          received_by: string | null
          received_date: string | null
          source_import_batch_id: string | null
          spouse_name: string | null
          state: string | null
          transfer_date: string | null
          updated_at: string
          whatsapp: string | null
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          baptism_church?: string | null
          baptism_date?: string | null
          birth_date?: string | null
          birthday_mmdd?: number | null
          church_id: string
          city?: string | null
          complement?: string | null
          congregation_id: string
          conversion_date?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          education_level?: string | null
          email?: string | null
          father_name?: string | null
          full_name: string
          gender?: string | null
          has_holy_spirit_baptism?: boolean
          history_migration_status?: string | null
          history_migration_updated_at?: string | null
          history_migration_updated_by?: string | null
          holy_spirit_baptism_date?: string | null
          id?: string
          inactive_reason?: string | null
          landline?: string | null
          legacy_registration_date?: string | null
          letter_destination_church?: string | null
          letter_origin_church?: string | null
          marital_status?: string | null
          member_code?: string | null
          member_status?: string
          member_type?: string
          mother_name?: string | null
          nationality?: string | null
          natural_city?: string | null
          natural_state?: string | null
          notes?: string | null
          number?: string | null
          physical_file_number?: string | null
          preferred_name?: string | null
          previous_church?: string | null
          profession?: string | null
          received_by?: string | null
          received_date?: string | null
          source_import_batch_id?: string | null
          spouse_name?: string | null
          state?: string | null
          transfer_date?: string | null
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          baptism_church?: string | null
          baptism_date?: string | null
          birth_date?: string | null
          birthday_mmdd?: number | null
          church_id?: string
          city?: string | null
          complement?: string | null
          congregation_id?: string
          conversion_date?: string | null
          country?: string
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          education_level?: string | null
          email?: string | null
          father_name?: string | null
          full_name?: string
          gender?: string | null
          has_holy_spirit_baptism?: boolean
          history_migration_status?: string | null
          history_migration_updated_at?: string | null
          history_migration_updated_by?: string | null
          holy_spirit_baptism_date?: string | null
          id?: string
          inactive_reason?: string | null
          landline?: string | null
          legacy_registration_date?: string | null
          letter_destination_church?: string | null
          letter_origin_church?: string | null
          marital_status?: string | null
          member_code?: string | null
          member_status?: string
          member_type?: string
          mother_name?: string | null
          nationality?: string | null
          natural_city?: string | null
          natural_state?: string | null
          notes?: string | null
          number?: string | null
          physical_file_number?: string | null
          preferred_name?: string | null
          previous_church?: string | null
          profession?: string | null
          received_by?: string | null
          received_date?: string | null
          source_import_batch_id?: string | null
          spouse_name?: string | null
          state?: string | null
          transfer_date?: string | null
          updated_at?: string
          whatsapp?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_history_migration_updated_by_fkey"
            columns: ["history_migration_updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "members_source_import_batch_id_fkey"
            columns: ["source_import_batch_id"]
            isOneToOne: false
            referencedRelation: "member_import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      ministries: {
        Row: {
          category: string
          church_id: string
          congregation_id: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_global: boolean
          leader_member_id: string | null
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          category?: string
          church_id: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_global?: boolean
          leader_member_id?: string | null
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_global?: boolean
          leader_member_id?: string | null
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministries_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministries_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministries_leader_member_id_fkey"
            columns: ["leader_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          is_sensitive: boolean
          key: string
          module: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          action: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean
          key: string
          module: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          action?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean
          key?: string
          module?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accepted_terms_at: string | null
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          display_name: string | null
          email: string | null
          full_name: string | null
          id: string
          is_platform_admin: boolean
          last_seen_at: string | null
          locale: string
          phone: string | null
          status: string
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          accepted_terms_at?: string | null
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_platform_admin?: boolean
          last_seen_at?: string | null
          locale?: string
          phone?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          accepted_terms_at?: string | null
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_platform_admin?: boolean
          last_seen_at?: string | null
          locale?: string
          phone?: string | null
          status?: string
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      regions: {
        Row: {
          church_id: string
          coordinator_name: string | null
          coordinator_phone: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          display_order: number
          id: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          coordinator_name?: string | null
          coordinator_phone?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          coordinator_name?: string | null
          coordinator_phone?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      report_deliveries: {
        Row: {
          calculation_mode: string
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          delivered_at: string | null
          delivered_by: string | null
          delivery_number: string | null
          finalized_at: string | null
          finalized_by: string | null
          gross_amount: number
          id: string
          metadata: Json
          net_congregation_amount: number
          net_pastoral_prebend_amount: number
          notes: string | null
          pastoral_prebend_amount: number
          pastoral_prebend_tithe_amount: number
          period_end: string
          period_start: string
          reference_month: number
          reference_year: number
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          total_central_income: number
          total_congregation_expense: number
          total_expense: number
          total_income: number
          updated_at: string
        }
        Insert: {
          calculation_mode?: string
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_number?: string | null
          finalized_at?: string | null
          finalized_by?: string | null
          gross_amount?: number
          id?: string
          metadata?: Json
          net_congregation_amount?: number
          net_pastoral_prebend_amount?: number
          notes?: string | null
          pastoral_prebend_amount?: number
          pastoral_prebend_tithe_amount?: number
          period_end: string
          period_start: string
          reference_month: number
          reference_year: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total_central_income?: number
          total_congregation_expense?: number
          total_expense?: number
          total_income?: number
          updated_at?: string
        }
        Update: {
          calculation_mode?: string
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_number?: string | null
          finalized_at?: string | null
          finalized_by?: string | null
          gross_amount?: number
          id?: string
          metadata?: Json
          net_congregation_amount?: number
          net_pastoral_prebend_amount?: number
          notes?: string | null
          pastoral_prebend_amount?: number
          pastoral_prebend_tithe_amount?: number
          period_end?: string
          period_start?: string
          reference_month?: number
          reference_year?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total_central_income?: number
          total_congregation_expense?: number
          total_expense?: number
          total_income?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_deliveries_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_delivered_by_fkey"
            columns: ["delivered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_finalized_by_fkey"
            columns: ["finalized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_delivery_items: {
        Row: {
          affects_pastoral_prebend: boolean
          applies_to_central_church: boolean
          applies_to_congregation: boolean
          base_amount: number
          calculated_amount: number
          calculation_base: string
          category_id: string | null
          central_transaction_id: string | null
          church_id: string
          congregation_id: string
          congregation_transaction_id: string | null
          created_at: string
          created_by: string | null
          deducts_from_pastoral_prebend: boolean
          deleted_at: string | null
          fixed_amount: number | null
          generate_central_income: boolean
          generate_congregation_expense: boolean
          id: string
          manual_amount: number | null
          metadata: Json
          notes: string | null
          percentage_value: number | null
          report_delivery_id: string
          report_delivery_rule_id: string | null
          rule_code: string | null
          rule_description: string | null
          rule_name: string
          rule_nature: string
          rule_type: string
          sort_order: number
          updated_at: string
          version_id: string | null
        }
        Insert: {
          affects_pastoral_prebend?: boolean
          applies_to_central_church?: boolean
          applies_to_congregation?: boolean
          base_amount?: number
          calculated_amount?: number
          calculation_base: string
          category_id?: string | null
          central_transaction_id?: string | null
          church_id: string
          congregation_id: string
          congregation_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          deducts_from_pastoral_prebend?: boolean
          deleted_at?: string | null
          fixed_amount?: number | null
          generate_central_income?: boolean
          generate_congregation_expense?: boolean
          id?: string
          manual_amount?: number | null
          metadata?: Json
          notes?: string | null
          percentage_value?: number | null
          report_delivery_id: string
          report_delivery_rule_id?: string | null
          rule_code?: string | null
          rule_description?: string | null
          rule_name: string
          rule_nature: string
          rule_type: string
          sort_order?: number
          updated_at?: string
          version_id?: string | null
        }
        Update: {
          affects_pastoral_prebend?: boolean
          applies_to_central_church?: boolean
          applies_to_congregation?: boolean
          base_amount?: number
          calculated_amount?: number
          calculation_base?: string
          category_id?: string | null
          central_transaction_id?: string | null
          church_id?: string
          congregation_id?: string
          congregation_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          deducts_from_pastoral_prebend?: boolean
          deleted_at?: string | null
          fixed_amount?: number | null
          generate_central_income?: boolean
          generate_congregation_expense?: boolean
          id?: string
          manual_amount?: number | null
          metadata?: Json
          notes?: string | null
          percentage_value?: number | null
          report_delivery_id?: string
          report_delivery_rule_id?: string | null
          rule_code?: string | null
          rule_description?: string | null
          rule_name?: string
          rule_nature?: string
          rule_type?: string
          sort_order?: number
          updated_at?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_report_version"
            columns: ["church_id", "version_id"]
            isOneToOne: false
            referencedRelation: "report_delivery_versions"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_central_transaction_id_fkey"
            columns: ["central_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_congregation_transaction_id_fkey"
            columns: ["congregation_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_report_delivery_id_fkey"
            columns: ["report_delivery_id"]
            isOneToOne: false
            referencedRelation: "report_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_items_report_delivery_rule_id_fkey"
            columns: ["report_delivery_rule_id"]
            isOneToOne: false
            referencedRelation: "report_delivery_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      report_delivery_rule_sets: {
        Row: {
          church_id: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          effective_month: string
          id: string
          items: Json
          reason: string | null
          revision: number
          updated_at: string
        }
        Insert: {
          church_id: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effective_month: string
          id?: string
          items: Json
          reason?: string | null
          revision: number
          updated_at?: string
        }
        Update: {
          church_id?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effective_month?: string
          id?: string
          items?: Json
          reason?: string | null
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_delivery_rule_sets_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_rule_sets_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_rule_sets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_delivery_rules: {
        Row: {
          affects_pastoral_prebend: boolean
          applies_to_central_church: boolean
          applies_to_congregation: boolean
          calculation_base: string
          category_id: string | null
          church_id: string
          code: string | null
          congregation_id: string | null
          created_at: string
          created_by: string | null
          deducts_from_pastoral_prebend: boolean
          deleted_at: string | null
          description: string | null
          effective_from: string
          effective_until: string | null
          fixed_amount: number | null
          generate_central_income: boolean
          generate_congregation_expense: boolean
          id: string
          is_default: boolean
          is_required: boolean
          metadata: Json
          name: string
          percentage_value: number | null
          rule_nature: string
          rule_set_id: string | null
          rule_type: string
          sort_order: number
          status: string
          updated_at: string
        }
        Insert: {
          affects_pastoral_prebend?: boolean
          applies_to_central_church?: boolean
          applies_to_congregation?: boolean
          calculation_base?: string
          category_id?: string | null
          church_id: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deducts_from_pastoral_prebend?: boolean
          deleted_at?: string | null
          description?: string | null
          effective_from?: string
          effective_until?: string | null
          fixed_amount?: number | null
          generate_central_income?: boolean
          generate_congregation_expense?: boolean
          id?: string
          is_default?: boolean
          is_required?: boolean
          metadata?: Json
          name: string
          percentage_value?: number | null
          rule_nature?: string
          rule_set_id?: string | null
          rule_type?: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Update: {
          affects_pastoral_prebend?: boolean
          applies_to_central_church?: boolean
          applies_to_congregation?: boolean
          calculation_base?: string
          category_id?: string | null
          church_id?: string
          code?: string | null
          congregation_id?: string | null
          created_at?: string
          created_by?: string | null
          deducts_from_pastoral_prebend?: boolean
          deleted_at?: string | null
          description?: string | null
          effective_from?: string
          effective_until?: string | null
          fixed_amount?: number | null
          generate_central_income?: boolean
          generate_congregation_expense?: boolean
          id?: string
          is_default?: boolean
          is_required?: boolean
          metadata?: Json
          name?: string
          percentage_value?: number | null
          rule_nature?: string
          rule_set_id?: string | null
          rule_type?: string
          sort_order?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_rule_set"
            columns: ["church_id", "rule_set_id"]
            isOneToOne: false
            referencedRelation: "report_delivery_rule_sets"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_rules_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_rules_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_rules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_delivery_versions: {
        Row: {
          church_id: string
          configuration_hash: string
          congregation_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          month: string
          report_delivery_id: string
          revision: number
          rule_set_id: string
          snapshot: Json
          source_revision: number
          updated_at: string
        }
        Insert: {
          church_id: string
          configuration_hash: string
          congregation_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          month: string
          report_delivery_id: string
          revision: number
          rule_set_id: string
          snapshot: Json
          source_revision: number
          updated_at?: string
        }
        Update: {
          church_id?: string
          configuration_hash?: string
          congregation_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          month?: string
          report_delivery_id?: string
          revision?: number
          rule_set_id?: string
          snapshot?: Json
          source_revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_delivery_versions_church_id_congregation_id_fkey"
            columns: ["church_id", "congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_versions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_delivery_versions_church_id_report_delivery_id_fkey"
            columns: ["church_id", "report_delivery_id"]
            isOneToOne: false
            referencedRelation: "report_deliveries"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_versions_church_id_rule_set_id_fkey"
            columns: ["church_id", "rule_set_id"]
            isOneToOne: false
            referencedRelation: "report_delivery_rule_sets"
            referencedColumns: ["church_id", "id"]
          },
          {
            foreignKeyName: "report_delivery_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          permission_id: string
          role: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          permission_id: string
          role: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          permission_id?: string
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          abbreviation: string | null
          category: string
          church_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          display_order: number
          female_abbreviation: string | null
          female_name: string | null
          id: string
          is_leadership: boolean
          is_ministerial: boolean
          level: number
          name: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          abbreviation?: string | null
          category?: string
          church_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          female_abbreviation?: string | null
          female_name?: string | null
          id?: string
          is_leadership?: boolean
          is_ministerial?: boolean
          level?: number
          name: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abbreviation?: string | null
          category?: string
          church_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          female_abbreviation?: string | null
          female_name?: string | null
          id?: string
          is_leadership?: boolean
          is_ministerial?: boolean
          level?: number
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roles_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_church_access: {
        Row: {
          accepted_at: string | null
          access_scope: string
          church_id: string
          congregation_id: string | null
          created_at: string
          deleted_at: string | null
          id: string
          invited_at: string | null
          invited_by: string | null
          last_access_at: string | null
          ministry_id: string | null
          notes: string | null
          profile_id: string
          region_id: string | null
          role: string
          status: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          access_scope?: string
          church_id: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          last_access_at?: string | null
          ministry_id?: string | null
          notes?: string | null
          profile_id: string
          region_id?: string | null
          role: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          access_scope?: string
          church_id?: string
          congregation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          last_access_at?: string | null
          ministry_id?: string | null
          notes?: string | null
          profile_id?: string
          region_id?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_church_access_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_church_access_congregation_id_fkey"
            columns: ["congregation_id"]
            isOneToOne: false
            referencedRelation: "congregations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_church_access_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_church_access_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_church_access_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_church_access_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permission_overrides: {
        Row: {
          access_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          effect: string
          id: string
          permission_id: string
          updated_at: string
        }
        Insert: {
          access_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effect: string
          id?: string
          permission_id: string
          updated_at?: string
        }
        Update: {
          access_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effect?: string
          id?: string
          permission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permission_overrides_access_id_fkey"
            columns: ["access_id"]
            isOneToOne: false
            referencedRelation: "user_church_access"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permission_overrides_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permission_overrides_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_church_invitation: { Args: { p_token: string }; Returns: string }
      activate_member_credential_token: {
        Args: {
          p_actor_id: string
          p_church_id: string
          p_issued_at: string
          p_member_id: string
          p_token_hash: string
        }
        Returns: boolean
      }
      apply_event_provider_payment: {
        Args: {
          p_metadata?: Json
          p_normalized_status: string
          p_paid_at?: string
          p_provider_payment_id: string
          p_provider_status: string
        }
        Returns: Json
      }
      apply_finance_accounting_plan: {
        Args: {
          p_accounts: Json
          p_church: string
          p_links: Json
          p_revision: string
        }
        Returns: Json
      }
      assign_finance_operator: {
        Args: {
          p_access_id: string
          p_church_id: string
          p_operating_unit: string
          p_unit: string
        }
        Returns: undefined
      }
      attach_event_pix_payment: {
        Args: {
          p_amount: number
          p_checkout_id: string
          p_expires_at: string
          p_external_reference: string
          p_idempotency_key: string
          p_provider_payment_id: string
          p_provider_status: string
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      can_access_church: { Args: { p_church_id: string }; Returns: boolean }
      can_access_congregation: {
        Args: { p_church_id: string; p_congregation_id: string }
        Returns: boolean
      }
      can_access_member: {
        Args: {
          p_church_id: string
          p_congregation_id: string
          p_member_id: string
        }
        Returns: boolean
      }
      can_access_region: {
        Args: { p_church_id: string; p_region_id: string }
        Returns: boolean
      }
      cancel_church_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      cancel_event_caravan: {
        Args: { p_event_id: string; p_group_id: string; p_reason: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          female_count: number
          group_number: string | null
          id: string
          idempotency_key: string | null
          male_count: number
          metadata: Json
          notes: string | null
          origin_church_name: string | null
          origin_city: string
          origin_field_name: string | null
          origin_state: string
          paid_amount: number
          pastor_name: string | null
          pastor_phone: string | null
          payment_status: string
          responsible_email: string | null
          responsible_name: string
          responsible_phone: string | null
          source: string
          status: string
          total_amount: number
          total_registrations: number
          unspecified_count: number
          updated_at: string
          updated_by: string | null
          verification_token_hash: string | null
          verification_token_last4: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_event_group: {
        Args: { p_group_id: string; p_reason: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          event_id: string
          female_count: number
          group_number: string | null
          id: string
          idempotency_key: string | null
          male_count: number
          metadata: Json
          notes: string | null
          origin_church_name: string | null
          origin_city: string
          origin_field_name: string | null
          origin_state: string
          paid_amount: number
          pastor_name: string | null
          pastor_phone: string | null
          payment_status: string
          responsible_email: string | null
          responsible_name: string
          responsible_phone: string | null
          source: string
          status: string
          total_amount: number
          total_registrations: number
          unspecified_count: number
          updated_at: string
          updated_by: string | null
          verification_token_hash: string | null
          verification_token_last4: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_event_registration: {
        Args: { p_reason: string; p_registration_id: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          congregation_id: string | null
          consent_at: string | null
          consent_version: string | null
          created_at: string
          created_by: string | null
          credential_version: number
          deleted_at: string | null
          deleted_by: string | null
          event_group_id: string | null
          event_id: string
          event_registration_batch_id: string | null
          id: string
          idempotency_key: string | null
          member_id: string | null
          metadata: Json
          notes: string | null
          paid_amount: number
          participant_birth_date: string | null
          participant_city: string | null
          participant_document: string | null
          participant_document_normalized: string | null
          participant_email: string | null
          participant_gender: string | null
          participant_name: string
          participant_phone: string | null
          participant_state: string | null
          participant_type: string
          payment_status: string
          preferred_payment_method: string | null
          qr_code_value: string | null
          qr_token_hash: string | null
          qr_token_last4: string | null
          registered_at: string
          registration_number: string | null
          registration_source: string
          remaining_amount: number | null
          reservation_expires_at: string | null
          responsible_name: string | null
          responsible_phone: string | null
          responsible_registration_id: string | null
          status: string
          total_amount: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_registrations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_member_import: { Args: { p_batch_id: string }; Returns: Json }
      change_event_deletion_state: {
        Args: { p_action: string; p_event_id: string }
        Returns: {
          address: string | null
          allow_installments: boolean
          allow_waitlist: boolean
          banner_storage_bucket: string | null
          banner_storage_path: string | null
          banner_url: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          capacity: number | null
          caravan_sequence: number
          church_id: string
          city: string | null
          complement: string | null
          congregation_id: string | null
          country: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          district: string | null
          ends_at: string | null
          event_scope: string
          event_type: string
          finished_at: string | null
          finished_by: string | null
          host_city: string | null
          host_state: string | null
          id: string
          location_name: string | null
          max_installments: number
          ministry_id: string | null
          name: string
          notes: string | null
          number: string | null
          public_code: string
          published_at: string | null
          published_by: string | null
          quota_mode: string
          region_id: string | null
          registration_ends_at: string | null
          registration_mode: string
          registration_sequence: number
          registration_starts_at: string | null
          registration_status: string
          registrations_closed_at: string | null
          registrations_closed_by: string | null
          registrations_opened_at: string | null
          registrations_opened_by: string | null
          requires_gender_totals: boolean
          requires_group_responsible: boolean
          requires_pastor_info: boolean
          requires_payment: boolean
          settings: Json
          slug: string | null
          starts_at: string
          state: string | null
          status: string
          timezone: string
          updated_at: string
          updated_by: string | null
          uses_registration_batches: boolean
          visibility: string
          zip_code: string | null
        }
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_event_lifecycle: {
        Args: { p_action: string; p_event_id: string; p_reason?: string }
        Returns: {
          address: string | null
          allow_installments: boolean
          allow_waitlist: boolean
          banner_storage_bucket: string | null
          banner_storage_path: string | null
          banner_url: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          capacity: number | null
          caravan_sequence: number
          church_id: string
          city: string | null
          complement: string | null
          congregation_id: string | null
          country: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          district: string | null
          ends_at: string | null
          event_scope: string
          event_type: string
          finished_at: string | null
          finished_by: string | null
          host_city: string | null
          host_state: string | null
          id: string
          location_name: string | null
          max_installments: number
          ministry_id: string | null
          name: string
          notes: string | null
          number: string | null
          public_code: string
          published_at: string | null
          published_by: string | null
          quota_mode: string
          region_id: string | null
          registration_ends_at: string | null
          registration_mode: string
          registration_sequence: number
          registration_starts_at: string | null
          registration_status: string
          registrations_closed_at: string | null
          registrations_closed_by: string | null
          registrations_opened_at: string | null
          registrations_opened_by: string | null
          requires_gender_totals: boolean
          requires_group_responsible: boolean
          requires_pastor_info: boolean
          requires_payment: boolean
          settings: Json
          slug: string | null
          starts_at: string
          state: string | null
          status: string
          timezone: string
          updated_at: string
          updated_by: string | null
          uses_registration_batches: boolean
          visibility: string
          zip_code: string | null
        }
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_event_payment_status: {
        Args: { p_payment_id: string; p_reason?: string; p_status: string }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      change_member_lifecycle: {
        Args: {
          p_action: string
          p_destination_church?: string
          p_end_roles?: boolean
          p_event_date?: string
          p_member_id: string
          p_reason?: string
          p_sensitive?: boolean
          p_target_congregation_id?: string
        }
        Returns: Json
      }
      change_member_lifecycle_v2: {
        Args: {
          p_action: string
          p_destination_church?: string
          p_end_roles?: boolean
          p_event_date?: string
          p_expected_end_date?: string
          p_member_id: string
          p_reactivate_role?: boolean
          p_reason?: string
          p_sensitive?: boolean
          p_target_congregation_id?: string
        }
        Returns: Json
      }
      claim_stale_administrative_document_cleanups: {
        Args: { p_cutoff: string; p_limit?: number }
        Returns: {
          queue_id: string
          storage_bucket: string
          storage_path: string
        }[]
      }
      complete_church_onboarding: { Args: { p_payload: Json }; Returns: string }
      complete_event_public_caravan: {
        Args: {
          p_event_id: string
          p_idempotency_key: string
          p_items: Json
          p_payload: Json
          p_session_token_hash: string
        }
        Returns: Json
      }
      confirm_finance_accounting_import: {
        Args: { p_batch: string; p_church: string }
        Returns: undefined
      }
      consume_event_public_limit: {
        Args: {
          p_event_id: string
          p_key_hash: string
          p_limit?: number
          p_window_seconds?: number
        }
        Returns: boolean
      }
      consume_finance_receipt_link: {
        Args: { p_token_hash: string }
        Returns: {
          church_id: string
          congregation_id: string
          receipt_id: string
        }[]
      }
      copy_finance_statement_rules: {
        Args: {
          p_church_id: string
          p_from: string
          p_month: string
          p_reason?: string
          p_to: string
        }
        Returns: Json
      }
      create_church_invitation: {
        Args: {
          p_church_id: string
          p_congregation_id?: string
          p_email: string
          p_ministry_id?: string
          p_name: string
          p_notes?: string
          p_permission_overrides?: Json
          p_region_id?: string
          p_role: string
          p_scope: string
        }
        Returns: string
      }
      create_event_caravan: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_items: Json
          p_payload: Json
        }
        Returns: Json
      }
      create_event_group: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_participants: Json
          p_payload: Json
        }
        Returns: Json
      }
      create_event_registration: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_payload: Json
        }
        Returns: Json
      }
      create_event_registration_v3: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_payload: Json
        }
        Returns: Json
      }
      create_event_registration_v3_unvalidated: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_payload: Json
        }
        Returns: Json
      }
      create_member_atomic: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: {
          member_code: string
          member_id: string
        }[]
      }
      delete_event_payment: {
        Args: { p_event_id: string; p_payment_id: string }
        Returns: string
      }
      discard_finance_upload: {
        Args: { p_church_id: string; p_unit: string; p_upload_id: string }
        Returns: Json
      }
      execute_finance_command: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: Json
      }
      execute_finance_payable: {
        Args: { p_church_id: string; p_command: Json }
        Returns: Json
      }
      execute_member_import: { Args: { p_batch_id: string }; Returns: Json }
      expire_event_reservations: {
        Args: { p_event_id: string }
        Returns: number
      }
      expire_unpaid_event_checkout: {
        Args: { p_checkout_id: string; p_church_id: string; p_event_id: string }
        Returns: boolean
      }
      finance_accounting_batch_page: {
        Args: {
          p_after?: Json
          p_box: string
          p_church: string
          p_unit: string
        }
        Returns: Json
      }
      finance_accounting_catalog: { Args: { p_church: string }; Returns: Json }
      finance_accounting_history: {
        Args: {
          p_box: string
          p_church: string
          p_page: number
          p_unit: string
        }
        Returns: Json
      }
      finance_accounting_page: {
        Args: {
          p_after?: Json
          p_church: string
          p_filters: Json
          p_summary: boolean
        }
        Returns: Json
      }
      finance_accounting_plan: { Args: { p_church: string }; Returns: Json }
      finance_bank_import_candidates: {
        Args: {
          p_church_id: string
          p_item: string
          p_query?: string
          p_unit: string
        }
        Returns: Json
      }
      finance_bank_import_item: {
        Args: {
          p_action: string
          p_church_id: string
          p_item: string
          p_operation_key: string
          p_payload: Json
          p_revision: number
          p_unit: string
        }
        Returns: Json
      }
      generate_finance_accounting: {
        Args: {
          p_church: string
          p_filters: Json
          p_fingerprint: string
          p_repeat: boolean
        }
        Returns: Json
      }
      generate_finance_statement: {
        Args: {
          p_church_id: string
          p_month: string
          p_operation_key: string
          p_unit: string
        }
        Returns: Json
      }
      get_administrative_document_references: {
        Args: { p_church_id: string }
        Returns: Json
      }
      get_administrative_document_workspace_stats: {
        Args: { p_church_id: string }
        Returns: {
          active_category_count: number
          active_count: number
          active_folder_count: number
          archived_count: number
          deleted_count: number
        }[]
      }
      get_church_asset_category_report: {
        Args: {
          p_category: string
          p_church_id: string
          p_headquarters_id: string
        }
        Returns: Json
      }
      get_church_asset_page: {
        Args: {
          p_category?: string
          p_church_id: string
          p_page?: number
          p_search?: string
        }
        Returns: Json
      }
      get_dashboard_birthday_page: {
        Args: {
          p_access_id: string
          p_church_id: string
          p_days: number[]
          p_page: number
        }
        Returns: Json
      }
      get_dashboard_member_scope: {
        Args: { p_access_id: string }
        Returns: {
          church_id: string
          congregation_id: string
          congregation_name: string
          is_field: boolean
          view_contact: boolean
          view_organization: boolean
        }[]
      }
      get_dashboard_member_summary: {
        Args: { p_access_id: string }
        Returns: Json
      }
      get_event_occupancy: {
        Args: { p_church_id: string; p_event_ids: string[] }
        Returns: {
          event_id: string
          occupied: number
        }[]
      }
      get_event_stats: { Args: { p_church_id: string }; Returns: Json }
      get_finance_bank_import: {
        Args: {
          p_batch: string
          p_church_id: string
          p_filters?: Json
          p_unit: string
        }
        Returns: Json
      }
      get_finance_category_report: {
        Args: { p_church_id: string; p_options: Json; p_unit: string }
        Returns: Json
      }
      get_finance_daily_cash_flow: {
        Args: { p_church_id: string; p_filters: Json }
        Returns: Json
      }
      get_finance_daily_cash_flow_report: {
        Args: {
          p_box?: string
          p_church_id: string
          p_day: string
          p_detail?: boolean
          p_payments?: boolean
        }
        Returns: Json
      }
      get_finance_daily_report_for_boxes: {
        Args: {
          p_boxes?: string[]
          p_church_id: string
          p_day: string
          p_detail?: boolean
          p_payments?: boolean
        }
        Returns: Json
      }
      get_finance_entry_catalogs: {
        Args: { p_church_id: string; p_unit: string }
        Returns: Json
      }
      get_finance_informative_report: {
        Args: { p_church_id: string; p_options: Json; p_unit: string }
        Returns: Json
      }
      get_finance_overview: {
        Args: { p_church_id: string; p_month: string; p_unit: string }
        Returns: Json
      }
      get_finance_payable: {
        Args: { p_church_id: string; p_id: string }
        Returns: Json
      }
      get_finance_ranking_report: {
        Args: { p_church_id: string; p_options: Json }
        Returns: Json
      }
      get_finance_report: {
        Args: { p_church_id: string; p_options: Json; p_unit: string }
        Returns: Json
      }
      get_finance_statement: {
        Args: { p_church_id: string; p_version_id: string }
        Returns: Json
      }
      get_member_details_with_access_context: {
        Args: { p_member_id: string; p_preferred_church_id: string }
        Returns: Json
      }
      get_member_finance_export: {
        Args: {
          p_church_id: string
          p_confirmed_only: boolean
          p_filters: Json
          p_income_only: boolean
          p_member_id: string
        }
        Returns: Json
      }
      get_member_finance_page: {
        Args: {
          p_church_id: string
          p_filters: Json
          p_income_only: boolean
          p_member_id: string
          p_page: number
        }
        Returns: Json
      }
      get_member_import_cpf_matches: {
        Args: { p_church_id: string; p_cpfs: string[] }
        Returns: {
          cpf: string
          full_name: string
          member_id: string
        }[]
      }
      get_member_import_duplicate_candidates: {
        Args: { p_candidates: Json; p_church_id: string }
        Returns: {
          archived: boolean
          birth_date: string
          candidate_key: string
          congregation_id: string
          full_name: string
          member_id: string
        }[]
      }
      get_member_import_history_stats: {
        Args: { p_church_id: string }
        Returns: Json
      }
      get_member_import_mapping_summary: {
        Args: { p_batch_id: string; p_church_id: string }
        Returns: {
          kind: string
          mapped_value: string
          raw_value: string
          role_name: string
          row_count: number
        }[]
      }
      get_member_list_with_access_context: {
        Args: {
          p_count_only: boolean
          p_expected_access_id: string
          p_params: Json
          p_preferred_church_id: string
        }
        Returns: Json
      }
      get_member_stats: { Args: { p_church_id: string }; Returns: Json }
      get_my_access_context: {
        Args: { p_preferred_church_id?: string }
        Returns: Json
      }
      get_my_permissions: {
        Args: { p_church_id: string }
        Returns: {
          permission_key: string
        }[]
      }
      get_organization_position_page: {
        Args: {
          p_church_id: string
          p_page: number
          p_search: string
          p_sort: string
          p_status: string
        }
        Returns: Json
      }
      get_user_access_totals: {
        Args: { p_church_id: string }
        Returns: {
          active: number
          total: number
        }[]
      }
      has_permission: {
        Args: { p_church_id: string; p_permission_key: string }
        Returns: boolean
      }
      invite_finance_accountant: {
        Args: {
          p_church: string
          p_email: string
          p_name: string
          p_notes: string
          p_units: string[]
        }
        Returns: string
      }
      is_valid_cpf: { Args: { p_value: string }; Returns: boolean }
      issue_finance_receipt_link: {
        Args: {
          p_church_id: string
          p_receipt_id: string
          p_token_hash: string
        }
        Returns: string
      }
      list_finance_bank_imports: {
        Args: {
          p_cashbox?: string
          p_church_id: string
          p_page?: number
          p_unit: string
        }
        Returns: Json
      }
      list_finance_deliveries: {
        Args: {
          p_church_id: string
          p_include_inactive: boolean
          p_month: string
        }
        Returns: Json
      }
      list_finance_deliveries_with_transfers: {
        Args: {
          p_church_id: string
          p_include_inactive: boolean
          p_month: string
        }
        Returns: Json
      }
      list_finance_operators: {
        Args: { p_church_id: string; p_unit: string }
        Returns: Json
      }
      list_finance_statements: {
        Args: { p_church_id: string; p_month: string; p_unit: string }
        Returns: Json
      }
      list_finance_transactions: {
        Args: { p_church_id: string; p_filters: Json; p_unit: string }
        Returns: Json
      }
      list_finance_units: { Args: { p_church_id: string }; Returns: Json }
      log_audit: {
        Args: {
          p_action: string
          p_church_id: string
          p_description?: string
          p_entity_id?: string
          p_entity_label?: string
          p_entity_type?: string
          p_metadata?: Json
          p_module: string
          p_new_values?: Json
          p_old_values?: Json
          p_severity?: string
        }
        Returns: undefined
      }
      lookup_finance_congregations: {
        Args: { p_church_id: string; p_query: string; p_unit: string }
        Returns: Json
      }
      lookup_finance_contributor_page: {
        Args: {
          p_church_id: string
          p_kind: string
          p_member_unit?: string
          p_page?: number
          p_unit: string
          p_value: string
        }
        Returns: Json
      }
      lookup_finance_contributors: {
        Args: {
          p_church_id: string
          p_kind: string
          p_unit: string
          p_value: string
        }
        Returns: Json
      }
      manage_finance_bank_import: {
        Args: {
          p_action: string
          p_batch: string
          p_church_id: string
          p_item: string
          p_operation_key: string
          p_revision: number
          p_unit: string
        }
        Returns: Json
      }
      manage_member_role: {
        Args: {
          p_end_date?: string
          p_is_primary?: boolean
          p_link_id?: string
          p_member_id: string
          p_notes?: string
          p_operation: string
          p_role_id?: string
          p_start_date?: string
        }
        Returns: string
      }
      normalize_member_import_name: {
        Args: { p_value: string }
        Returns: string
      }
      prepare_finance_bank_import: {
        Args: {
          p_cashbox: string
          p_church_id: string
          p_data: Json
          p_file_hash: string
          p_file_name: string
          p_unit: string
        }
        Returns: Json
      }
      prepare_finance_upload: {
        Args: {
          p_church_id: string
          p_name: string
          p_size: number
          p_type: string
          p_unit: string
        }
        Returns: Json
      }
      prepare_member_import: {
        Args: { p_items: Json; p_payload: Json }
        Returns: string
      }
      prepare_member_import_official: {
        Args: { p_items: Json; p_payload: Json }
        Returns: string
      }
      preview_finance_accounting: {
        Args: { p_church: string; p_filters: Json; p_page: number }
        Returns: Json
      }
      promote_event_waitlist: {
        Args: { p_registration_id: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_at: string | null
          congregation_id: string | null
          consent_at: string | null
          consent_version: string | null
          created_at: string
          created_by: string | null
          credential_version: number
          deleted_at: string | null
          deleted_by: string | null
          event_group_id: string | null
          event_id: string
          event_registration_batch_id: string | null
          id: string
          idempotency_key: string | null
          member_id: string | null
          metadata: Json
          notes: string | null
          paid_amount: number
          participant_birth_date: string | null
          participant_city: string | null
          participant_document: string | null
          participant_document_normalized: string | null
          participant_email: string | null
          participant_gender: string | null
          participant_name: string
          participant_phone: string | null
          participant_state: string | null
          participant_type: string
          payment_status: string
          preferred_payment_method: string | null
          qr_code_value: string | null
          qr_token_hash: string | null
          qr_token_last4: string | null
          registered_at: string
          registration_number: string | null
          registration_source: string
          remaining_amount: number | null
          reservation_expires_at: string | null
          responsible_name: string | null
          responsible_phone: string | null
          responsible_registration_id: string | null
          status: string
          total_amount: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_registrations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      query_finance_payables: {
        Args: { p_church_id: string; p_options: Json }
        Returns: Json
      }
      reconcile_event_aggregates: {
        Args: { p_event_id: string }
        Returns: Json
      }
      record_administrative_document_cleanup_attempt: {
        Args: {
          p_error_code?: string
          p_queue_id: string
          p_succeeded: boolean
        }
        Returns: undefined
      }
      record_church_asset_category_export: {
        Args: {
          p_category: string
          p_church_id: string
          p_format: string
          p_headquarters_id: string
          p_version: string
        }
        Returns: boolean
      }
      record_church_asset_export: {
        Args: { p_church_id: string; p_id: string; p_revision: number }
        Returns: boolean
      }
      record_event_caravan_payment: {
        Args: {
          p_event_id: string
          p_group_id: string
          p_idempotency_key?: string
          p_payload: Json
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_event_payment: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_owner_id: string
          p_owner_type: string
          p_payload: Json
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_event_registration_payment: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_payload: Json
          p_registration_id: string
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_finance_delivery: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: Json
      }
      record_finance_print_request: {
        Args: { p_church_id: string; p_receipt_id: string }
        Returns: undefined
      }
      register_event_checkin: {
        Args: {
          p_event_id: string
          p_idempotency_key?: string
          p_method?: string
          p_notes?: string
          p_qr_token?: string
          p_registration_id?: string
        }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          checkin_code: string | null
          checkin_method: string
          church_id: string
          created_at: string
          deleted_at: string | null
          device_info: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string
          id: string
          idempotency_key: string | null
          metadata: Json
          notes: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "event_checkins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reissue_event_caravan_verification: {
        Args: { p_event_id: string; p_group_id: string }
        Returns: string
      }
      reissue_event_registration_qr: {
        Args: { p_registration_id: string }
        Returns: Json
      }
      renew_church_invitation: {
        Args: { p_invitation_id: string }
        Returns: string
      }
      resolve_member_import_invalid_cpfs: {
        Args: { p_batch_id: string; p_item_ids: string[] }
        Returns: number
      }
      resolve_member_import_item: {
        Args: { p_batch_id: string; p_item_id: string; p_resolution: string }
        Returns: Json
      }
      resolve_member_import_mapping: {
        Args: {
          p_batch_id: string
          p_kind: string
          p_raw_value: string
          p_value: string
        }
        Returns: Json
      }
      resolve_member_import_official_item: {
        Args: { p_batch_id: string; p_item_id: string; p_resolution: string }
        Returns: Json
      }
      reverse_event_checkin: {
        Args: { p_checkin_id: string; p_reason: string }
        Returns: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          checkin_code: string | null
          checkin_method: string
          church_id: string
          created_at: string
          deleted_at: string | null
          device_info: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string
          id: string
          idempotency_key: string | null
          metadata: Json
          notes: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "event_checkins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_event_caravan_payment: {
        Args: {
          p_amount: number
          p_payment_id: string
          p_reason?: string
          p_status: string
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_member_credential_token: {
        Args: {
          p_actor_id: string
          p_church_id: string
          p_member_id: string
          p_revoked_at: string
        }
        Returns: boolean
      }
      rollback_member_import: { Args: { p_batch_id: string }; Returns: Json }
      safe_uuid: { Args: { p_value: string }; Returns: string }
      save_congregation_registration: {
        Args: {
          p_church_id: string
          p_details: Json
          p_energy: string
          p_id?: string
          p_water: string
        }
        Returns: string
      }
      save_finance_catalog: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: Json
      }
      save_finance_delivery_deadline: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: Json
      }
      save_finance_statement_rules: {
        Args: { p_church_id: string; p_payload: Json }
        Returns: Json
      }
      save_member_creation: {
        Args: {
          p_access_id: string
          p_church_id: string
          p_payload?: Json
          p_request_id: string
        }
        Returns: {
          member_code: string
          member_id: string
        }[]
      }
      search_administrative_documents: {
        Args: {
          p_category_id?: string
          p_church_id: string
          p_date_from?: string
          p_date_to?: string
          p_folder_id?: string
          p_format?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_state?: string
          p_tag_id?: string
          p_uploaded_by?: string
        }
        Returns: {
          category_id: string
          category_name: string
          description: string
          document_date: string
          effective_status: string
          file_extension: string
          file_size: number
          folder_id: string
          folder_name: string
          id: string
          mime_type: string
          notes: string
          original_file_name: string
          physical_location: string
          reference_number: string
          status: string
          tags: Json
          title: string
          total_count: number
          updated_at: string
          uploaded_at: string
          uploaded_by: string
          uploaded_by_name: string
        }[]
      }
      select_my_church_access: {
        Args: { p_access_id: string }
        Returns: string
      }
      set_access_permission_override: {
        Args: {
          p_access_id: string
          p_effect: string
          p_permission_key: string
        }
        Returns: undefined
      }
      set_finance_accounting_code: {
        Args: {
          p_church: string
          p_code: string
          p_id: string
          p_kind: string
          p_previous: string
        }
        Returns: undefined
      }
      start_event_public_checkout: {
        Args: {
          p_access_token_hash: string
          p_event_id: string
          p_idempotency_key: string
          p_payload: Json
        }
        Returns: Json
      }
      submit_event_public_static_pix_receipt: {
        Args: {
          p_checkout_id: string
          p_event_id: string
          p_idempotency_key: string
          p_payload: Json
        }
        Returns: {
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          church_id: string
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          due_date: string | null
          event_group_id: string | null
          event_id: string
          event_registration_id: string | null
          expires_at: string | null
          external_reference: string | null
          failed_at: string | null
          failed_by: string | null
          failure_reason: string | null
          financial_transaction_id: string | null
          id: string
          idempotency_key: string | null
          installment_number: number
          installments_total: number
          metadata: Json
          notes: string | null
          paid_at: string | null
          payer_document: string | null
          payer_name: string | null
          payment_channel: string
          payment_method: string
          payment_number: string | null
          payment_status: string
          provider: string
          provider_payment_id: string | null
          provider_status: string | null
          provider_status_updated_at: string | null
          receipt_file_name: string | null
          receipt_file_size: number | null
          receipt_file_url: string | null
          receipt_mime_type: string | null
          receipt_storage_path: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
          transaction_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "event_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_accountant_scope: {
        Args: {
          p_access: string
          p_church: string
          p_expected: string[]
          p_notes: string
          p_role: string
          p_scope: string
          p_status: string
          p_target: string
          p_units: string[]
        }
        Returns: undefined
      }
      update_administrative_document_metadata: {
        Args: {
          p_description?: string
          p_document_date?: string
          p_document_id: string
          p_notes?: string
          p_physical_location?: string
          p_reference_number?: string
          p_tag_names?: string[]
          p_title: string
        }
        Returns: undefined
      }
      update_church_access: {
        Args: {
          p_access_id: string
          p_congregation_id?: string
          p_ministry_id?: string
          p_notes?: string
          p_region_id?: string
          p_role: string
          p_scope: string
          p_status: string
        }
        Returns: undefined
      }
      update_church_settings: {
        Args: { p_access_id: string; p_changes: Json; p_church_id: string }
        Returns: boolean
      }
      update_event_caravan: {
        Args: {
          p_event_id: string
          p_expected_updated_at: string
          p_group_id: string
          p_items: Json
          p_payload: Json
        }
        Returns: Json
      }
      update_event_registration: {
        Args: {
          p_event_id: string
          p_expected_updated_at: string
          p_payload: Json
          p_registration_id: string
        }
        Returns: Json
      }
      update_event_registration_unvalidated: {
        Args: {
          p_event_id: string
          p_expected_updated_at: string
          p_payload: Json
          p_registration_id: string
        }
        Returns: Json
      }
      update_member_atomic: {
        Args: {
          p_expected_updated_at: string
          p_member_id: string
          p_payload: Json
        }
        Returns: string
      }
      update_member_form: {
        Args: {
          p_church_id: string
          p_expected_updated_at: string
          p_member_id: string
          p_payload: Json
        }
        Returns: string
      }
      validate_event_caravan_draft: {
        Args: { p_event_id: string; p_items: Json; p_payload: Json }
        Returns: Json
      }
      verify_event_caravan: { Args: { p_token: string }; Returns: Json }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
