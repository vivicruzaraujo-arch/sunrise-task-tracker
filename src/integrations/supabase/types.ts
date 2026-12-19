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
      agua: {
        Row: {
          created_at: string
          data: string
          id: string
          litros: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          litros?: number
          user_id: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          litros?: number
          user_id?: string
        }
        Relationships: []
      }
      categorias_gasto: {
        Row: {
          created_at: string
          id: string
          nome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          user_id?: string
        }
        Relationships: []
      }
      compras_parceladas: {
        Row: {
          categoria: string | null
          created_at: string
          data_inicio: string
          descricao: string
          id: string
          total_parcelas: number
          user_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          data_inicio: string
          descricao: string
          id?: string
          total_parcelas: number
          user_id: string
          valor_total: number
        }
        Update: {
          categoria?: string | null
          created_at?: string
          data_inicio?: string
          descricao?: string
          id?: string
          total_parcelas?: number
          user_id?: string
          valor_total?: number
        }
        Relationships: []
      }
      configuracoes: {
        Row: {
          basal: number
          created_at: string
          current_book: NonNullable<Json>
          meta_agua: number
          meta_calorias: number
          meta_paginas: number
          neat: number
          nome: string | null
          reading_time: string
          spend_max: number
          study_time: string
          updated_at: string
          user_id: string
          work_time: string
          work_times: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          basal?: number
          created_at?: string
          current_book?: NonNullable<Json>
          meta_agua?: number
          meta_calorias?: number
          meta_paginas?: number
          neat?: number
          nome?: string | null
          reading_time?: string
          spend_max?: number
          study_time?: string
          updated_at?: string
          user_id: string
          work_time?: string
          work_times?: NonNullable<Json>
        }
        Update: {
          basal?: number
          created_at?: string
          current_book?: NonNullable<Json>
          meta_agua?: number
          meta_calorias?: number
          meta_paginas?: number
          neat?: number
          nome?: string | null
          reading_time?: string
          spend_max?: number
          study_time?: string
          updated_at?: string
          user_id?: string
          work_time?: string
          work_times?: NonNullable<Json>
        }
        Relationships: []
      }
      despesas_casa: {
        Row: {
          created_at: string
          data: string
          descricao: string
          gasto_id: string | null
          id: string
          minha_parte_pct: number
          pago_por: string
          tipo: string
          user_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          descricao: string
          gasto_id?: string | null
          id?: string
          minha_parte_pct?: number
          pago_por: string
          tipo?: string
          user_id: string
          valor_total: number
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string
          gasto_id?: string | null
          id?: string
          minha_parte_pct?: number
          pago_por?: string
          tipo?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "despesas_casa_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
        ]
      }
      entradas: {
        Row: {
          created_at: string
          data: string
          descricao: string
          id: string
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          descricao: string
          id?: string
          tipo?: string
          user_id: string
          valor: number
        }
        Update: {
          created_at?: string
          data?: string
          descricao?: string
          id?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      financas_mes: {
        Row: {
          ano: number
          created_at: string
          guardado: number
          id: string
          mes: number
          salario: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          created_at?: string
          guardado?: number
          id?: string
          mes: number
          salario?: number
          user_id: string
        }
        Update: {
          ano?: number
          created_at?: string
          guardado?: number
          id?: string
          mes?: number
          salario?: number
          user_id?: string
        }
        Relationships: []
      }
      gastos: {
        Row: {
          categoria: string | null
          created_at: string
          data: string
          descricao: string
          forma_pagamento: string | null
          id: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          data: string
          descricao: string
          forma_pagamento?: string | null
          id?: string
          user_id: string
          valor: number
        }
        Update: {
          categoria?: string | null
          created_at?: string
          data?: string
          descricao?: string
          forma_pagamento?: string | null
          id?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      gastos_fixos: {
        Row: {
          categoria: string | null
          created_at: string
          descricao: string
          id: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          descricao: string
          id?: string
          user_id: string
          valor: number
        }
        Update: {
          categoria?: string | null
          created_at?: string
          descricao?: string
          id?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      leitura: {
        Row: {
          created_at: string
          data: string
          id: string
          paginas_lidas: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          paginas_lidas?: number
          user_id: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          paginas_lidas?: number
          user_id?: string
        }
        Relationships: []
      }
      refeicoes: {
        Row: {
          alimento: string
          calorias: number
          created_at: string
          data: string
          id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alimento: string
          calorias?: number
          created_at?: string
          data: string
          id?: string
          tipo: string
          user_id: string
        }
        Update: {
          alimento?: string
          calorias?: number
          created_at?: string
          data?: string
          id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      tarefas: {
        Row: {
          concluida: boolean
          created_at: string
          data: string
          duracao_min: number | null
          horario: string | null
          id: string
          notas: string | null
          prioridade: string
          tipo: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          concluida?: boolean
          created_at?: string
          data: string
          duracao_min?: number | null
          horario?: string | null
          id?: string
          notas?: string | null
          prioridade?: string
          tipo: string
          titulo: string
          user_id: string
        }
        Update: {
          concluida?: boolean
          created_at?: string
          data?: string
          duracao_min?: number | null
          horario?: string | null
          id?: string
          notas?: string | null
          prioridade?: string
          tipo?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      tarefas_backlog: {
        Row: {
          created_at: string
          id: string
          notas: string | null
          prioridade: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notas?: string | null
          prioridade?: string
          titulo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notas?: string | null
          prioridade?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      tarefas_recorrentes: {
        Row: {
          created_at: string
          data_fim: string | null
          data_inicio: string
          done_dates: string[]
          duracao_min: number | null
          frequencia: string
          horario: string | null
          id: string
          notas: string | null
          prioridade: string
          skipped_dates: string[]
          tipo: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_fim?: string | null
          data_inicio: string
          done_dates?: string[]
          duracao_min?: number | null
          frequencia: string
          horario?: string | null
          id?: string
          notas?: string | null
          prioridade?: string
          skipped_dates?: string[]
          tipo: string
          titulo: string
          user_id: string
        }
        Update: {
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          done_dates?: string[]
          duracao_min?: number | null
          frequencia?: string
          horario?: string | null
          id?: string
          notas?: string | null
          prioridade?: string
          skipped_dates?: string[]
          tipo?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      treinos: {
        Row: {
          calorias_gastas: number | null
          concluido: boolean
          created_at: string
          data: string
          fixar_horario: boolean
          horario_fim: string | null
          horario_inicio: string | null
          id: string
          modalidade: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calorias_gastas?: number | null
          concluido?: boolean
          created_at?: string
          data: string
          fixar_horario?: boolean
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          modalidade: string
          user_id: string
        }
        Update: {
          calorias_gastas?: number | null
          concluido?: boolean
          created_at?: string
          data?: string
          fixar_horario?: boolean
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          modalidade?: string
          user_id?: string
        }
        Relationships: []
      }
      treinos_recorrentes: {
        Row: {
          calorias_gastas: number | null
          created_at: string
          data_fim: string | null
          data_inicio: string
          done_dates: string[]
          frequencia: string
          horario_fim: string | null
          horario_inicio: string | null
          id: string
          modalidade: string
          skipped_dates: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calorias_gastas?: number | null
          created_at?: string
          data_fim?: string | null
          data_inicio: string
          done_dates?: string[]
          frequencia: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          modalidade: string
          skipped_dates?: string[]
          user_id: string
        }
        Update: {
          calorias_gastas?: number | null
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          done_dates?: string[]
          frequencia?: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          modalidade?: string
          skipped_dates?: string[]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
