export interface Participant {id:string;name:string}
export interface ConversationAttention {record_id:string;client_name:string;va_name:string|null;assigned_to_me:boolean;attention_required:boolean;follow_up_at:string|null;last_reply_at:string|null;conversation_version:number;inbound_revision:number}
export interface Conversation {id:string;control:'awaiting_reply'|'human_control';inbound_revision:number;version:number;client_name:string;va_name:string|null}
export interface ConversationStaff {client_profile_id:string;assigned_va:string|null;attention_required:boolean;acknowledged_revision:number;follow_up_at:string|null}
export interface ConversationMessage {id:string;sequence:number;source:'portal'|'manual';body:string;received_at:string;evidence:{reference:string|null;actor_profile_id:string;source_message_id:string}|null}
export interface ConversationEvent {id:string;version:number;event_type:string;actor_profile_id:string;created_at:string;details:{note?:string;assigned_va?:string|null;follow_up_at?:string|null}}
export interface ConversationHistory {record_version:number;conversation:Conversation|null;staff:ConversationStaff|null;messages:ConversationMessage[];total:number;page:number;limit:number;events:ConversationEvent[]}
