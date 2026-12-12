import type {Page} from './core-http';
export interface InAppNotification {id:string;record_id:string;kind:'reply'|'follow_up'|'upwork_reply';title:string;client_name:string;inbound_revision:number;due_at:string;created_at:string;read_at:string|null;version:number}
export interface NotificationPage extends Page<InAppNotification> {unread:number;external_delivery:'unavailable'}
export interface NotificationJob {id:string;record_id:string;conversation_id:string|null;source_event_id:string|null;kind:'reply'|'follow_up'|'upwork_reply';state:'queued'|'leased'|'published'|'cancelled'|'dead_letter';version:number;inbound_revision:number;run_at:string;available_at:string;attempts:number;total_attempts:number;replay_count:number;last_error:string|null;published_count:number;created_at:string;finished_at:string|null}
export interface NotificationJobEvent {id:string;organization_id:string;job_id:string;event_type:string;actor:string;details:{note?:string;error?:string;count?:number;channel?:string};created_at:string}
export interface NotificationJobHistory {job:NotificationJob;events:Page<NotificationJobEvent>}
