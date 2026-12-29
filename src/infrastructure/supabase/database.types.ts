
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "fact_sources": {
                  Row: {
                    "fact_id": string,"source_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fact_id": string,"source_id": string,"user_id": string
                  }
                  Update: {
                    "fact_id"?: string,"source_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fact_sources_fact_id_user_id_fkey"
      columns: ["fact_id","user_id"]
isOneToOne: false
      referencedRelation: "profile_facts"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "fact_sources_source_id_user_id_fkey"
      columns: ["source_id","user_id"]
isOneToOne: false
      referencedRelation: "profile_sources"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"job_preferences": {
                  Row: {
                    "availability": string,"available_from": string | null,"employment_types": (string)[],"notice_weeks": number | null,"open_to_relocation": boolean,"roles": (string)[],"seniorities": (string)[],"updated_at": string,"user_id": string,"work_modes": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "availability"?: string,"available_from"?: string | null,"employment_types": (string)[],"notice_weeks"?: number | null,"open_to_relocation"?: boolean,"roles": (string)[],"seniorities": (string)[],"updated_at"?: string,"user_id": string,"work_modes": (string)[]
                  }
                  Update: {
                    "availability"?: string,"available_from"?: string | null,"employment_types"?: (string)[],"notice_weeks"?: number | null,"open_to_relocation"?: boolean,"roles"?: (string)[],"seniorities"?: (string)[],"updated_at"?: string,"user_id"?: string,"work_modes"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profile_facts": {
                  Row: {
                    "created_at": string,"group_key": string,"id": string,"kind": string,"status": string,"updated_at": string,"user_id": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_key": string,"id"?: string,"kind": string,"status"?: string,"updated_at"?: string,"user_id": string,"value": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"group_key"?: string,"id"?: string,"kind"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_facts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profile_sources": {
                  Row: {
                    "coverage": string | null,"created_at": string,"error": string | null,"id": string,"kind": string,"label": string,"status": string,"storage_path": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coverage"?: string | null,"created_at"?: string,"error"?: string | null,"id": string,"kind": string,"label": string,"status"?: string,"storage_path"?: string | null,"user_id": string
                  }
                  Update: {
                    "coverage"?: string | null,"created_at"?: string,"error"?: string | null,"id"?: string,"kind"?: string,"label"?: string,"status"?: string,"storage_path"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_sources_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"onboarding_completed_at": string | null,"onboarding_step": string,"submission_mode": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"onboarding_completed_at"?: string | null,"onboarding_step"?: string,"submission_mode"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"onboarding_completed_at"?: string | null,"onboarding_step"?: string,"submission_mode"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"target_countries": {
                  Row: {
                    "answers": NonNullable<Json>,"cities": (string)[],"code": string,"permit_type": string,"position": number,"salary_basis": string,"salary_currency": string,"salary_min": number | null,"salary_period": string,"user_id": string,"work_authorization": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: NonNullable<Json>,"cities"?: (string)[],"code": string,"permit_type"?: string,"position"?: number,"salary_basis"?: string,"salary_currency"?: string,"salary_min"?: number | null,"salary_period"?: string,"user_id": string,"work_authorization"?: string | null
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"cities"?: (string)[],"code"?: string,"permit_type"?: string,"position"?: number,"salary_basis"?: string,"salary_currency"?: string,"salary_min"?: number | null,"salary_period"?: string,"user_id"?: string,"work_authorization"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "target_countries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_extraction":
{ Args: { "p_coverage": string,"p_inserts": Json,"p_links": (string)[],"p_source_id": string,"p_updates": Json }; Returns: undefined
                           },
"decide_facts":
{ Args: { "p_confirm": (string)[],"p_reject": (string)[] }; Returns: undefined
                           },
"delete_own_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_source":
{ Args: { "p_source_id": string }; Returns: undefined
                           },
"save_job_preferences":
{ Args: { "p_countries": Json,"p_preferences": Json }; Returns: undefined
                           },
"save_user_fact":
{ Args: { "p_group_key": string,"p_id": string,"p_kind": string,"p_value": Json }; Returns: string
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
