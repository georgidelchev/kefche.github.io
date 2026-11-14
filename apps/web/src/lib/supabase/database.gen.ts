
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "achievement_unlocks": {
                  Row: {
                    "achievement": string,"match_id": string | null,"pinned": number | null,"tier": string,"unlocked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievement": string,"match_id"?: string | null,"pinned"?: number | null,"tier": string,"unlocked_at"?: string,"user_id": string
                  }
                  Update: {
                    "achievement"?: string,"match_id"?: string | null,"pinned"?: number | null,"tier"?: string,"unlocked_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "achievement_unlocks_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "audience": string,"created_at": string,"created_by": string | null,"id": string,"locale": string | null,"recipients": number | null,"send_at": string,"sent_at": string | null,"texts": NonNullable<Json>,"ticker": boolean,"ticker_until": string | null,"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"locale"?: string | null,"recipients"?: number | null,"send_at"?: string,"sent_at"?: string | null,"texts": NonNullable<Json>,"ticker"?: boolean,"ticker_until"?: string | null,"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "audience"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"locale"?: string | null,"recipients"?: number | null,"send_at"?: string,"sent_at"?: string | null,"texts"?: NonNullable<Json>,"ticker"?: boolean,"ticker_until"?: string | null,"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"ip_hash": string | null,"target_id": string | null,"target_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"ip_hash"?: string | null,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"ip_hash"?: string | null,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"chat_rooms": {
                  Row: {
                    "created_at": string,"locale": string,"slow_mode_seconds": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"locale": string,"slow_mode_seconds"?: number
                  }
                  Update: {
                    "created_at"?: string,"locale"?: string,"slow_mode_seconds"?: number
                  }
                  Relationships: [
                    
                  ]
                },"consent_records": {
                  Row: {
                    "anonymous_id": string | null,"categories": NonNullable<Json>,"created_at": string,"id": string,"policy_version": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anonymous_id"?: string | null,"categories": NonNullable<Json>,"created_at"?: string,"id"?: string,"policy_version": string,"user_id"?: string | null
                  }
                  Update: {
                    "anonymous_id"?: string | null,"categories"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"policy_version"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"conversation_members": {
                  Row: {
                    "cleared_id": number,"conversation_id": string,"last_read_id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cleared_id"?: number,"conversation_id": string,"last_read_id"?: number,"user_id": string
                  }
                  Update: {
                    "cleared_id"?: number,"conversation_id"?: string,"last_read_id"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"id": string,"last_message_at": string | null,"user_a": string,"user_b": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_message_at"?: string | null,"user_a": string,"user_b": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_message_at"?: string | null,"user_a"?: string,"user_b"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_challenges": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"day": string,"game_id": string,"game_version": number,"seed": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"day": string,"game_id": string,"game_version": number,"seed": string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"day"?: string,"game_id"?: string,"game_version"?: number,"seed"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_crosswords": {
                  Row: {
                    "day": string,"locale": string,"puzzle": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"locale": string,"puzzle": string
                  }
                  Update: {
                    "day"?: string,"locale"?: string,"puzzle"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_streaks": {
                  Row: {
                    "best": number,"current": number,"game_id": string,"last_day": string | null,"last_won": string | null,"locale": string,"played": number,"spread": (number)[],"user_id": string,"won": number
                  }
                  ComputedFields: never
                  Insert: {
                    "best"?: number,"current"?: number,"game_id": string,"last_day"?: string | null,"last_won"?: string | null,"locale": string,"played"?: number,"spread"?: (number)[],"user_id": string,"won"?: number
                  }
                  Update: {
                    "best"?: number,"current"?: number,"game_id"?: string,"last_day"?: string | null,"last_won"?: string | null,"locale"?: string,"played"?: number,"spread"?: (number)[],"user_id"?: string,"won"?: number
                  }
                  Relationships: [
                    
                  ]
                },"feature_flags": {
                  Row: {
                    "enabled": boolean,"key": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "enabled"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"frame_unlocks": {
                  Row: {
                    "frame": string,"match_id": string | null,"unlocked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "frame": string,"match_id"?: string | null,"unlocked_at"?: string,"user_id": string
                  }
                  Update: {
                    "frame"?: string,"match_id"?: string | null,"unlocked_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "frame_unlocks_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"friendships": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"requested_by": string,"status": string,"user_a": string,"user_b": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"requested_by": string,"status"?: string,"user_a": string,"user_b": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"requested_by"?: string,"status"?: string,"user_a"?: string,"user_b"?: string
                  }
                  Relationships: [
                    
                  ]
                },"game_settings": {
                  Row: {
                    "beta": boolean,"enabled": boolean,"featured": boolean,"game_id": string,"hot": boolean,"is_new": boolean,"position": number | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beta"?: boolean,"enabled"?: boolean,"featured"?: boolean,"game_id": string,"hot"?: boolean,"is_new"?: boolean,"position"?: number | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "beta"?: boolean,"enabled"?: boolean,"featured"?: boolean,"game_id"?: string,"hot"?: boolean,"is_new"?: boolean,"position"?: number | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"match_participants": {
                  Row: {
                    "assisted": boolean,"bot": string | null,"match_id": string,"outcome": number | null,"placement": number | null,"rating_after": number | null,"rating_before": number | null,"score": number | null,"seat": number,"time_ms": number | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assisted"?: boolean,"bot"?: string | null,"match_id": string,"outcome"?: number | null,"placement"?: number | null,"rating_after"?: number | null,"rating_before"?: number | null,"score"?: number | null,"seat": number,"time_ms"?: number | null,"user_id"?: string | null
                  }
                  Update: {
                    "assisted"?: boolean,"bot"?: string | null,"match_id"?: string,"outcome"?: number | null,"placement"?: number | null,"rating_after"?: number | null,"rating_before"?: number | null,"score"?: number | null,"seat"?: number,"time_ms"?: number | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_participants_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "config": Json | null,"created_at": string,"duration_ms": number | null,"ended_at": string,"game_id": string,"game_version": number,"id": string,"mode": string,"pgn": string | null,"pool": string | null,"rated": boolean,"reason": string,"seed": string | null,"started_at": string,"status": string,"timer": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: Json | null,"created_at"?: string,"duration_ms"?: number | null,"ended_at": string,"game_id": string,"game_version": number,"id"?: string,"mode"?: string,"pgn"?: string | null,"pool"?: string | null,"rated": boolean,"reason": string,"seed"?: string | null,"started_at": string,"status": string,"timer"?: NonNullable<Json>
                  }
                  Update: {
                    "config"?: Json | null,"created_at"?: string,"duration_ms"?: number | null,"ended_at"?: string,"game_id"?: string,"game_version"?: number,"id"?: string,"mode"?: string,"pgn"?: string | null,"pool"?: string | null,"rated"?: boolean,"reason"?: string,"seed"?: string | null,"started_at"?: string,"status"?: string,"timer"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "body": string | null,"conversation_id": string | null,"created_at": string,"gif_id": string | null,"id": number,"room": string | null,"sender_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"gif_id"?: string | null,"id"?: never,"room"?: string | null,"sender_id": string,"status"?: string
                  }
                  Update: {
                    "body"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"gif_id"?: string | null,"id"?: never,"room"?: string | null,"sender_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_room_fkey"
      columns: ["room"]
isOneToOne: false
      referencedRelation: "chat_rooms"
      referencedColumns: ["locale"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"id": number,"read_at": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"read_at"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: never,"read_at"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"play_streaks": {
                  Row: {
                    "best": number,"current": number,"last_day": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "best"?: number,"current"?: number,"last_day"?: string | null,"user_id": string
                  }
                  Update: {
                    "best"?: number,"current"?: number,"last_day"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"player_game_stats": {
                  Row: {
                    "abandons": number,"best_score": number | null,"best_streak": number,"best_time_ms": number | null,"draws": number,"game_id": string,"last_played_at": string | null,"losses": number,"played": number,"score_total": number,"scored": number,"streak": number,"time_played_ms": number,"user_id": string,"wins": number
                  }
                  ComputedFields: never
                  Insert: {
                    "abandons"?: number,"best_score"?: number | null,"best_streak"?: number,"best_time_ms"?: number | null,"draws"?: number,"game_id": string,"last_played_at"?: string | null,"losses"?: number,"played"?: number,"score_total"?: number,"scored"?: number,"streak"?: number,"time_played_ms"?: number,"user_id": string,"wins"?: number
                  }
                  Update: {
                    "abandons"?: number,"best_score"?: number | null,"best_streak"?: number,"best_time_ms"?: number | null,"draws"?: number,"game_id"?: string,"last_played_at"?: string | null,"losses"?: number,"played"?: number,"score_total"?: number,"scored"?: number,"streak"?: number,"time_played_ms"?: number,"user_id"?: string,"wins"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_frame": string | null,"avatar_kind": string,"avatar_path": string | null,"avatar_preset": string | null,"bio": string | null,"country": string | null,"created_at": string,"id": string,"is_guest": boolean,"level": number,"nickname": string | null,"nickname_changed_at": string | null,"updated_at": string,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_frame"?: string | null,"avatar_kind"?: string,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: string | null,"country"?: string | null,"created_at"?: string,"id": string,"is_guest"?: boolean,"level"?: number,"nickname"?: string | null,"nickname_changed_at"?: string | null,"updated_at"?: string,"xp"?: number
                  }
                  Update: {
                    "avatar_frame"?: string | null,"avatar_kind"?: string,"avatar_path"?: string | null,"avatar_preset"?: string | null,"bio"?: string | null,"country"?: string | null,"created_at"?: string,"id"?: string,"is_guest"?: boolean,"level"?: number,"nickname"?: string | null,"nickname_changed_at"?: string | null,"updated_at"?: string,"xp"?: number
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"failures": number,"id": string,"last_sent_at": string | null,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"failures"?: number,"id"?: string,"last_sent_at"?: string | null,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"failures"?: number,"id"?: string,"last_sent_at"?: string | null,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rating_history": {
                  Row: {
                    "created_at": string,"game_id": string,"id": number,"match_id": string,"pool": string,"rating": number,"rd": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_id": string,"id"?: never,"match_id": string,"pool": string,"rating": number,"rd": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"game_id"?: string,"id"?: never,"match_id"?: string,"pool"?: string,"rating"?: number,"rd"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rating_history_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"ratings": {
                  Row: {
                    "created_at": string,"game_id": string,"games": number,"pool": string,"rating": number,"rd": number,"updated_at": string,"user_id": string,"volatility": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"game_id": string,"games"?: number,"pool": string,"rating"?: number,"rd"?: number,"updated_at"?: string,"user_id": string,"volatility"?: number
                  }
                  Update: {
                    "created_at"?: string,"game_id"?: string,"games"?: number,"pool"?: string,"rating"?: number,"rd"?: number,"updated_at"?: string,"user_id"?: string,"volatility"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"reason": string,"reporter_id": string | null,"resolved_at": string | null,"resolved_by": string | null,"snapshot": NonNullable<Json>,"status": string,"target_id": string,"target_type": string,"target_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"reason": string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: string,"target_id": string,"target_type": string,"target_user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: string,"target_id"?: string,"target_type"?: string,"target_user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"room_members": {
                  Row: {
                    "gone_at": string | null,"joined_at": string,"last_seen_at": string,"ready": boolean,"role": string,"room_id": string,"seat": number | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gone_at"?: string | null,"joined_at"?: string,"last_seen_at"?: string,"ready"?: boolean,"role": string,"room_id": string,"seat"?: number | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "gone_at"?: string | null,"joined_at"?: string,"last_seen_at"?: string,"ready"?: boolean,"role"?: string,"room_id"?: string,"seat"?: number | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "room_members_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"room_messages": {
                  Row: {
                    "body": string,"created_at": string,"hidden": boolean,"id": number,"nickname": string,"room_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"hidden"?: boolean,"id"?: never,"nickname": string,"room_id": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"hidden"?: boolean,"id"?: never,"nickname"?: string,"room_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "room_messages_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "allow_spectators": boolean,"bot_seats": (number)[],"code": string,"created_at": string,"game_id": string,"game_version": number,"host_id": string | null,"id": string,"last_active_at": string,"locked": boolean,"players": number,"rated": Json | null,"settings": NonNullable<Json>,"status": string,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_spectators"?: boolean,"bot_seats"?: (number)[],"code": string,"created_at"?: string,"game_id": string,"game_version": number,"host_id"?: string | null,"id"?: string,"last_active_at"?: string,"locked"?: boolean,"players": number,"rated"?: Json | null,"settings"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "allow_spectators"?: boolean,"bot_seats"?: (number)[],"code"?: string,"created_at"?: string,"game_id"?: string,"game_version"?: number,"host_id"?: string | null,"id"?: string,"last_active_at"?: string,"locked"?: boolean,"players"?: number,"rated"?: Json | null,"settings"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sanctions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"ends_at": string | null,"id": string,"kind": string,"note": string | null,"reason": string,"report_id": string | null,"revoked_at": string | null,"revoked_by": string | null,"starts_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"id"?: string,"kind": string,"note"?: string | null,"reason": string,"report_id"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"starts_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"ends_at"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"reason"?: string,"report_id"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"starts_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sanctions_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "reports"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_settings": {
                  Row: {
                    "birth_year": number | null,"created_at": string,"haptics": boolean,"locale": string | null,"notification_prefs": NonNullable<Json>,"privacy_invites": string,"privacy_messages": string,"reduced_motion": string,"show_in_leaderboards": boolean,"show_online_to": string,"sound_effects": number,"sound_master": number,"sound_music": number,"theme": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_year"?: number | null,"created_at"?: string,"haptics"?: boolean,"locale"?: string | null,"notification_prefs"?: NonNullable<Json>,"privacy_invites"?: string,"privacy_messages"?: string,"reduced_motion"?: string,"show_in_leaderboards"?: boolean,"show_online_to"?: string,"sound_effects"?: number,"sound_master"?: number,"sound_music"?: number,"theme"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "birth_year"?: number | null,"created_at"?: string,"haptics"?: boolean,"locale"?: string | null,"notification_prefs"?: NonNullable<Json>,"privacy_invites"?: string,"privacy_messages"?: string,"reduced_motion"?: string,"show_in_leaderboards"?: boolean,"show_online_to"?: string,"sound_effects"?: number,"sound_master"?: number,"sound_music"?: number,"theme"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"words_of_the_day": {
                  Row: {
                    "day": string,"locale": string,"meaning": string | null,"word": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"locale": string,"meaning"?: string | null,"word": string
                  }
                  Update: {
                    "day"?: string,"locale"?: string,"meaning"?: string | null,"word"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "player_stats": {
                  Row: {
                    "favorite_game": string | null,"games_tried": number | null,"matches": number | null,"time_played_ms": number | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "account_deletion_date":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"achievement_figures":
{ Args: { "p_user": string }; Returns: Json
                           },
"achievements_unlock":
{ Args: { "p_match": string,"p_unlocks": Json,"p_user": string }; Returns: number
                           },
"add_friend":
{ Args: { "p_user": string }; Returns: string
                           },
"arena_entry":
{ Args: { "p_game"?: string }; Returns: Json
                           },
"arena_life_record":
{ Args: { "p_game": string,"p_life": Json,"p_version": number }; Returns: string
                           },
"avatar_upload_allowed":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"block_user":
{ Args: { "p_user": string }; Returns: undefined
                           },
"blocked_with":
{ Args: { "p_other": string }; Returns: boolean
                           },
"can_use_room_channel":
{ Args: { "p_topic": string }; Returns: boolean
                           },
"cancel_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"cancel_rated_search":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"chat_history":
{ Args: { "p_before"?: number,"p_limit"?: number,"p_room": unknown }; Returns: Json
                           },
"check_nickname":
{ Args: { "p_nickname": string }; Returns: string
                           },
"claim_host":
{ Args: { "p_from"?: string,"p_room": string }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"close_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"complete_profile":
{ Args: { "p_birth_month"?: number,"p_birth_year"?: number,"p_nickname"?: string }; Returns: string
                           },
"create_room":
{ Args: { "p_allow_spectators"?: boolean,"p_bot_seats"?: (number)[],"p_game_id": string,"p_game_version": number,"p_players": number,"p_settings"?: Json,"p_visibility"?: string }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"crossword_of_the_day":
{ Args: { "p_locale": string }; Returns: Json
                           },
"daily_challenge":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"daily_streak":
{ Args: { "p_game": string,"p_locale": string }; Returns: Json
                           },
"daily_submit":
{ Args: { "p_day": string,"p_entry": Json,"p_match": string,"p_user": string }; Returns: Json
                           },
"delete_chat_message":
{ Args: { "p_message": number }; Returns: undefined
                           },
"delete_direct_message":
{ Args: { "p_message": number }; Returns: undefined
                           },
"delete_push_subscription":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"delete_room_message":
{ Args: { "p_message": number }; Returns: undefined
                           },
"direct_thread":
{ Args: { "p_before"?: number,"p_limit"?: number,"p_user": string }; Returns: Json
                           },
"direct_typing":
{ Args: { "p_user": string }; Returns: undefined
                           },
"due_account_deletions":
{ Args: { "p_limit"?: number }; Returns: string[]
                           },
"due_rated_games":
{ Args: { "p_limit": number }; Returns: string[]
                           },
"finish_daily_crossword":
{ Args: { "p_locale": string,"p_ms": number,"p_puzzle": string,"p_solved": boolean }; Returns: Json
                           },
"finish_daily_word":
{ Args: { "p_guesses": (string)[],"p_locale": string }; Returns: Json
                           },
"finish_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"has_role":
{ Args: { "p_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"invite_to_room":
{ Args: { "p_room": string,"p_user": string }; Returns: string
                           },
"is_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_room_member":
{ Args: { "p_room": string }; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_room":
{ Args: { "p_code": string,"p_spectate"?: boolean }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"kick_member":
{ Args: { "p_member": string,"p_room": string }; Returns: undefined
                           },
"leaderboard":
{ Args: { "p_board": string,"p_limit"?: number,"p_period"?: string }; Returns: Json
                           },
"leaderboard_entries_export":
{ Args: { "p_user": string }; Returns: {
              "achieved_at": string,"board": string,"match_id": string,"period": string,"value": number
            }[]
                           },
"leaderboard_submit":
{ Args: { "p_entries": Json,"p_match": string,"p_user": string }; Returns: Json
                           },
"leave_presence":
{ Args: { "p_tab": string }; Returns: undefined
                           },
"leave_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"lock_room":
{ Args: { "p_locked": boolean,"p_room": string }; Returns: undefined
                           },
"match_record":
{ Args: { "p_match": string }; Returns: Json
                           },
"match_rewards":
{ Args: { "p_match": string,"p_user": string }; Returns: Json
                           },
"merge_guest":
{ Args: { "p_guest": string,"p_target": string }; Returns: undefined
                           },
"my_conversations":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_friends":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_notifications":
{ Args: { "p_before"?: number,"p_limit"?: number }; Returns: Json
                           },
"note_activity":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"note_gifs":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"play_load":
{ Args: { "p_play": string }; Returns: Json
                           },
"play_record":
{ Args: { "p_play": string,"p_result": Json }; Returns: string
                           },
"player_history":
{ Args: { "p_limit"?: number,"p_user": string }; Returns: Json
                           },
"presence_of":
{ Args: { "p_users": (string)[] }; Returns: Json
                           },
"profile_relation":
{ Args: { "p_user": string }; Returns: Json
                           },
"public_rooms":
{ Args: { "p_game_id"?: string }; Returns: {
              "bots": number,"code": string,"created_at": string,"game_id": string,"host_nickname": string,"people": number,"players": number,"status": string
            }[]
                           },
"purge_account":
{ Args: { "p_user": string }; Returns: undefined
                           },
"push_load":
{ Args: { "p_notification": number }; Returns: Json
                           },
"push_record":
{ Args: { "p_results": Json }; Returns: undefined
                           },
"quick_match":
{ Args: { "p_game_id": string,"p_game_version": number,"p_players": number,"p_settings"?: Json }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"rated_action":
{ Args: { "p_action": Json,"p_room": string }; Returns: undefined
                           },
"rated_game_load":
{ Args: { "p_game": string,"p_room": string,"p_seed": string }; Returns: Json
                           },
"rated_game_record":
{ Args: { "p_game": string,"p_result": Json }; Returns: string
                           },
"rated_search":
{ Args: { "p_game_id": string,"p_game_version": number,"p_pool"?: string,"p_timer": number }; Returns: Json
                           },
"read_direct_messages":
{ Args: { "p_user": string }; Returns: number
                           },
"read_notifications":
{ Args: { "p_ids"?: (number)[] }; Returns: number
                           },
"remove_friend":
{ Args: { "p_user": string }; Returns: undefined
                           },
"reopen_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"report":
{ Args: { "p_details"?: string,"p_reason": string,"p_target": string,"p_type": string }; Returns: string
                           },
"report_presence":
{ Args: { "p_game"?: string,"p_status": string,"p_tab": string }; Returns: number
                           },
"request_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"resolve_reports":
{ Args: { "p_outcome": string,"p_target": string,"p_type": string }; Returns: number
                           },
"revoke_sanction":
{ Args: { "p_sanction": string }; Returns: undefined
                           },
"room_goodbye":
{ Args: { "p_room": string }; Returns: undefined
                           },
"room_heartbeat":
{ Args: { "p_room": string }; Returns: undefined
                           },
"room_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"room_relay":
{ Args: { "p_message": Json,"p_room": string }; Returns: undefined
                           },
"room_report_load":
{ Args: { "p_room": string,"p_seed": string,"p_user": string }; Returns: Json
                           },
"room_report_record":
{ Args: { "p_report": Json,"p_seed": string,"p_user": string }; Returns: Json
                           },
"sanction_player":
{ Args: { "p_kind": string,"p_minutes"?: number,"p_note"?: string,"p_reason": string,"p_report"?: string,"p_user": string }; Returns: string
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"send_chat_message":
{ Args: { "p_body"?: string,"p_gif"?: string,"p_room": unknown }; Returns: Json
                           },
"send_direct_message":
{ Args: { "p_body"?: string,"p_gif"?: string,"p_user": string }; Returns: Json
                           },
"send_room_message":
{ Args: { "p_body": string,"p_room": string }; Returns: {
              "body": string,
"created_at": string,
"hidden": boolean,
"id": number,
"nickname": string,
"room_id": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "room_messages"
        isOneToOne: true
        isSetofReturn: false
      } },
"server_time":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"set_achievement_pins":
{ Args: { "p_achievements": (string)[] }; Returns: undefined
                           },
"set_avatar_frame":
{ Args: { "p_frame"?: string }; Returns: undefined
                           },
"set_guest_profile":
{ Args: { "p_nickname": string }; Returns: string
                           },
"set_notification_pref":
{ Args: { "p_channel": string,"p_on": boolean,"p_type": string }; Returns: undefined
                           },
"set_ready":
{ Args: { "p_ready": boolean,"p_room": string }; Returns: undefined
                           },
"set_room_rated":
{ Args: { "p_rated": boolean,"p_room": string }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_slow_mode":
{ Args: { "p_room": unknown,"p_seconds": number }; Returns: undefined
                           },
"set_user_role":
{ Args: { "p_granted": boolean,"p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: undefined
                           },
"staff_announcements":
{ Args: Record<PropertyKey, never>; Returns: {
              "audience": string,
"created_at": string,
"created_by": string | null,
"id": string,
"locale": string | null,
"recipients": number | null,
"send_at": string,
"sent_at": string | null,
"texts": NonNullable<Json>,
"ticker": boolean,
"ticker_until": string | null,
"updated_at": string,
"url": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "announcements"
        isOneToOne: false
        isSetofReturn: true
      } },
"staff_annul_match":
{ Args: { "p_match": string }; Returns: undefined
                           },
"staff_board":
{ Args: { "p_board": string,"p_period"?: string,"p_user"?: string }; Returns: {
              "achieved_at": string,"match_id": string,"nickname": string,"shown": boolean,"user_id": string,"value": number
            }[]
                           },
"staff_boards":
{ Args: Record<PropertyKey, never>; Returns: {
              "game_id": string,"id": string,"lower_is_better": boolean
            }[]
                           },
"staff_cancel_deletion":
{ Args: { "p_user": string }; Returns: undefined
                           },
"staff_close_room":
{ Args: { "p_room": string }; Returns: undefined
                           },
"staff_crosswords":
{ Args: { "p_locale"?: string }; Returns: Json
                           },
"staff_daily_schedule":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"staff_dashboard":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"staff_decide_match":
{ Args: { "p_accept": boolean,"p_match": string }; Returns: undefined
                           },
"staff_delete_account":
{ Args: { "p_user": string }; Returns: string
                           },
"staff_find_players":
{ Args: { "p_account"?: string,"p_offset"?: number,"p_query"?: string,"p_role"?: string,"p_sanction"?: string }; Returns: {
              "avatar_kind": string,"avatar_path": string,"avatar_preset": string,"created_at": string,"email": string,"guest": boolean,"id": string,"nickname": string,"roles": (string)[],"sanction": string
            }[]
                           },
"staff_game_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "game_id": string,"in_review": number,"matches_all": number,"matches_day": number,"matches_week": number,"open_rooms": number,"players_week": number
            }[]
                           },
"staff_live_rooms":
{ Args: { "p_game"?: string }; Returns: {
              "code": string,"created_at": string,"game_id": string,"host_id": string,"host_nickname": string,"id": string,"last_active_at": string,"players": number,"rated": boolean,"seats": number,"spectators": number,"status": string,"visibility": string
            }[]
                           },
"staff_match":
{ Args: { "p_match": string }; Returns: Json
                           },
"staff_muted_players":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_by": string,"created_by_nickname": string,"ends_at": string,"nickname": string,"note": string,"reason": string,"sanction_id": string,"starts_at": string,"user_id": string
            }[]
                           },
"staff_player":
{ Args: { "p_user": string }; Returns: Json
                           },
"staff_ratings":
{ Args: { "p_user": string }; Returns: {
              "game_id": string,"games": number,"pool": string,"rating": number,"rd": number
            }[]
                           },
"staff_remove_announcement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"staff_remove_board_entry":
{ Args: { "p_board": string,"p_period": string,"p_user": string }; Returns: undefined
                           },
"staff_report_context":
{ Args: { "p_target": string,"p_type": string }; Returns: Json
                           },
"staff_report_queue":
{ Args: { "p_type"?: string }; Returns: {
              "first_at": string,"held": boolean,"last_at": string,"reports": Json,"snapshot": Json,"target_id": string,"target_nickname": string,"target_type": string,"target_user_id": string
            }[]
                           },
"staff_reset_player_boards":
{ Args: { "p_game": string,"p_user": string }; Returns: number
                           },
"staff_reset_profile":
{ Args: { "p_field": string,"p_user": string }; Returns: undefined
                           },
"staff_reset_rating":
{ Args: { "p_game": string,"p_pool": string,"p_user": string }; Returns: undefined
                           },
"staff_review_matches":
{ Args: { "p_game"?: string }; Returns: Json
                           },
"staff_save_announcement":
{ Args: { "p_audience": string,"p_id"?: string,"p_locale"?: string,"p_send_at"?: string,"p_texts": Json,"p_ticker": boolean,"p_ticker_until"?: string,"p_url"?: string }; Returns: string
                           },
"staff_search_messages":
{ Args: { "p_before"?: number,"p_query"?: string,"p_room"?: unknown,"p_scope": string,"p_sender"?: string }; Returns: {
              "body": string,"created_at": string,"gif_id": string,"id": number,"kind": string,"lobby_code": string,"lobby_game": string,"lobby_id": string,"nickname": string,"room": string,"sender_id": string,"status": string
            }[]
                           },
"staff_set_crossword":
{ Args: { "p_day": string,"p_locale": string,"p_puzzle": string }; Returns: undefined
                           },
"staff_set_daily":
{ Args: { "p_day": string,"p_position"?: number }; Returns: undefined
                           },
"staff_set_flag":
{ Args: { "p_enabled": boolean,"p_key": string }; Returns: undefined
                           },
"staff_set_game":
{ Args: { "p_beta": boolean,"p_enabled": boolean,"p_featured": boolean,"p_game": string,"p_hot": boolean,"p_new": boolean,"p_position"?: number }; Returns: undefined
                           },
"staff_set_word":
{ Args: { "p_day": string,"p_locale": string,"p_meaning"?: string,"p_word"?: string }; Returns: undefined
                           },
"staff_usage":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"staff_words":
{ Args: { "p_locale"?: string }; Returns: {
              "day": string,
"locale": string,
"meaning": string | null,
"word": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "words_of_the_day"
        isOneToOne: false
        isSetofReturn: true
      } },
"start_daily":
{ Args: { "p_game_version": number }; Returns: Json
                           },
"start_play":
{ Args: { "p_game_id": string,"p_game_version": number }; Returns: Json
                           },
"start_room":
{ Args: { "p_room": string }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"table_entry":
{ Args: { "p_match": string,"p_room": string }; Returns: Json
                           },
"table_match_load":
{ Args: { "p_match": string,"p_room": string }; Returns: Json
                           },
"table_match_of":
{ Args: { "p_seed": string,"p_user": string }; Returns: string
                           },
"table_match_record":
{ Args: { "p_match": Json,"p_room": string,"p_seed": string }; Returns: string
                           },
"take_gif_search":
{ Args: { "p_remote": boolean,"p_user": string }; Returns: string
                           },
"take_rate_limit":
{ Args: { "p_capacity": number,"p_key": string,"p_refill_per_second": number }; Returns: boolean
                           },
"transfer_host":
{ Args: { "p_member": string,"p_room": string }; Returns: undefined
                           },
"unblock_user":
{ Args: { "p_user": string }; Returns: undefined
                           },
"update_room":
{ Args: { "p_allow_spectators": boolean,"p_bot_seats": (number)[],"p_players": number,"p_room": string,"p_settings": Json,"p_visibility": string }; Returns: {
              "allow_spectators": boolean,
"bot_seats": (number)[],
"code": string,
"created_at": string,
"game_id": string,
"game_version": number,
"host_id": string | null,
"id": string,
"last_active_at": string,
"locked": boolean,
"players": number,
"rated": Json | null,
"settings": NonNullable<Json>,
"status": string,
"updated_at": string,
"visibility": string
            }
                          SetofOptions: {
        from: "*"
        to: "rooms"
        isOneToOne: true
        isSetofReturn: false
      } },
"word_of_the_day":
{ Args: { "p_locale": string }; Returns: Json
                           },
"xp_events_export":
{ Args: { "p_user": string }; Returns: {
              "amount": number,"created_at": string,"day": string,"game_id": string,"match_id": string,"reason": string
            }[]
                           }
          }
          Enums: {
            "app_role": "moderator"|"admin"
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
            "app_role": ["moderator", "admin"]
          }
        }
} as const
