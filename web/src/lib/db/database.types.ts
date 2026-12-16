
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
            "ai_runs": {
                  Row: {
                    "costo_usd": number,"error": string | null,"fin": string | null,"hechos_actualizados": number,"hechos_creados": number,"id": string,"inicio": string,"lineas_retiradas": number,"modelo": string | null,"notas_nuevas": number,"notas_pendientes": number,"tokens_cache_escritura": number,"tokens_cache_lectura": number,"tokens_entrada": number,"tokens_salida": number
                  }
                  ComputedFields: never
                  Insert: {
                    "costo_usd"?: number,"error"?: string | null,"fin"?: string | null,"hechos_actualizados"?: number,"hechos_creados"?: number,"id"?: string,"inicio"?: string,"lineas_retiradas"?: number,"modelo"?: string | null,"notas_nuevas"?: number,"notas_pendientes"?: number,"tokens_cache_escritura"?: number,"tokens_cache_lectura"?: number,"tokens_entrada"?: number,"tokens_salida"?: number
                  }
                  Update: {
                    "costo_usd"?: number,"error"?: string | null,"fin"?: string | null,"hechos_actualizados"?: number,"hechos_creados"?: number,"id"?: string,"inicio"?: string,"lineas_retiradas"?: number,"modelo"?: string | null,"notas_nuevas"?: number,"notas_pendientes"?: number,"tokens_cache_escritura"?: number,"tokens_cache_lectura"?: number,"tokens_entrada"?: number,"tokens_salida"?: number
                  }
                  Relationships: [
                    
                  ]
                },"articles": {
                  Row: {
                    "canal": Database["public"]['Enums']["canal_nota"],"created_at": string,"extracto": string | null,"id": string,"ingestion_run_id": string | null,"media_id": string,"publicado_at": string,"titular": string,"url": string,"url_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canal"?: Database["public"]['Enums']["canal_nota"],"created_at"?: string,"extracto"?: string | null,"id"?: string,"ingestion_run_id"?: string | null,"media_id": string,"publicado_at": string,"titular": string,"url": string,"url_hash": string
                  }
                  Update: {
                    "canal"?: Database["public"]['Enums']["canal_nota"],"created_at"?: string,"extracto"?: string | null,"id"?: string,"ingestion_run_id"?: string | null,"media_id"?: string,"publicado_at"?: string,"titular"?: string,"url"?: string,"url_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "articles_ingestion_run_id_fkey"
      columns: ["ingestion_run_id"]
isOneToOne: false
      referencedRelation: "ingestion_runs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_health"
      referencedColumns: ["media_id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "accion": Database["public"]['Enums']["auditoria_accion"],"actor_id": string | null,"antes": Json | null,"created_at": string,"despues": Json | null,"id": number,"organization_id": string | null,"registro_id": string | null,"tabla": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": Database["public"]['Enums']["auditoria_accion"],"actor_id"?: string | null,"antes"?: Json | null,"created_at"?: string,"despues"?: Json | null,"id"?: never,"organization_id"?: string | null,"registro_id"?: string | null,"tabla": string
                  }
                  Update: {
                    "accion"?: Database["public"]['Enums']["auditoria_accion"],"actor_id"?: string | null,"antes"?: Json | null,"created_at"?: string,"despues"?: Json | null,"id"?: never,"organization_id"?: string | null,"registro_id"?: string | null,"tabla"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"briefs": {
                  Row: {
                    "created_at": string,"edicion": Database["public"]['Enums']["brief_edicion"],"estado": Database["public"]['Enums']["brief_estado"],"fecha": string,"id": string,"radar_id": string,"resumen": (string)[],"updated_at": string,"ventana_desde": string | null,"ventana_hasta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"edicion": Database["public"]['Enums']["brief_edicion"],"estado"?: Database["public"]['Enums']["brief_estado"],"fecha": string,"id"?: string,"radar_id": string,"resumen"?: (string)[],"updated_at"?: string,"ventana_desde"?: string | null,"ventana_hasta"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"edicion"?: Database["public"]['Enums']["brief_edicion"],"estado"?: Database["public"]['Enums']["brief_estado"],"fecha"?: string,"id"?: string,"radar_id"?: string,"resumen"?: (string)[],"updated_at"?: string,"ventana_desde"?: string | null,"ventana_hasta"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "briefs_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"calibration_marks": {
                  Row: {
                    "id": string,"marked_at": string,"marked_by": string,"radar_id": string,"story_id": string,"valor": Database["public"]['Enums']["marca_valor"]
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"marked_at"?: string,"marked_by"?: string,"radar_id": string,"story_id": string,"valor": Database["public"]['Enums']["marca_valor"]
                  }
                  Update: {
                    "id"?: string,"marked_at"?: string,"marked_by"?: string,"radar_id"?: string,"story_id"?: string,"valor"?: Database["public"]['Enums']["marca_valor"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "calibration_marks_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calibration_marks_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calibration_marks_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"claims": {
                  Row: {
                    "article_id": string | null,"created_at": string,"dicho_at": string | null,"dicho_url": string,"id": string,"media_id": string | null,"quien": string | null,"story_id": string,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "article_id"?: string | null,"created_at"?: string,"dicho_at"?: string | null,"dicho_url": string,"id"?: string,"media_id"?: string | null,"quien"?: string | null,"story_id": string,"texto": string
                  }
                  Update: {
                    "article_id"?: string | null,"created_at"?: string,"dicho_at"?: string | null,"dicho_url"?: string,"id"?: string,"media_id"?: string | null,"quien"?: string | null,"story_id"?: string,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "claims_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "articles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claims_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "articulos_pendientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claims_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "claims_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_health"
      referencedColumns: ["media_id"]
    },{
      foreignKeyName: "claims_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"id": string,"nombre": string,"organization_id": string,"tipo": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nombre": string,"organization_id": string,"tipo"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"nombre"?: string,"organization_id"?: string,"tipo"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"content_ideas": {
                  Row: {
                    "angulo": string | null,"columna": Database["public"]['Enums']["idea_columna"],"confianza": number | null,"created_at": string,"created_by": string | null,"dato_fuente": string | null,"dato_texto": string | null,"dato_url": string | null,"duracion": string | null,"formato": Database["public"]['Enums']["idea_formato"],"gancho": string | null,"guion": (string)[],"id": string,"radar_id": string,"story_id": string | null,"titulo": string,"tono": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "angulo"?: string | null,"columna"?: Database["public"]['Enums']["idea_columna"],"confianza"?: number | null,"created_at"?: string,"created_by"?: string | null,"dato_fuente"?: string | null,"dato_texto"?: string | null,"dato_url"?: string | null,"duracion"?: string | null,"formato": Database["public"]['Enums']["idea_formato"],"gancho"?: string | null,"guion"?: (string)[],"id"?: string,"radar_id": string,"story_id"?: string | null,"titulo": string,"tono"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "angulo"?: string | null,"columna"?: Database["public"]['Enums']["idea_columna"],"confianza"?: number | null,"created_at"?: string,"created_by"?: string | null,"dato_fuente"?: string | null,"dato_texto"?: string | null,"dato_url"?: string | null,"duracion"?: string | null,"formato"?: Database["public"]['Enums']["idea_formato"],"gancho"?: string | null,"guion"?: (string)[],"id"?: string,"radar_id"?: string,"story_id"?: string | null,"titulo"?: string,"tono"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_ideas_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_ideas_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"deliveries": {
                  Row: {
                    "brief_id": string,"canal": Database["public"]['Enums']["envio_canal"],"error": string | null,"estado": Database["public"]['Enums']["envio_estado"],"id": string,"intento_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brief_id": string,"canal": Database["public"]['Enums']["envio_canal"],"error"?: string | null,"estado"?: Database["public"]['Enums']["envio_estado"],"id"?: string,"intento_at"?: string
                  }
                  Update: {
                    "brief_id"?: string,"canal"?: Database["public"]['Enums']["envio_canal"],"error"?: string | null,"estado"?: Database["public"]['Enums']["envio_estado"],"id"?: string,"intento_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliveries_brief_id_fkey"
      columns: ["brief_id"]
isOneToOne: false
      referencedRelation: "briefs"
      referencedColumns: ["id"]
    }
                  ]
                },"fact_checks": {
                  Row: {
                    "checked_at": string,"claim_id": string,"confianza": number | null,"dice": string | null,"fuente": string,"fuente_tipo": Database["public"]['Enums']["contraste_tipo"],"id": string,"url": string,"veredicto": Database["public"]['Enums']["veredicto"]
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"claim_id": string,"confianza"?: number | null,"dice"?: string | null,"fuente": string,"fuente_tipo": Database["public"]['Enums']["contraste_tipo"],"id"?: string,"url": string,"veredicto"?: Database["public"]['Enums']["veredicto"]
                  }
                  Update: {
                    "checked_at"?: string,"claim_id"?: string,"confianza"?: number | null,"dice"?: string | null,"fuente"?: string,"fuente_tipo"?: Database["public"]['Enums']["contraste_tipo"],"id"?: string,"url"?: string,"veredicto"?: Database["public"]['Enums']["veredicto"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "fact_checks_claim_id_fkey"
      columns: ["claim_id"]
isOneToOne: false
      referencedRelation: "claims"
      referencedColumns: ["id"]
    }
                  ]
                },"ingestion_runs": {
                  Row: {
                    "error": string | null,"estado": Database["public"]['Enums']["ingesta_estado"],"fin": string | null,"id": string,"inicio": string,"media_id": string,"notas_leidas": number,"notas_nuevas": number
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"estado"?: Database["public"]['Enums']["ingesta_estado"],"fin"?: string | null,"id"?: string,"inicio"?: string,"media_id": string,"notas_leidas"?: number,"notas_nuevas"?: number
                  }
                  Update: {
                    "error"?: string | null,"estado"?: Database["public"]['Enums']["ingesta_estado"],"fin"?: string | null,"id"?: string,"inicio"?: string,"media_id"?: string,"notas_leidas"?: number,"notas_nuevas"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ingestion_runs_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ingestion_runs_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_health"
      referencedColumns: ["media_id"]
    }
                  ]
                },"media": {
                  Row: {
                    "activo": boolean,"alcance": Database["public"]['Enums']["alcance"] | null,"created_at": string,"created_by": string | null,"feed": string | null,"fuente_tipo": Database["public"]['Enums']["fuente_tipo"],"id": string,"inicial": string | null,"linea": Database["public"]['Enums']["linea_editorial"],"linea_es_ejemplo": boolean,"linea_validada_at": string | null,"linea_validada_por": string | null,"nombre": string,"region": string | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"alcance"?: Database["public"]['Enums']["alcance"] | null,"created_at"?: string,"created_by"?: string | null,"feed"?: string | null,"fuente_tipo": Database["public"]['Enums']["fuente_tipo"],"id"?: string,"inicial"?: string | null,"linea"?: Database["public"]['Enums']["linea_editorial"],"linea_es_ejemplo"?: boolean,"linea_validada_at"?: string | null,"linea_validada_por"?: string | null,"nombre": string,"region"?: string | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "activo"?: boolean,"alcance"?: Database["public"]['Enums']["alcance"] | null,"created_at"?: string,"created_by"?: string | null,"feed"?: string | null,"fuente_tipo"?: Database["public"]['Enums']["fuente_tipo"],"id"?: string,"inicial"?: string | null,"linea"?: Database["public"]['Enums']["linea_editorial"],"linea_es_ejemplo"?: boolean,"linea_validada_at"?: string | null,"linea_validada_por"?: string | null,"nombre"?: string,"region"?: string | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"memberships": {
                  Row: {
                    "client_id": string | null,"created_at": string,"created_by": string | null,"id": string,"organization_id": string | null,"rol": Database["public"]['Enums']["membership_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"organization_id"?: string | null,"rol": Database["public"]['Enums']["membership_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"organization_id"?: string | null,"rol"?: Database["public"]['Enums']["membership_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"id": string,"nombre": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"nombre": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nombre"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"nombre": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"nombre"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nombre"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"radar_actor_relations": {
                  Row: {
                    "created_at": string,"radar_actor_id": string,"relacion": Database["public"]['Enums']["actor_relacion"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"radar_actor_id": string,"relacion": Database["public"]['Enums']["actor_relacion"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"radar_actor_id"?: string,"relacion"?: Database["public"]['Enums']["actor_relacion"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_actor_relations_radar_actor_id_fkey"
      columns: ["radar_actor_id"]
isOneToOne: true
      referencedRelation: "radar_actors"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_actors": {
                  Row: {
                    "created_at": string,"id": string,"nombre": string,"nombre_normalizado": string | null,"radar_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"nombre": string,"nombre_normalizado"?: never,"radar_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nombre"?: string,"nombre_normalizado"?: never,"radar_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_actors_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_aliases": {
                  Row: {
                    "alias": string,"created_at": string,"id": string,"normalizado": string | null,"radar_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"created_at"?: string,"id"?: string,"normalizado"?: never,"radar_id": string
                  }
                  Update: {
                    "alias"?: string,"created_at"?: string,"id"?: string,"normalizado"?: never,"radar_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_aliases_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_calibration": {
                  Row: {
                    "radar_id": string,"responsable_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "radar_id": string,"responsable_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "radar_id"?: string,"responsable_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_calibration_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: true
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_calibration_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_keywords": {
                  Row: {
                    "created_at": string,"id": string,"normalizada": string | null,"palabra": string,"radar_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"normalizada"?: never,"palabra": string,"radar_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"normalizada"?: never,"palabra"?: string,"radar_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_keywords_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_match_reasons": {
                  Row: {
                    "id": string,"match_id": string,"nacional": boolean | null,"orden": number,"relacion": Database["public"]['Enums']["actor_relacion"] | null,"texto": string,"tipo": Database["public"]['Enums']["motivo_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"match_id": string,"nacional"?: boolean | null,"orden"?: number,"relacion"?: Database["public"]['Enums']["actor_relacion"] | null,"texto": string,"tipo": Database["public"]['Enums']["motivo_tipo"]
                  }
                  Update: {
                    "id"?: string,"match_id"?: string,"nacional"?: boolean | null,"orden"?: number,"relacion"?: Database["public"]['Enums']["actor_relacion"] | null,"texto"?: string,"tipo"?: Database["public"]['Enums']["motivo_tipo"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_match_reasons_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "radar_story_matches"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_media": {
                  Row: {
                    "alcance_propio": Database["public"]['Enums']["alcance"] | null,"canal": Database["public"]['Enums']["lectura_canal"],"created_at": string,"id": string,"media_id": string | null,"nombre_propio": string | null,"radar_id": string,"url_propia": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alcance_propio"?: Database["public"]['Enums']["alcance"] | null,"canal": Database["public"]['Enums']["lectura_canal"],"created_at"?: string,"id"?: string,"media_id"?: string | null,"nombre_propio"?: string | null,"radar_id": string,"url_propia"?: string | null
                  }
                  Update: {
                    "alcance_propio"?: Database["public"]['Enums']["alcance"] | null,"canal"?: Database["public"]['Enums']["lectura_canal"],"created_at"?: string,"id"?: string,"media_id"?: string | null,"nombre_propio"?: string | null,"radar_id"?: string,"url_propia"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_media_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_media_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_health"
      referencedColumns: ["media_id"]
    },{
      foreignKeyName: "radar_media_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_sections": {
                  Row: {
                    "element_id": string,"orden": number,"radar_id": string,"visible": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "element_id": string,"orden": number,"radar_id": string,"visible"?: boolean
                  }
                  Update: {
                    "element_id"?: string,"orden"?: number,"radar_id"?: string,"visible"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_sections_element_id_fkey"
      columns: ["element_id"]
isOneToOne: false
      referencedRelation: "view_elements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_sections_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_story_matches": {
                  Row: {
                    "criterio_version": string,"entro_por_usuario": string,"evaluated_at": string,"id": string,"nivel": Database["public"]['Enums']["nivel"],"radar_id": string,"story_id": string,"tono_protagonista": Database["public"]['Enums']["tono"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criterio_version": string,"entro_por_usuario": string,"evaluated_at"?: string,"id"?: string,"nivel": Database["public"]['Enums']["nivel"],"radar_id": string,"story_id": string,"tono_protagonista"?: Database["public"]['Enums']["tono"] | null
                  }
                  Update: {
                    "criterio_version"?: string,"entro_por_usuario"?: string,"evaluated_at"?: string,"id"?: string,"nivel"?: Database["public"]['Enums']["nivel"],"radar_id"?: string,"story_id"?: string,"tono_protagonista"?: Database["public"]['Enums']["tono"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_story_matches_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_story_matches_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_strategy": {
                  Row: {
                    "created_at": string,"postura": string | null,"radar_id": string,"tono": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"postura"?: string | null,"radar_id": string,"tono"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"postura"?: string | null,"radar_id"?: string,"tono"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_strategy_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: true
      referencedRelation: "radars"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_territories": {
                  Row: {
                    "radar_id": string,"territory_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "radar_id": string,"territory_id": string
                  }
                  Update: {
                    "radar_id"?: string,"territory_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_territories_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_territories_territory_id_fkey"
      columns: ["territory_id"]
isOneToOne: false
      referencedRelation: "territories"
      referencedColumns: ["id"]
    }
                  ]
                },"radar_topics": {
                  Row: {
                    "radar_id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "radar_id": string,"topic_id": string
                  }
                  Update: {
                    "radar_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_topics_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "radar_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"radars": {
                  Row: {
                    "archived_at": string | null,"client_id": string,"created_at": string,"created_by": string | null,"ediciones": (Database["public"]['Enums']["brief_edicion"])[],"es_ejemplo": boolean,"estado": Database["public"]['Enums']["radar_estado"],"id": string,"logo_path": string | null,"nombre": string,"nombre_cliente": string | null,"objetivo": string | null,"protagonista": string | null,"roles": string | null,"tamano": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"client_id": string,"created_at"?: string,"created_by"?: string | null,"ediciones"?: (Database["public"]['Enums']["brief_edicion"])[],"es_ejemplo"?: boolean,"estado"?: Database["public"]['Enums']["radar_estado"],"id"?: string,"logo_path"?: string | null,"nombre": string,"nombre_cliente"?: string | null,"objetivo"?: string | null,"protagonista"?: string | null,"roles"?: string | null,"tamano"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"client_id"?: string,"created_at"?: string,"created_by"?: string | null,"ediciones"?: (Database["public"]['Enums']["brief_edicion"])[],"es_ejemplo"?: boolean,"estado"?: Database["public"]['Enums']["radar_estado"],"id"?: string,"logo_path"?: string | null,"nombre"?: string,"nombre_cliente"?: string | null,"objetivo"?: string | null,"protagonista"?: string | null,"roles"?: string | null,"tamano"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radars_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"stories": {
                  Row: {
                    "alcance": Database["public"]['Enums']["alcance"] | null,"canal": Database["public"]['Enums']["canal_nota"],"confianza_ia": number | null,"created_at": string,"delta": number | null,"es_ejemplo": boolean,"fecha": string,"id": string,"resumen": string | null,"resumen_ia": string | null,"slug": string,"tendencia": Database["public"]['Enums']["tendencia"] | null,"territory_id": string | null,"titular": string,"topic_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alcance"?: Database["public"]['Enums']["alcance"] | null,"canal"?: Database["public"]['Enums']["canal_nota"],"confianza_ia"?: number | null,"created_at"?: string,"delta"?: number | null,"es_ejemplo"?: boolean,"fecha": string,"id"?: string,"resumen"?: string | null,"resumen_ia"?: string | null,"slug": string,"tendencia"?: Database["public"]['Enums']["tendencia"] | null,"territory_id"?: string | null,"titular": string,"topic_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "alcance"?: Database["public"]['Enums']["alcance"] | null,"canal"?: Database["public"]['Enums']["canal_nota"],"confianza_ia"?: number | null,"created_at"?: string,"delta"?: number | null,"es_ejemplo"?: boolean,"fecha"?: string,"id"?: string,"resumen"?: string | null,"resumen_ia"?: string | null,"slug"?: string,"tendencia"?: Database["public"]['Enums']["tendencia"] | null,"territory_id"?: string | null,"titular"?: string,"topic_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stories_territory_id_fkey"
      columns: ["territory_id"]
isOneToOne: false
      referencedRelation: "territories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stories_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"story_actors": {
                  Row: {
                    "menciones": number,"nombre": string,"nombre_normalizado": string,"rol": string | null,"story_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "menciones"?: number,"nombre": string,"nombre_normalizado"?: never,"rol"?: string | null,"story_id": string
                  }
                  Update: {
                    "menciones"?: number,"nombre"?: string,"nombre_normalizado"?: never,"rol"?: string | null,"story_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_actors_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"story_articles": {
                  Row: {
                    "article_id": string,"intensidad": number,"story_id": string,"tono": Database["public"]['Enums']["tono"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "article_id": string,"intensidad"?: number,"story_id": string,"tono"?: Database["public"]['Enums']["tono"] | null
                  }
                  Update: {
                    "article_id"?: string,"intensidad"?: number,"story_id"?: string,"tono"?: Database["public"]['Enums']["tono"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_articles_article_id_fkey"
      columns: ["article_id"]
isOneToOne: true
      referencedRelation: "articles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "story_articles_article_id_fkey"
      columns: ["article_id"]
isOneToOne: true
      referencedRelation: "articulos_pendientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "story_articles_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"story_facts": {
                  Row: {
                    "dato": string,"fuente": string,"id": string,"orden": number,"story_id": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dato": string,"fuente": string,"id"?: string,"orden"?: number,"story_id": string,"url": string
                  }
                  Update: {
                    "dato"?: string,"fuente"?: string,"id"?: string,"orden"?: number,"story_id"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_facts_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"story_perspectives": {
                  Row: {
                    "article_id": string,"linea": Database["public"]['Enums']["mirada_linea"],"resaltar": (string)[],"story_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "article_id": string,"linea": Database["public"]['Enums']["mirada_linea"],"resaltar"?: (string)[],"story_id": string
                  }
                  Update: {
                    "article_id"?: string,"linea"?: Database["public"]['Enums']["mirada_linea"],"resaltar"?: (string)[],"story_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_perspectives_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "articles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "story_perspectives_article_id_fkey"
      columns: ["article_id"]
isOneToOne: false
      referencedRelation: "articulos_pendientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "story_perspectives_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"story_timeline": {
                  Row: {
                    "id": string,"ocurrido_at": string | null,"orden": number,"story_id": string,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"ocurrido_at"?: string | null,"orden"?: number,"story_id": string,"texto": string
                  }
                  Update: {
                    "id"?: string,"ocurrido_at"?: string | null,"orden"?: number,"story_id"?: string,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "story_timeline_story_id_fkey"
      columns: ["story_id"]
isOneToOne: false
      referencedRelation: "stories"
      referencedColumns: ["id"]
    }
                  ]
                },"territories": {
                  Row: {
                    "abreviatura": string | null,"id": string,"nombre": string,"tipo": Database["public"]['Enums']["territorio_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "abreviatura"?: string | null,"id": string,"nombre": string,"tipo": Database["public"]['Enums']["territorio_tipo"]
                  }
                  Update: {
                    "abreviatura"?: string | null,"id"?: string,"nombre"?: string,"tipo"?: Database["public"]['Enums']["territorio_tipo"]
                  }
                  Relationships: [
                    
                  ]
                },"topics": {
                  Row: {
                    "created_at": string,"grupo": string | null,"id": string,"nombre": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"grupo"?: string | null,"id"?: string,"nombre": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"grupo"?: string | null,"id"?: string,"nombre"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trend_points": {
                  Row: {
                    "es_ejemplo": boolean,"fuente": Database["public"]['Enums']["trend_fuente"],"granularidad": Database["public"]['Enums']["granularidad"],"momento": string,"topic_id": string,"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "es_ejemplo"?: boolean,"fuente": Database["public"]['Enums']["trend_fuente"],"granularidad": Database["public"]['Enums']["granularidad"],"momento": string,"topic_id": string,"valor": number
                  }
                  Update: {
                    "es_ejemplo"?: boolean,"fuente"?: Database["public"]['Enums']["trend_fuente"],"granularidad"?: Database["public"]['Enums']["granularidad"],"momento"?: string,"topic_id"?: string,"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "trend_points_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"view_elements": {
                  Row: {
                    "ayuda": string | null,"es_vista": boolean,"id": string,"nombre": string,"orden": number,"seccion_id": string | null,"tipo": Database["public"]['Enums']["elemento_tipo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "ayuda"?: string | null,"es_vista"?: boolean,"id": string,"nombre": string,"orden": number,"seccion_id"?: string | null,"tipo": Database["public"]['Enums']["elemento_tipo"]
                  }
                  Update: {
                    "ayuda"?: string | null,"es_vista"?: boolean,"id"?: string,"nombre"?: string,"orden"?: number,"seccion_id"?: string | null,"tipo"?: Database["public"]['Enums']["elemento_tipo"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "view_elements_seccion_id_fkey"
      columns: ["seccion_id"]
isOneToOne: false
      referencedRelation: "view_elements"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "articulos_pendientes": {
                  Row: {
                    "canal": Database["public"]['Enums']["canal_nota"],"extracto": string | null,"id": string,"media_id": string,"medio": string,"publicado_at": string,"titular": string,"url": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "articles_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_media_id_fkey"
      columns: ["media_id"]
isOneToOne: false
      referencedRelation: "media_health"
      referencedColumns: ["media_id"]
    }
                  ]
                },"media_health": {
                  Row: {
                    "media_id": string,"notas_hoy": number | null,"slug": string,"ultima_lectura": string | null,"ultimo_estado": Database["public"]['Enums']["ingesta_estado"] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"radar_weekly_counts": {
                  Row: {
                    "hechos": number | null,"nivel": Database["public"]['Enums']["nivel"],"radar_id": string,"semana": string | null,"topic_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "radar_story_matches_radar_id_fkey"
      columns: ["radar_id"]
isOneToOne: false
      referencedRelation: "radars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stories_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "agregar_medio":
{ Args: { "p_feed": string,"p_nombre": string,"p_region": string,"p_tipo": Database["public"]['Enums']["fuente_tipo"] }; Returns: {
              "activo": boolean,
"alcance": Database["public"]['Enums']["alcance"] | null,
"created_at": string,
"created_by": string | null,
"feed": string | null,
"fuente_tipo": Database["public"]['Enums']["fuente_tipo"],
"id": string,
"inicial": string | null,
"linea": Database["public"]['Enums']["linea_editorial"],
"linea_es_ejemplo": boolean,
"linea_validada_at": string | null,
"linea_validada_por": string | null,
"nombre": string,
"region": string | null,
"slug": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "media"
        isOneToOne: true
        isSetofReturn: false
      } },
"convertir_en_idea":
{ Args: { "p_radar": string,"p_story": string }; Returns: {
              "angulo": string | null,
"columna": Database["public"]['Enums']["idea_columna"],
"confianza": number | null,
"created_at": string,
"created_by": string | null,
"dato_fuente": string | null,
"dato_texto": string | null,
"dato_url": string | null,
"duracion": string | null,
"formato": Database["public"]['Enums']["idea_formato"],
"gancho": string | null,
"guion": (string)[],
"id": string,
"radar_id": string,
"story_id": string | null,
"titulo": string,
"tono": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "content_ideas"
        isOneToOne: true
        isSetofReturn: false
      } },
"fecha_colombia":
{ Args: { "momento": string }; Returns: string
                           },
"guardar_lote_clasificado":
{ Args: { "p_lote": Json }; Returns: Json
                           },
"guardar_radar":
{ Args: { "p_radar": Json,"p_version"?: string }; Returns: Json
                           },
"reemplazar_entradas_radar":
{ Args: { "p_entradas": Json,"p_radar": string,"p_version": string }; Returns: number
                           },
"retirar_lineas_de_ejemplo":
{ Args: Record<PropertyKey, never>; Returns: number
                           }
          }
          Enums: {
            "actor_relacion": "rival"|"aliado"|"entidad","alcance": "local"|"regional"|"nacional"|"internacional","auditoria_accion": "insert"|"update"|"delete","brief_edicion": "manana"|"tarde"|"noche","brief_estado": "borrador"|"listo"|"enviado"|"error","canal_nota": "prensa"|"redes","contraste_tipo": "oficial"|"fact_checker","elemento_tipo": "seccion"|"funcion"|"bloque_hoy","envio_canal": "correo"|"whatsapp","envio_estado": "pendiente"|"enviado"|"fallido","fuente_tipo": "rss"|"google_news"|"gdelt","granularidad": "hora"|"dia","idea_columna": "sugerida"|"produccion"|"publicada"|"descartada","idea_formato": "video"|"carrusel"|"hilo","ingesta_estado": "corriendo"|"ok"|"error","lectura_canal": "prensa"|"radio"|"youtube"|"telegram"|"whatsapp"|"redes","linea_editorial": "izquierda"|"centro"|"derecha"|"a_validar","marca_valor": "importa"|"no"|"saltar","membership_role": "admin"|"cliente","mirada_linea": "izquierda"|"centro"|"derecha","motivo_tipo": "nombre"|"actor"|"tema"|"clave","nivel": "directa"|"cercana"|"agenda"|"contexto","radar_estado": "activo"|"pausado","tendencia": "sube"|"estable"|"baja","territorio_tipo": "departamento"|"nacional","tono": "favor"|"neutral"|"contra","trend_fuente": "medios"|"google_trends","veredicto": "verificado"|"enganoso"|"falso"|"sin_evidencia"|"sin_verificar"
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
            "actor_relacion": ["rival", "aliado", "entidad"],"alcance": ["local", "regional", "nacional", "internacional"],"auditoria_accion": ["insert", "update", "delete"],"brief_edicion": ["manana", "tarde", "noche"],"brief_estado": ["borrador", "listo", "enviado", "error"],"canal_nota": ["prensa", "redes"],"contraste_tipo": ["oficial", "fact_checker"],"elemento_tipo": ["seccion", "funcion", "bloque_hoy"],"envio_canal": ["correo", "whatsapp"],"envio_estado": ["pendiente", "enviado", "fallido"],"fuente_tipo": ["rss", "google_news", "gdelt"],"granularidad": ["hora", "dia"],"idea_columna": ["sugerida", "produccion", "publicada", "descartada"],"idea_formato": ["video", "carrusel", "hilo"],"ingesta_estado": ["corriendo", "ok", "error"],"lectura_canal": ["prensa", "radio", "youtube", "telegram", "whatsapp", "redes"],"linea_editorial": ["izquierda", "centro", "derecha", "a_validar"],"marca_valor": ["importa", "no", "saltar"],"membership_role": ["admin", "cliente"],"mirada_linea": ["izquierda", "centro", "derecha"],"motivo_tipo": ["nombre", "actor", "tema", "clave"],"nivel": ["directa", "cercana", "agenda", "contexto"],"radar_estado": ["activo", "pausado"],"tendencia": ["sube", "estable", "baja"],"territorio_tipo": ["departamento", "nacional"],"tono": ["favor", "neutral", "contra"],"trend_fuente": ["medios", "google_trends"],"veredicto": ["verificado", "enganoso", "falso", "sin_evidencia", "sin_verificar"]
          }
        }
} as const
