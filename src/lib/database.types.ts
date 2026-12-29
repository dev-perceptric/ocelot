
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "agencies": {
                  Row: {
                    "about": string | null,"business_verified_at": string | null,"business_verified_note": string | null,"created_at": string,"created_by": string | null,"id": string,"logo_url": string | null,"name": string,"slug": string,"suspended_at": string | null,"suspended_reason": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"business_verified_at"?: string | null,"business_verified_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"logo_url"?: string | null,"name": string,"slug": string,"suspended_at"?: string | null,"suspended_reason"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"business_verified_at"?: string | null,"business_verified_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"logo_url"?: string | null,"name"?: string,"slug"?: string,"suspended_at"?: string | null,"suspended_reason"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"agency_client_requests": {
                  Row: {
                    "accepted": boolean | null,"agency_id": string,"agency_name": string,"answered_at": string | null,"answered_by": string | null,"created_at": string,"id": string,"org_id": string,"org_name": string,"requested_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted"?: boolean | null,"agency_id": string,"agency_name": string,"answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"id"?: string,"org_id": string,"org_name": string,"requested_by"?: string | null
                  }
                  Update: {
                    "accepted"?: boolean | null,"agency_id"?: string,"agency_name"?: string,"answered_at"?: string | null,"answered_by"?: string | null,"created_at"?: string,"id"?: string,"org_id"?: string,"org_name"?: string,"requested_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_client_requests_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agency_client_requests_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"agency_invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"agency_id": string,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"revoked_at": string | null,"role": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"agency_id": string,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"agency_id"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_invites_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    }
                  ]
                },"agency_members": {
                  Row: {
                    "agency_id": string,"created_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id": string,"created_at"?: string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "agency_id"?: string,"created_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agency_members_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agency_members_profile_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "data_open": boolean,"data_sales": boolean,"data_texts": boolean,"id": boolean,"last_cron_at": string | null,"last_cron_result": string | null,"max_imported_jobs": number,"payments_on": boolean,"resume_check_daily_limit": number,"resume_check_monthly_usd": number,"shown_checked_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "data_open"?: boolean,"data_sales"?: boolean,"data_texts"?: boolean,"id"?: boolean,"last_cron_at"?: string | null,"last_cron_result"?: string | null,"max_imported_jobs"?: number,"payments_on"?: boolean,"resume_check_daily_limit"?: number,"resume_check_monthly_usd"?: number,"shown_checked_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "data_open"?: boolean,"data_sales"?: boolean,"data_texts"?: boolean,"id"?: boolean,"last_cron_at"?: string | null,"last_cron_result"?: string | null,"max_imported_jobs"?: number,"payments_on"?: boolean,"resume_check_daily_limit"?: number,"resume_check_monthly_usd"?: number,"shown_checked_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"application_events": {
                  Row: {
                    "actor_id": string | null,"application_id": string,"created_at": string,"from_stage": string | null,"id": string,"kind": string,"message": string | null,"to_stage": string | null,"visible_to_candidate": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"application_id": string,"created_at"?: string,"from_stage"?: string | null,"id"?: string,"kind": string,"message"?: string | null,"to_stage"?: string | null,"visible_to_candidate"?: boolean
                  }
                  Update: {
                    "actor_id"?: string | null,"application_id"?: string,"created_at"?: string,"from_stage"?: string | null,"id"?: string,"kind"?: string,"message"?: string | null,"to_stage"?: string | null,"visible_to_candidate"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_events_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"application_notes": {
                  Row: {
                    "application_id": string,"author_id": string,"body": string,"created_at": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"author_id": string,"body": string,"created_at"?: string,"id"?: string
                  }
                  Update: {
                    "application_id"?: string,"author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_notes_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"application_ratings": {
                  Row: {
                    "application_id": string,"stars": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"stars": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "application_id"?: string,"stars"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_ratings_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "agency_id": string | null,"agency_name": string | null,"candidate_deleted_at": string | null,"candidate_id": string | null,"hiring_stage": string,"id": string,"job_id": string,"org_id": string,"resume_id": string | null,"snapshot": NonNullable<Json>,"snapshot_version": number,"submitted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id"?: string | null,"agency_name"?: string | null,"candidate_deleted_at"?: string | null,"candidate_id"?: string | null,"hiring_stage"?: string,"id"?: string,"job_id": string,"org_id": string,"resume_id"?: string | null,"snapshot"?: NonNullable<Json>,"snapshot_version"?: number,"submitted_at"?: string
                  }
                  Update: {
                    "agency_id"?: string | null,"agency_name"?: string | null,"candidate_deleted_at"?: string | null,"candidate_id"?: string | null,"hiring_stage"?: string,"id"?: string,"job_id"?: string,"org_id"?: string,"resume_id"?: string | null,"snapshot"?: NonNullable<Json>,"snapshot_version"?: number,"submitted_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_resume_id_fkey"
      columns: ["resume_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"detail": NonNullable<Json>,"id": number,"target_id": string | null,"target_table": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_table"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"blocked_lanes": {
                  Row: {
                    "blocked_at": string,"lane": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_at"?: string,"lane": string
                  }
                  Update: {
                    "blocked_at"?: string,"lane"?: string
                  }
                  Relationships: []
                },"board_candidates": {
                  Row: {
                    "board": string | null,"checked_at": string | null,"created_at": string,"delayed_at": string | null,"found_by": string,"name": string,"provider": string | null,"skip": boolean,"slug": string,"source_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "board"?: string | null,"checked_at"?: string | null,"created_at"?: string,"delayed_at"?: string | null,"found_by"?: string,"name": string,"provider"?: string | null,"skip"?: boolean,"slug": string,"source_id"?: string | null
                  }
                  Update: {
                    "board"?: string | null,"checked_at"?: string | null,"created_at"?: string,"delayed_at"?: string | null,"found_by"?: string,"name"?: string,"provider"?: string | null,"skip"?: boolean,"slug"?: string,"source_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "board_candidates_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "job_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"company_follows": {
                  Row: {
                    "created_at": string,"org_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_follows_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"cron_passes": {
                  Row: {
                    "created_at": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token": string
                  }
                  Update: {
                    "created_at"?: string,"token"?: string
                  }
                  Relationships: [
                    
                  ]
                },"data_accounts": {
                  Row: {
                    "created_at": string,"id": string,"low_mailed_at": string | null,"name": string,"owner_id": string,"suspended_at": string | null,"suspended_reason": string | null,"unlimited": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"low_mailed_at"?: string | null,"name": string,"owner_id": string,"suspended_at"?: string | null,"suspended_reason"?: string | null,"unlimited"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"low_mailed_at"?: string | null,"name"?: string,"owner_id"?: string,"suspended_at"?: string | null,"suspended_reason"?: string | null,"unlimited"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"data_agreements": {
                  Row: {
                    "account_id": string | null,"account_name": string,"agreed_at": string,"id": string,"order_id": string | null,"place": string,"user_id": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"account_name": string,"agreed_at"?: string,"id"?: string,"order_id"?: string | null,"place": string,"user_id"?: string | null,"version": string
                  }
                  Update: {
                    "account_id"?: string | null,"account_name"?: string,"agreed_at"?: string,"id"?: string,"order_id"?: string | null,"place"?: string,"user_id"?: string | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_agreements_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_agreements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "data_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"data_credits": {
                  Row: {
                    "account_id": string,"amount": number,"created_at": string,"expires_at": string,"granted_by": string | null,"id": string,"kind": string,"month": string | null,"order_id": string | null,"used": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount": number,"created_at"?: string,"expires_at": string,"granted_by"?: string | null,"id"?: string,"kind": string,"month"?: string | null,"order_id"?: string | null,"used"?: number
                  }
                  Update: {
                    "account_id"?: string,"amount"?: number,"created_at"?: string,"expires_at"?: string,"granted_by"?: string | null,"id"?: string,"kind"?: string,"month"?: string | null,"order_id"?: string | null,"used"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_credits_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_credits_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "data_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"data_hidden_orgs": {
                  Row: {
                    "created_at": string,"created_by": string | null,"note": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"note": string,"org_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"note"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_hidden_orgs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"data_invites": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"data_keys": {
                  Row: {
                    "account_id": string,"created_at": string,"hash": string,"hint": string,"id": string,"last_used_at": string | null,"name": string,"revoked_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"hash": string,"hint": string,"id"?: string,"last_used_at"?: string | null,"name": string,"revoked_at"?: string | null
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"hash"?: string,"hint"?: string,"id"?: string,"last_used_at"?: string | null,"name"?: string,"revoked_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_keys_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"data_orders": {
                  Row: {
                    "account_id": string | null,"account_name": string,"amount_cents": number,"created_at": string,"created_by": string | null,"credits": number,"currency": string,"id": string,"paid_at": string | null,"receipt_url": string | null,"refund_cents": number | null,"refund_credits": number | null,"refunded_at": string | null,"status": string,"stripe_payment_intent": string | null,"stripe_session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"account_name": string,"amount_cents": number,"created_at"?: string,"created_by"?: string | null,"credits": number,"currency"?: string,"id"?: string,"paid_at"?: string | null,"receipt_url"?: string | null,"refund_cents"?: number | null,"refund_credits"?: number | null,"refunded_at"?: string | null,"status"?: string,"stripe_payment_intent"?: string | null,"stripe_session_id"?: string | null
                  }
                  Update: {
                    "account_id"?: string | null,"account_name"?: string,"amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"credits"?: number,"currency"?: string,"id"?: string,"paid_at"?: string | null,"receipt_url"?: string | null,"refund_cents"?: number | null,"refund_credits"?: number | null,"refunded_at"?: string | null,"status"?: string,"stripe_payment_intent"?: string | null,"stripe_session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_orders_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"data_taken": {
                  Row: {
                    "account_id": string,"job_id": string,"taken_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"job_id": string,"taken_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"job_id"?: string,"taken_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_taken_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"data_taken_companies": {
                  Row: {
                    "account_id": string,"org_id": string,"taken_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"org_id": string,"taken_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"org_id"?: string,"taken_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_taken_companies_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"data_usage": {
                  Row: {
                    "account_id": string,"calls": number,"companies": number,"credits": number,"day": string,"jobs": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"calls"?: number,"companies"?: number,"credits"?: number,"day": string,"jobs"?: number
                  }
                  Update: {
                    "account_id"?: string,"calls"?: number,"companies"?: number,"credits"?: number,"day"?: string,"jobs"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_usage_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "data_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"mime_type": string,"name": string,"size_bytes": number,"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mime_type": string,"name": string,"size_bytes": number,"storage_path": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mime_type"?: string,"name"?: string,"size_bytes"?: number,"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"early_access": {
                  Row: {
                    "company": string | null,"created_at": string,"email": string,"id": string,"note": string | null,"updated_at": string,"uses": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "company"?: string | null,"created_at"?: string,"email": string,"id"?: string,"note"?: string | null,"updated_at"?: string,"uses"?: (string)[]
                  }
                  Update: {
                    "company"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"note"?: string | null,"updated_at"?: string,"uses"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"email_log": {
                  Row: {
                    "created_at": string,"error": string | null,"id": number,"kind": string,"resend_id": string | null,"status": string,"to_email": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"id"?: never,"kind": string,"resend_id"?: string | null,"status"?: string,"to_email": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"id"?: never,"kind"?: string,"resend_id"?: string | null,"status"?: string,"to_email"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"entitlements": {
                  Row: {
                    "agency_id": string | null,"created_at": string,"granted_by": string | null,"id": string,"job_id": string | null,"order_id": string | null,"org_id": string | null,"package": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id"?: string | null,"created_at"?: string,"granted_by"?: string | null,"id"?: string,"job_id"?: string | null,"order_id"?: string | null,"org_id"?: string | null,"package": string,"used_at"?: string | null
                  }
                  Update: {
                    "agency_id"?: string | null,"created_at"?: string,"granted_by"?: string | null,"id"?: string,"job_id"?: string | null,"order_id"?: string | null,"org_id"?: string | null,"package"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "entitlements_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entitlements_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entitlements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entitlements_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"hidden_companies": {
                  Row: {
                    "created_at": string,"org_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hidden_companies_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"hidden_jobs": {
                  Row: {
                    "created_at": string,"job_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"job_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"job_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hidden_jobs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"hidden_names": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string,"note": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"note": string,"org_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"note"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hidden_names_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"industries": {
                  Row: {
                    "name": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "name": string,"position": number,"slug": string
                  }
                  Update: {
                    "name"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"interview_invites": {
                  Row: {
                    "application_id": string,"chosen_slot": string | null,"created_at": string,"created_by": string | null,"id": string,"meeting_url": string | null,"message": string,"minutes": number,"org_id": string,"slots": (string)[],"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"chosen_slot"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"meeting_url"?: string | null,"message"?: string,"minutes"?: number,"org_id": string,"slots": (string)[],"status"?: string
                  }
                  Update: {
                    "application_id"?: string,"chosen_slot"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"meeting_url"?: string | null,"message"?: string,"minutes"?: number,"org_id"?: string,"slots"?: (string)[],"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interview_invites_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_invites_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"interviews": {
                  Row: {
                    "created_at": string,"id": string,"item_id": string,"meeting_url": string | null,"notes": string,"starts_at": string,"title": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"item_id": string,"meeting_url"?: string | null,"notes"?: string,"starts_at": string,"title"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"item_id"?: string,"meeting_url"?: string | null,"notes"?: string,"starts_at"?: string,"title"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interviews_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "tracker_items"
      referencedColumns: ["id"]
    }
                  ]
                },"job_daily_views": {
                  Row: {
                    "day": string,"job_id": string,"views": number
                  }
                  ComputedFields: never
                  Insert: {
                    "day"?: string,"job_id": string,"views"?: number
                  }
                  Update: {
                    "day"?: string,"job_id"?: string,"views"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_daily_views_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"job_questions": {
                  Row: {
                    "id": string,"job_id": string,"kind": string,"position": number,"prompt": string,"required": boolean,"wanted": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"job_id": string,"kind"?: string,"position"?: number,"prompt": string,"required"?: boolean,"wanted"?: string | null
                  }
                  Update: {
                    "id"?: string,"job_id"?: string,"kind"?: string,"position"?: number,"prompt"?: string,"required"?: boolean,"wanted"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_questions_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"job_sources": {
                  Row: {
                    "active": boolean,"board": string,"countries": (string)[],"created_at": string,"created_by": string | null,"delayed_at": string | null,"feed_hash": string | null,"id": string,"last_error": string | null,"last_imported": number | null,"last_seen": number | null,"last_synced_at": string | null,"niche_only": boolean,"org_id": string,"provider": string,"refused": (string)[],"sync_hours": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"board": string,"countries"?: (string)[],"created_at"?: string,"created_by"?: string | null,"delayed_at"?: string | null,"feed_hash"?: string | null,"id"?: string,"last_error"?: string | null,"last_imported"?: number | null,"last_seen"?: number | null,"last_synced_at"?: string | null,"niche_only"?: boolean,"org_id": string,"provider": string,"refused"?: (string)[],"sync_hours"?: number
                  }
                  Update: {
                    "active"?: boolean,"board"?: string,"countries"?: (string)[],"created_at"?: string,"created_by"?: string | null,"delayed_at"?: string | null,"feed_hash"?: string | null,"id"?: string,"last_error"?: string | null,"last_imported"?: number | null,"last_seen"?: number | null,"last_synced_at"?: string | null,"niche_only"?: boolean,"org_id"?: string,"provider"?: string,"refused"?: (string)[],"sync_hours"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_sources_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "apply_method": string,"apply_url": string | null,"category": string | null,"closed_at": string | null,"closed_by_company": boolean,"created_at": string,"created_by": string | null,"description": string,"dupe_key": string | null,"eligible_countries": (string)[],"employment_type": string | null,"expires_at": string | null,"external_id": string | null,"featured_until": string | null,"id": string,"office_places": (string)[],"office_regions": (string)[],"org_id": string,"posted_at": string | null,"published_at": string | null,"review_note": string | null,"role": string | null,"salary_currency": string | null,"salary_max": number | null,"salary_min": number | null,"salary_period": string | null,"seniority": string | null,"shown": boolean,"slug": string,"source": string,"source_hash": string | null,"source_id": string | null,"source_url": string | null,"status": string,"time_zones": (string)[],"title": string,"updated_at": string,"workplace": string | null,"job_missing": string | null
                  }
                  ComputedFields: "job_missing"
                  Insert: {
                    "apply_method"?: string,"apply_url"?: string | null,"category"?: string | null,"closed_at"?: string | null,"closed_by_company"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string,"dupe_key"?: string | null,"eligible_countries"?: (string)[],"employment_type"?: string | null,"expires_at"?: string | null,"external_id"?: string | null,"featured_until"?: string | null,"id"?: string,"office_places"?: (string)[],"office_regions"?: (string)[],"org_id": string,"posted_at"?: string | null,"published_at"?: string | null,"review_note"?: string | null,"role"?: string | null,"salary_currency"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"salary_period"?: string | null,"seniority"?: string | null,"shown"?: boolean,"slug": string,"source"?: string,"source_hash"?: string | null,"source_id"?: string | null,"source_url"?: string | null,"status"?: string,"time_zones"?: (string)[],"title": string,"updated_at"?: string,"workplace"?: string | null
                  }
                  Update: {
                    "apply_method"?: string,"apply_url"?: string | null,"category"?: string | null,"closed_at"?: string | null,"closed_by_company"?: boolean,"created_at"?: string,"created_by"?: string | null,"description"?: string,"dupe_key"?: string | null,"eligible_countries"?: (string)[],"employment_type"?: string | null,"expires_at"?: string | null,"external_id"?: string | null,"featured_until"?: string | null,"id"?: string,"office_places"?: (string)[],"office_regions"?: (string)[],"org_id"?: string,"posted_at"?: string | null,"published_at"?: string | null,"review_note"?: string | null,"role"?: string | null,"salary_currency"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"salary_period"?: string | null,"seniority"?: string | null,"shown"?: boolean,"slug"?: string,"source"?: string,"source_hash"?: string | null,"source_id"?: string | null,"source_url"?: string | null,"status"?: string,"time_zones"?: (string)[],"title"?: string,"updated_at"?: string,"workplace"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_role_fkey"
      columns: ["role"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["slug"]
    },{
      foreignKeyName: "jobs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "job_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs_queue": {
                  Row: {
                    "attempts": number,"created_at": string,"done_at": string | null,"error": string | null,"id": number,"kind": string,"locked_at": string | null,"payload": NonNullable<Json>,"run_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"done_at"?: string | null,"error"?: string | null,"id"?: never,"kind": string,"locked_at"?: string | null,"payload"?: NonNullable<Json>,"run_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"done_at"?: string | null,"error"?: string | null,"id"?: never,"kind"?: string,"locked_at"?: string | null,"payload"?: NonNullable<Json>,"run_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_prefs": {
                  Row: {
                    "api_credits": boolean,"application_updates": boolean,"digest_sent_at": string | null,"job_alerts": boolean,"new_applicants": boolean,"product_news": boolean,"task_reminders": boolean,"updated_at": string,"user_id": string,"weekly_digest": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "api_credits"?: boolean,"application_updates"?: boolean,"digest_sent_at"?: string | null,"job_alerts"?: boolean,"new_applicants"?: boolean,"product_news"?: boolean,"task_reminders"?: boolean,"updated_at"?: string,"user_id": string,"weekly_digest"?: boolean
                  }
                  Update: {
                    "api_credits"?: boolean,"application_updates"?: boolean,"digest_sent_at"?: string | null,"job_alerts"?: boolean,"new_applicants"?: boolean,"product_news"?: boolean,"task_reminders"?: boolean,"updated_at"?: string,"user_id"?: string,"weekly_digest"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"orders": {
                  Row: {
                    "agency_id": string | null,"agency_name": string | null,"amount_cents": number,"created_at": string,"created_by": string | null,"currency": string,"id": string,"job_id": string | null,"org_id": string | null,"org_name": string | null,"package": string,"paid_at": string | null,"receipt_url": string | null,"refunded_at": string | null,"status": string,"stripe_payment_intent": string | null,"stripe_session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "agency_id"?: string | null,"agency_name"?: string | null,"amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"job_id"?: string | null,"org_id"?: string | null,"org_name"?: string | null,"package": string,"paid_at"?: string | null,"receipt_url"?: string | null,"refunded_at"?: string | null,"status"?: string,"stripe_payment_intent"?: string | null,"stripe_session_id"?: string | null
                  }
                  Update: {
                    "agency_id"?: string | null,"agency_name"?: string | null,"amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"id"?: string,"job_id"?: string | null,"org_id"?: string | null,"org_name"?: string | null,"package"?: string,"paid_at"?: string | null,"receipt_url"?: string | null,"refunded_at"?: string | null,"status"?: string,"stripe_payment_intent"?: string | null,"stripe_session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"org_invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"org_id": string,"revoked_at": string | null,"role": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id": string,"revoked_at"?: string | null,"role"?: string,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id"?: string,"revoked_at"?: string | null,"role"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_invites_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"org_members": {
                  Row: {
                    "created_at": string,"org_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "org_members_profile_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"org_slug_history": {
                  Row: {
                    "changed_at": string,"org_id": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"org_id": string,"slug": string
                  }
                  Update: {
                    "changed_at"?: string,"org_id"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_slug_history_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"orgs": {
                  Row: {
                    "about": string | null,"agency_id": string | null,"business_verified_at": string | null,"business_verified_note": string | null,"created_at": string,"created_by": string | null,"email_verified_domain": string | null,"id": string,"industry": string | null,"logo_checked_at": string | null,"logo_url": string | null,"name": string,"office_places": (string)[],"size": string | null,"slug": string,"suspended_at": string | null,"suspended_by_agency": boolean,"suspended_reason": string | null,"trusted": boolean,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"agency_id"?: string | null,"business_verified_at"?: string | null,"business_verified_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"email_verified_domain"?: string | null,"id"?: string,"industry"?: string | null,"logo_checked_at"?: string | null,"logo_url"?: string | null,"name": string,"office_places"?: (string)[],"size"?: string | null,"slug": string,"suspended_at"?: string | null,"suspended_by_agency"?: boolean,"suspended_reason"?: string | null,"trusted"?: boolean,"website"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"agency_id"?: string | null,"business_verified_at"?: string | null,"business_verified_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"email_verified_domain"?: string | null,"id"?: string,"industry"?: string | null,"logo_checked_at"?: string | null,"logo_url"?: string | null,"name"?: string,"office_places"?: (string)[],"size"?: string | null,"slug"?: string,"suspended_at"?: string | null,"suspended_by_agency"?: boolean,"suspended_reason"?: string | null,"trusted"?: boolean,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orgs_agency_id_fkey"
      columns: ["agency_id"]
isOneToOne: false
      referencedRelation: "agencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orgs_industry_fkey"
      columns: ["industry"]
isOneToOne: false
      referencedRelation: "industries"
      referencedColumns: ["slug"]
    }
                  ]
                },"places": {
                  Row: {
                    "country_code": string,"kind": string,"name": string,"region": string | null,"slug": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code": string,"kind": string,"name": string,"region"?: string | null,"slug": string,"sort"?: number
                  }
                  Update: {
                    "country_code"?: string,"kind"?: string,"name"?: string,"region"?: string | null,"slug"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "owner": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "owner"?: boolean,"user_id": string
                  }
                  Update: {
                    "owner"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "city": string | null,"country_code": string | null,"created_at": string,"email": string | null,"full_name": string | null,"headline": string | null,"id": string,"intent": string | null,"jobs_seen_at": string | null,"jobs_seen_before": string | null,"languages": (string)[],"links": NonNullable<Json>,"match_areas": (string)[],"match_levels": (string)[],"match_min_pay": number | null,"open_to": (string)[],"phone": string | null,"preferences": NonNullable<Json>,"salary_hope_currency": string | null,"salary_hope_min": number | null,"salary_hope_period": string | null,"search_status": string,"search_status_at": string | null,"time_zone": string,"updated_at": string,"work_countries": (string)[],"years_experience": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"country_code"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"headline"?: string | null,"id": string,"intent"?: string | null,"jobs_seen_at"?: string | null,"jobs_seen_before"?: string | null,"languages"?: (string)[],"links"?: NonNullable<Json>,"match_areas"?: (string)[],"match_levels"?: (string)[],"match_min_pay"?: number | null,"open_to"?: (string)[],"phone"?: string | null,"preferences"?: NonNullable<Json>,"salary_hope_currency"?: string | null,"salary_hope_min"?: number | null,"salary_hope_period"?: string | null,"search_status"?: string,"search_status_at"?: string | null,"time_zone"?: string,"updated_at"?: string,"work_countries"?: (string)[],"years_experience"?: number | null
                  }
                  Update: {
                    "city"?: string | null,"country_code"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"headline"?: string | null,"id"?: string,"intent"?: string | null,"jobs_seen_at"?: string | null,"jobs_seen_before"?: string | null,"languages"?: (string)[],"links"?: NonNullable<Json>,"match_areas"?: (string)[],"match_levels"?: (string)[],"match_min_pay"?: number | null,"open_to"?: (string)[],"phone"?: string | null,"preferences"?: NonNullable<Json>,"salary_hope_currency"?: string | null,"salary_hope_min"?: number | null,"salary_hope_period"?: string | null,"search_status"?: string,"search_status_at"?: string | null,"time_zone"?: string,"updated_at"?: string,"work_countries"?: (string)[],"years_experience"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_city_fkey"
      columns: ["city"]
isOneToOne: false
      referencedRelation: "places"
      referencedColumns: ["slug"]
    }
                  ]
                },"removed_jobs": {
                  Row: {
                    "created_at": string,"created_by": string | null,"job_id": string,"note": string,"was_closed_by_company": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"job_id": string,"note": string,"was_closed_by_company": boolean
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"job_id"?: string,"note"?: string,"was_closed_by_company"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "removed_jobs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: true
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "admin_note": string | null,"contact_email": string | null,"created_at": string,"details": string,"handled_at": string | null,"handled_by": string | null,"id": string,"job_id": string | null,"org_id": string | null,"reason": string,"reporter_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string | null,"contact_email"?: string | null,"created_at"?: string,"details"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"job_id"?: string | null,"org_id"?: string | null,"reason": string,"reporter_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "admin_note"?: string | null,"contact_email"?: string | null,"created_at"?: string,"details"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"job_id"?: string | null,"org_id"?: string | null,"reason"?: string,"reporter_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "orgs"
      referencedColumns: ["id"]
    }
                  ]
                },"resume_builds": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"document_id": string | null,"id": string,"name": string,"saved_at": string | null,"template": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"document_id"?: string | null,"id"?: string,"name"?: string,"saved_at"?: string | null,"template"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"document_id"?: string | null,"id"?: string,"name"?: string,"saved_at"?: string | null,"template"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resume_builds_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"resume_check_usage": {
                  Row: {
                    "cost_usd": number,"created_at": string,"id": number,"input_tokens": number,"output_tokens": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_usd"?: number,"created_at"?: string,"id"?: never,"input_tokens"?: number,"output_tokens"?: number,"user_id"?: string | null
                  }
                  Update: {
                    "cost_usd"?: number,"created_at"?: string,"id"?: never,"input_tokens"?: number,"output_tokens"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"resume_checks": {
                  Row: {
                    "created_at": string,"document_id": string,"id": string,"job_id": string,"job_version": string,"model": string,"result": NonNullable<Json>,"score": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id": string,"id"?: string,"job_id": string,"job_version": string,"model": string,"result": NonNullable<Json>,"score": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string,"id"?: string,"job_id"?: string,"job_version"?: string,"model"?: string,"result"?: NonNullable<Json>,"score"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resume_checks_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resume_checks_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"resume_prefs": {
                  Row: {
                    "areas": (string)[],"document_id": string,"is_default": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "areas"?: (string)[],"document_id": string,"is_default"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "areas"?: (string)[],"document_id"?: string,"is_default"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resume_prefs_document_id_fkey"
      columns: ["document_id"]
isOneToOne: true
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "category": string,"name": string,"slug": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"name": string,"slug": string,"sort"?: number
                  }
                  Update: {
                    "category"?: string,"name"?: string,"slug"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"saved_jobs": {
                  Row: {
                    "created_at": string,"job_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"job_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"job_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_jobs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_searches": {
                  Row: {
                    "checked_at": string,"created_at": string,"filters": NonNullable<Json>,"frequency": string,"id": string,"last_sent_at": string | null,"name": string,"query": string,"user_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"created_at"?: string,"filters"?: NonNullable<Json>,"frequency"?: string,"id"?: string,"last_sent_at"?: string | null,"name"?: string,"query"?: string,"user_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "checked_at"?: string,"created_at"?: string,"filters"?: NonNullable<Json>,"frequency"?: string,"id"?: string,"last_sent_at"?: string | null,"name"?: string,"query"?: string,"user_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"seo_page_counts": {
                  Row: {
                    "area": string,"extra": string,"jobs": number,"place": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"extra"?: string,"jobs": number,"place": string
                  }
                  Update: {
                    "area"?: string,"extra"?: string,"jobs"?: number,"place"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stripe_events": {
                  Row: {
                    "id": string,"received_at": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"received_at"?: string,"type": string
                  }
                  Update: {
                    "id"?: string,"received_at"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "created_at": string,"done_at": string | null,"due_at": string | null,"id": string,"item_id": string | null,"reminded_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done_at"?: string | null,"due_at"?: string | null,"id"?: string,"item_id"?: string | null,"reminded_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"done_at"?: string | null,"due_at"?: string | null,"id"?: string,"item_id"?: string | null,"reminded_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "tracker_items"
      referencedColumns: ["id"]
    }
                  ]
                },"tracker_events": {
                  Row: {
                    "created_at": string,"detail": NonNullable<Json>,"id": string,"item_id": string,"kind": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"item_id": string,"kind": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"item_id"?: string,"kind"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracker_events_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "tracker_items"
      referencedColumns: ["id"]
    }
                  ]
                },"tracker_items": {
                  Row: {
                    "application_id": string | null,"applied_at": string | null,"company": string,"contacts": NonNullable<Json>,"created_at": string,"id": string,"job_id": string | null,"location": string | null,"notes": string,"position": number,"resume_id": string | null,"salary": string | null,"stage": string,"title": string,"updated_at": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"applied_at"?: string | null,"company"?: string,"contacts"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"job_id"?: string | null,"location"?: string | null,"notes"?: string,"position"?: number,"resume_id"?: string | null,"salary"?: string | null,"stage"?: string,"title": string,"updated_at"?: string,"url"?: string | null,"user_id": string
                  }
                  Update: {
                    "application_id"?: string | null,"applied_at"?: string | null,"company"?: string,"contacts"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"job_id"?: string | null,"location"?: string | null,"notes"?: string,"position"?: number,"resume_id"?: string | null,"salary"?: string | null,"stage"?: string,"title"?: string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracker_items_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tracker_items_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tracker_items_resume_id_fkey"
      columns: ["resume_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"viewed_jobs": {
                  Row: {
                    "job_id": string,"user_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "job_id": string,"user_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "job_id"?: string,"user_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "viewed_jobs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_agency_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"accept_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"admin_counts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"agency_invite_preview":
{ Args: { "p_token": string }; Returns: {
              "agency": string,"agency_slug": string,"email": string,"inviter": string,"role": string,"status": string
            }[]
                           },
"agency_open":
{ Args: { "p_agency": string }; Returns: undefined
                           },
"agency_team":
{ Args: { "p_agency": string }; Returns: {
              "email": string,"full_name": string,"joined_at": string,"role": string,"user_id": string
            }[]
                           },
"agree_data_terms":
{ Args: { "p_terms": string }; Returns: undefined
                           },
"alert_jobs":
{ Args: { "p_search": string }; Returns: {
              "apply_method": string,
"apply_url": string | null,
"category": string | null,
"closed_at": string | null,
"closed_by_company": boolean,
"created_at": string,
"created_by": string | null,
"description": string,
"dupe_key": string | null,
"eligible_countries": (string)[],
"employment_type": string | null,
"expires_at": string | null,
"external_id": string | null,
"featured_until": string | null,
"id": string,
"office_places": (string)[],
"office_regions": (string)[],
"org_id": string,
"posted_at": string | null,
"published_at": string | null,
"review_note": string | null,
"role": string | null,
"salary_currency": string | null,
"salary_max": number | null,
"salary_min": number | null,
"salary_period": string | null,
"seniority": string | null,
"shown": boolean,
"slug": string,
"source": string,
"source_hash": string | null,
"source_id": string | null,
"source_url": string | null,
"status": string,
"time_zones": (string)[],
"title": string,
"updated_at": string,
"workplace": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"answer_agency_client_request":
{ Args: { "p_accept": boolean,"p_id": string }; Returns: undefined
                           },
"api_balance":
{ Args: { "p_account": string }; Returns: {
              "free_left": number,"left_now": number,"next_end": string
            }[]
                           },
"api_call":
{ Args: { "p_hash": string }; Returns: {
              "account_id": string,"allowed": boolean,"calls": number,"paid": boolean,"suspended": boolean,"texts": boolean,"unlimited": boolean
            }[]
                           },
"api_companies":
{ Args: { "p_name": string }; Returns: {
              "id": string,"industry": string,"name": string,"open_jobs": number,"website": string
            }[]
                           },
"api_companies_by_site":
{ Args: { "p_sites": (string)[] }; Returns: {
              "id": string,"site": string
            }[]
                           },
"api_company_count":
{ Args: { "p_all_tools"?: (string)[],"p_areas"?: (string)[],"p_city"?: string,"p_countries"?: (string)[],"p_has_pay"?: boolean,"p_industry"?: string,"p_levels"?: (string)[],"p_max_open_jobs"?: number,"p_min_open_jobs"?: number,"p_min_pay"?: number,"p_named_after"?: string,"p_no_agencies"?: boolean,"p_posted_after"?: string,"p_region"?: string,"p_role"?: string,"p_seen_after"?: string,"p_seen_before"?: string,"p_signals"?: (string)[],"p_tools"?: (string)[],"p_topics"?: (string)[],"p_types"?: (string)[],"p_without_tools"?: (string)[],"p_words"?: string,"p_workplaces"?: (string)[] }; Returns: number
                           },
"api_company_facts":
{ Args: { "p_orgs": (string)[] }; Returns: {
              "areas": Json,"countries": Json,"id": string,"industry": string,"levels": Json,"name": string,"open_jobs": number,"slug": string,"terms": Json,"website": string
            }[]
                           },
"api_company_search":
{ Args: { "p_all_tools"?: (string)[],"p_areas"?: (string)[],"p_at"?: string,"p_city"?: string,"p_countries"?: (string)[],"p_has_pay"?: boolean,"p_id"?: string,"p_industry"?: string,"p_levels"?: (string)[],"p_limit"?: number,"p_max_open_jobs"?: number,"p_min_open_jobs"?: number,"p_min_pay"?: number,"p_named_after"?: string,"p_no_agencies"?: boolean,"p_posted_after"?: string,"p_region"?: string,"p_role"?: string,"p_seen_after"?: string,"p_seen_before"?: string,"p_signals"?: (string)[],"p_tools"?: (string)[],"p_topics"?: (string)[],"p_types"?: (string)[],"p_without_tools"?: (string)[],"p_words"?: string,"p_workplaces"?: (string)[] }; Returns: {
              "id": string,"matching_jobs": number,"newest": string,"newest_job": string
            }[]
                           },
"api_count":
{ Args: { "p_areas"?: (string)[],"p_city"?: string,"p_company"?: string,"p_countries"?: (string)[],"p_has_pay"?: boolean,"p_industry"?: string,"p_levels"?: (string)[],"p_min_pay"?: number,"p_no_agencies"?: boolean,"p_posted_after"?: string,"p_region"?: string,"p_role"?: string,"p_seen_after"?: string,"p_seen_before"?: string,"p_types"?: (string)[],"p_words"?: string,"p_workplaces"?: (string)[] }; Returns: number
                           },
"api_key_account":
{ Args: { "p_hash": string }; Returns: {
              "account_id": string,"key_id": string,"suspended": boolean
            }[]
                           },
"api_search":
{ Args: { "p_areas"?: (string)[],"p_at"?: string,"p_city"?: string,"p_company"?: string,"p_countries"?: (string)[],"p_has_pay"?: boolean,"p_id"?: string,"p_industry"?: string,"p_levels"?: (string)[],"p_limit"?: number,"p_min_pay"?: number,"p_no_agencies"?: boolean,"p_posted_after"?: string,"p_region"?: string,"p_role"?: string,"p_seen_after"?: string,"p_seen_before"?: string,"p_types"?: (string)[],"p_words"?: string,"p_workplaces"?: (string)[] }; Returns: {
              "first_seen": string,"id": string
            }[]
                           },
"api_status":
{ Args: { "p_account": string,"p_jobs": (string)[] }; Returns: {
              "closed_at": string,"id": string,"status": string
            }[]
                           },
"api_take":
{ Args: { "p_account": string,"p_jobs": (string)[] }; Returns: {
              "charged": number,"fresh": number,"jobs": (string)[],"left_now": number,"low": boolean,"ok": boolean,"reason": string
            }[]
                           },
"api_take_companies":
{ Args: { "p_account": string,"p_orgs": (string)[] }; Returns: {
              "charged": number,"companies": (string)[],"fresh": number,"left_now": number,"low": boolean,"ok": boolean,"reason": string
            }[]
                           },
"apply_to_job":
{ Args: { "p_answers"?: Json,"p_job": string,"p_note"?: string,"p_resume": string }; Returns: string
                           },
"attach_credit":
{ Args: { "p_job": string,"p_package"?: string }; Returns: string
                           },
"begin_data_refund":
{ Args: { "p_order": string }; Returns: {
              "cents": number,"credits": number,"payment": string
            }[]
                           },
"board_lane":
{ Args: { "p_board": string,"p_provider": string }; Returns: string
                           },
"can_create_data_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_refund":
{ Args: { "p_order": string }; Returns: boolean
                           },
"can_write_logo":
{ Args: { "p_name": string }; Returns: boolean
                           },
"cancel_interview_invite":
{ Args: { "p_invite": string }; Returns: undefined
                           },
"check_places":
{ Args: { "p_cities": (string)[],"p_countries": (string)[] }; Returns: undefined
                           },
"choose_interview_slot":
{ Args: { "p_invite": string,"p_slot": string }; Returns: string
                           },
"claim_queue":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"created_at": string,
"done_at": string | null,
"error": string | null,
"id": number,
"kind": string,
"locked_at": string | null,
"payload": NonNullable<Json>,
"run_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs_queue"
        isOneToOne: false
        isSetofReturn: true
      } },
"company_area_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"jobs": number,"name": string,"slug": string
            }[]
                           },
"company_key":
{ Args: { "n": string }; Returns: string
                           },
"count_job_view":
{ Args: { "p_job": string }; Returns: undefined
                           },
"create_agency":
{ Args: { "p_name": string,"p_slug": string }; Returns: string
                           },
"create_agency_client":
{ Args: { "p_agency": string,"p_name": string,"p_slug": string }; Returns: string
                           },
"create_agency_invite":
{ Args: { "p_agency": string,"p_email": string,"p_role"?: string }; Returns: string
                           },
"create_data_account":
{ Args: { "p_name": string,"p_terms"?: string }; Returns: string
                           },
"create_data_key":
{ Args: { "p_name": string }; Returns: string
                           },
"create_invite":
{ Args: { "p_email": string,"p_org": string,"p_role"?: string }; Returns: string
                           },
"create_org":
{ Args: { "p_name": string,"p_slug": string }; Returns: string
                           },
"data_balance":
{ Args: Record<PropertyKey, never>; Returns: {
              "free_left": number,"left_now": number,"next_end": string
            }[]
                           },
"data_copies":
{ Args: { "p_jobs": (string)[] }; Returns: {
              "account_name": string,"email": string,"jobs": (string)[],"owner_id": string
            }[]
                           },
"data_terms_version":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dearmor":
{ Args: { "": string }; Returns: string
                           },
"delete_agency_client":
{ Args: { "p_org": string }; Returns: undefined
                           },
"drop_company_terms":
{ Args: { "p_keep": (string)[] }; Returns: undefined
                           },
"due_alerts":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "checked_at": string,"email": string,"filters": Json,"id": string,"name": string,"query": string,"user_id": string
            }[]
                           },
"blocked_boards":
{ Args: { "p_now"?: string }; Returns: {
              "blocked_at": string,"lane": string,"waiting": number
            }[]
                           },
"lanes_blocked":
{ Args: { "p_now"?: string }; Returns: string[]
                           },
"due_candidates":
{ Args: { "p_limit"?: number,"p_now"?: string,"p_skip"?: (string)[] }; Returns: {
              "board": string | null,
"checked_at": string | null,
"created_at": string,
"delayed_at": string | null,
"found_by": string,
"name": string,
"provider": string | null,
"skip": boolean,
"slug": string,
"source_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "board_candidates"
        isOneToOne: false
        isSetofReturn: true
      } },
"due_digests":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "email": string,"user_id": string
            }[]
                           },
"due_logos":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "board": string,"name": string,"org_id": string,"provider": string
            }[]
                           },
"due_logos_and_sites":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "board": string,"name": string,"org_id": string,"provider": string
            }[]
                           },
"due_reminders":
{ Args: { "p_limit"?: number,"p_now"?: string }; Returns: {
              "email": string,"tasks": Json,"time_zone": string,"user_id": string
            }[]
                           },
"due_sources":
{ Args: { "p_limit"?: number,"p_now"?: string,"p_skip"?: (string)[] }; Returns: {
              "active": boolean,
"board": string,
"countries": (string)[],
"created_at": string,
"created_by": string | null,
"delayed_at": string | null,
"feed_hash": string | null,
"id": string,
"last_error": string | null,
"last_imported": number | null,
"last_seen": number | null,
"last_synced_at": string | null,
"niche_only": boolean,
"org_id": string,
"provider": string,
"refused": (string)[],
"sync_hours": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "job_sources"
        isOneToOne: false
        isSetofReturn: true
      } },
"expire_jobs":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"find_name":
{ Args: { "p_text": string }; Returns: {
              "company": string,"jobs": number,"org_id": string,"slug": string,"title": string
            }[]
                           },
"finish_data_refund":
{ Args: { "p_order": string }; Returns: undefined
                           },
"finish_queue":
{ Args: { "p_error"?: string,"p_final"?: boolean,"p_id": number }; Returns: undefined
                           },
"gen_random_uuid":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"gen_salt":
{ Args: { "": string }; Returns: string
                           },
"grant_agency_credits":
{ Args: { "p_admin": string,"p_agency": string,"p_count": number }; Returns: undefined
                           },
"grant_credits":
{ Args: { "p_admin": string,"p_count": number,"p_org": string }; Returns: undefined
                           },
"grant_data_credits":
{ Args: { "p_account": string,"p_admin": string,"p_amount": number,"p_months": number }; Returns: undefined
                           },
"hide_name":
{ Args: { "p_admin": string,"p_name": string,"p_note": string,"p_org": string,"p_slug": string }; Returns: {
              "in_address": number,"jobs": (string)[]
            }[]
                           },
"hiring_agencies":
{ Args: Record<PropertyKey, never>; Returns: {
              "jobs": number,"name": string,"slug": string
            }[]
                           },
"hiring_companies":
{ Args: { "p_limit"?: number }; Returns: {
              "jobs": number,"logo_url": string,"name": string,"slug": string
            }[]
                           },
"hiring_company_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"invite_preview":
{ Args: { "p_token": string }; Returns: {
              "company": string,"company_slug": string,"email": string,"inviter": string,"role": string,"status": string
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_agency_member":
{ Args: { "p_agency": string,"p_roles"?: (string)[] }; Returns: boolean
                           },
"is_direct_org_member":
{ Args: { "p_org": string,"p_roles"?: (string)[] }; Returns: boolean
                           },
"is_free_email_domain":
{ Args: { "p_domain": string }; Returns: boolean
                           },
"is_org_member":
{ Args: { "p_org": string,"p_roles"?: (string)[] }; Returns: boolean
                           },
"is_platform_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"job_missing":
{ Args: { "j": Omit<Database["public"]['Tables']["jobs"]['Row'], Database["public"]['Tables']["jobs"]['ComputedFields']> }; Returns: string
                           },
"job_ready":
{ Args: { "p_job": string }; Returns: string
                           },
"job_stats":
{ Args: { "p_org": string }; Returns: {
              "applies": number,"job_id": string,"new_applies": number,"views": number,"views_week": number
            }[]
                           },
"job_title_key":
{ Args: { "t": string }; Returns: string
                           },
"like_escape":
{ Args: { "p": string }; Returns: string
                           },
"live_companies":
{ Args: Record<PropertyKey, never>; Returns: {
              "name": string,"slug": string
            }[]
                           },
"mark_applied":
{ Args: { "p_job": string,"p_resume"?: string }; Returns: string
                           },
"mark_jobs_seen":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"move_board":
{ Args: { "p_org": string,"p_source": string }; Returns: number
                           },
"my_email":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"org_suspended":
{ Args: { "p_org": string }; Returns: boolean
                           },
"org_trusted":
{ Args: { "p_org": string }; Returns: boolean
                           },
"owns_data_account":
{ Args: { "p_account": string }; Returns: boolean
                           },
"payments_on":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"pgp_armor_headers":
{ Args: { "": string }; Returns: Record<string, unknown>[]
                           },
"publish_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"put_back_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"record_data_payment":
{ Args: { "p_amount": number,"p_currency": string,"p_event": string,"p_order": string,"p_payment_intent": string,"p_session": string,"p_type": string }; Returns: string
                           },
"record_payment":
{ Args: { "p_amount": number,"p_currency": string,"p_event": string,"p_order": string,"p_payment_intent": string,"p_session": string,"p_type": string }; Returns: string
                           },
"refresh_company_term":
{ Args: { "p_kind": string,"p_not"?: (string)[],"p_term": string,"p_words": (string)[] }; Returns: number
                           },
"refresh_email_verified":
{ Args: { "p_org": string }; Returns: undefined
                           },
"refresh_seo_counts":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"refresh_shown":
{ Args: { "p_keys"?: (string)[] }; Returns: undefined
                           },
"refund_order":
{ Args: { "p_order": string }; Returns: undefined
                           },
"reject_with_note":
{ Args: { "p_app": string,"p_note": string }; Returns: undefined
                           },
"remove_agency_client":
{ Args: { "p_org": string }; Returns: undefined
                           },
"remove_job":
{ Args: { "p_admin": string,"p_job": string,"p_note": string }; Returns: number
                           },
"request_agency_client":
{ Args: { "p_agency": string,"p_org_slug": string }; Returns: string
                           },
"resume_check_spend":
{ Args: { "p_since": string }; Returns: number
                           },
"revoke_agency_invite":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revoke_data_key":
{ Args: { "p_key": string }; Returns: undefined
                           },
"revoke_invite":
{ Args: { "p_id": string }; Returns: undefined
                           },
"save_job":
{ Args: { "p_job": string }; Returns: string
                           },
"save_posted_dates":
{ Args: { "p_days": (string)[],"p_ids": (string)[] }; Returns: undefined
                           },
"search_jobs":
{ Args: { "agency"?: string,"categories"?: (string)[],"category"?: string,"city"?: string,"company"?: string,"countries"?: (string)[],"country"?: string,"industry"?: string,"min_pay"?: number,"no_agency"?: boolean,"p_limit"?: number,"p_offset"?: number,"pay_only"?: boolean,"posted_days"?: number,"q"?: string,"region"?: string,"role"?: string,"seniorities"?: (string)[],"since"?: string,"sort"?: string,"types"?: (string)[],"workplaces"?: (string)[] }; Returns: {
              "apply_method": string,
"apply_url": string | null,
"category": string | null,
"closed_at": string | null,
"closed_by_company": boolean,
"created_at": string,
"created_by": string | null,
"description": string,
"dupe_key": string | null,
"eligible_countries": (string)[],
"employment_type": string | null,
"expires_at": string | null,
"external_id": string | null,
"featured_until": string | null,
"id": string,
"office_places": (string)[],
"office_regions": (string)[],
"org_id": string,
"posted_at": string | null,
"published_at": string | null,
"review_note": string | null,
"role": string | null,
"salary_currency": string | null,
"salary_max": number | null,
"salary_min": number | null,
"salary_period": string | null,
"seniority": string | null,
"shown": boolean,
"slug": string,
"source": string,
"source_hash": string | null,
"source_id": string | null,
"source_url": string | null,
"status": string,
"time_zones": (string)[],
"title": string,
"updated_at": string,
"workplace": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"search_jobs_count":
{ Args: { "agency"?: string,"categories"?: (string)[],"category"?: string,"city"?: string,"company"?: string,"countries"?: (string)[],"country"?: string,"industry"?: string,"min_pay"?: number,"no_agency"?: boolean,"pay_only"?: boolean,"posted_days"?: number,"q"?: string,"region"?: string,"role"?: string,"seniorities"?: (string)[],"since"?: string,"types"?: (string)[],"workplaces"?: (string)[] }; Returns: number
                           },
"search_matches":
{ Args: { "agency"?: string,"categories"?: (string)[],"category"?: string,"city"?: string,"company"?: string,"countries"?: (string)[],"country"?: string,"industry"?: string,"min_pay"?: number,"no_agency"?: boolean,"pay_only"?: boolean,"posted_days"?: number,"q"?: string,"region"?: string,"role"?: string,"seniorities"?: (string)[],"since"?: string,"types"?: (string)[],"workplaces"?: (string)[] }; Returns: {
              "featured": boolean,"id": string,"org_id": string,"published_at": string,"rank": number
            }[]
                           },
"search_suggestions":
{ Args: { "p_q": string }; Returns: {
              "jobs": number,"kind": string,"label": string,"slug": string
            }[]
                           },
"search_summary":
{ Args: { "category"?: string,"city"?: string,"company"?: string,"country"?: string,"min_pay"?: number,"pay_only"?: boolean,"posted_days"?: number,"q"?: string,"region"?: string,"role"?: string,"seniorities"?: (string)[],"types"?: (string)[],"workplaces"?: (string)[] }; Returns: Json
                           },
"send_back_job":
{ Args: { "p_job": string,"p_note": string }; Returns: undefined
                           },
"send_interview_invite":
{ Args: { "p_app": string,"p_message"?: string,"p_minutes"?: number,"p_slots": (string)[],"p_url"?: string }; Returns: string
                           },
"seo_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"jobs": number,"place": string
            }[]
                           },
"set_data_unlimited":
{ Args: { "p_account": string,"p_on": boolean }; Returns: undefined
                           },
"set_default_resume":
{ Args: { "p_doc": string }; Returns: undefined
                           },
"set_payments":
{ Args: { "p_on": boolean }; Returns: undefined
                           },
"show_limit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"show_name":
{ Args: { "p_id": string }; Returns: undefined
                           },
"show_trgm":
{ Args: { "": string }; Returns: (string)[]
                           },
"shown_copy":
{ Args: { "p_key": string }; Returns: string
                           },
"sitemap_jobs":
{ Args: { "p_after_at"?: string,"p_after_slug"?: string,"p_limit"?: number }; Returns: {
              "published_at": string,"slug": string
            }[]
                           },
"start_data_order":
{ Args: { "p_cents": number,"p_credits": number,"p_owner": string,"p_terms"?: string }; Returns: string
                           },
"suspend_agency":
{ Args: { "p_agency": string,"p_reason": string }; Returns: undefined
                           },
"take_cron_pass":
{ Args: { "p_token": string }; Returns: boolean
                           },
"team_members":
{ Args: { "p_org": string }; Returns: {
              "email": string,"full_name": string,"joined_at": string,"role": string,"user_id": string
            }[]
                           },
"term_runs":
{ Args: Record<PropertyKey, never>; Returns: {
              "done_at": string,"kind": string,"term": string,"words": (string)[]
            }[]
                           },
"unnamed_boards":
{ Args: { "p_limit"?: number }; Returns: {
              "board": string,"source_id": string
            }[]
                           },
"unsuspend_agency":
{ Args: { "p_agency": string }; Returns: undefined
                           },
"website_domain":
{ Args: { "p_url": string }; Returns: string
                           },
"withdraw_application":
{ Args: { "p_id": string }; Returns: undefined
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
