export type StreamKind = "project" | "activity";
export type StreamStatus = "active" | "paused" | "archived";
export type HandoffStatus = "open" | "done" | "dismissed";
export type IdeaStatus = "inbox" | "promoted" | "archived";

export type Database = {
  public: {
    Tables: {
      streams: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          kind: StreamKind;
          color: string;
          status: StreamStatus;
          description: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          kind: StreamKind;
          color?: string;
          status?: StreamStatus;
          description?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          kind?: StreamKind;
          color?: string;
          status?: StreamStatus;
          description?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      handoff_items: {
        Row: {
          id: string;
          user_id: string;
          stream_id: string | null;
          content: string;
          status: HandoffStatus;
          origin_date: string;
          resolved_at: string | null;
          resolved_date: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          content: string;
          status?: HandoffStatus;
          origin_date: string;
          resolved_at?: string | null;
          resolved_date?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          content?: string;
          status?: HandoffStatus;
          origin_date?: string;
          resolved_at?: string | null;
          resolved_date?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "handoff_items_stream_id_fkey";
            columns: ["stream_id"];
            isOneToOne: false;
            referencedRelation: "streams";
            referencedColumns: ["id"];
          },
        ];
      };
      ideas: {
        Row: {
          id: string;
          user_id: string;
          stream_id: string | null;
          content: string;
          status: IdeaStatus;
          promoted_handoff_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          content: string;
          status?: IdeaStatus;
          promoted_handoff_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          content?: string;
          status?: IdeaStatus;
          promoted_handoff_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ideas_stream_id_fkey";
            columns: ["stream_id"];
            isOneToOne: false;
            referencedRelation: "streams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ideas_promoted_handoff_id_fkey";
            columns: ["promoted_handoff_id"];
            isOneToOne: false;
            referencedRelation: "handoff_items";
            referencedColumns: ["id"];
          },
        ];
      };
      diary_entries: {
        Row: {
          id: string;
          user_id: string;
          stream_id: string | null;
          entry_date: string;
          content: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          entry_date: string;
          content: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          entry_date?: string;
          content?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "diary_entries_stream_id_fkey";
            columns: ["stream_id"];
            isOneToOne: false;
            referencedRelation: "streams";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_events: {
        Row: {
          id: string;
          user_id: string;
          stream_id: string | null;
          title: string;
          notes: string | null;
          event_date: string;
          all_day: boolean;
          start_time: string | null;
          end_time: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          title: string;
          notes?: string | null;
          event_date: string;
          all_day?: boolean;
          start_time?: string | null;
          end_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          stream_id?: string | null;
          title?: string;
          notes?: string | null;
          event_date?: string;
          all_day?: boolean;
          start_time?: string | null;
          end_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_events_stream_id_fkey";
            columns: ["stream_id"];
            isOneToOne: false;
            referencedRelation: "streams";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      promote_idea_to_handoff: {
        Args: {
          p_idea_id: string;
          p_origin_date: string;
        };
        Returns: Database["public"]["Tables"]["handoff_items"]["Row"];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type StreamRow = Database["public"]["Tables"]["streams"]["Row"];
export type HandoffItemRow = Database["public"]["Tables"]["handoff_items"]["Row"];
export type IdeaRow = Database["public"]["Tables"]["ideas"]["Row"];
export type DiaryEntryRow = Database["public"]["Tables"]["diary_entries"]["Row"];
export type CalendarEventRow = Database["public"]["Tables"]["calendar_events"]["Row"];
