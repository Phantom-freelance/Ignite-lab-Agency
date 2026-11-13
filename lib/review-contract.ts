export interface Evidence {claim:string;reference:string}
export interface Employee {id:string;display_name:string|null;active:boolean;verified:boolean;skills:string[];evidence:Evidence[];weekly_hours:number;available_until:string|null;version:number;ready_for_representation:boolean}
export interface Draft {id:string;version:number;origin:'human'|'worker';actor_profile_id:string|null;created_at:string;employee_snapshot:Employee|null;draft:{text:string}}
export interface Review {id:string;draft_id:string;sequence:number;state:string;note:string;actor_profile_id:string;created_at:string}
export interface DraftHistory {record_version:number;drafts:Draft[];reviews:Review[];state:string;review_sequence:number}
