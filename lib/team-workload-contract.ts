import type {Workload,WorkloadItem,WorkloadBucket} from './workload-contract';
export type TeamCounts=Record<WorkloadBucket|'stale_routing',number>;
export type TeamGroup={key:string;label:string;kind:'va'|'unassigned'|'stale';profile_id:string|null;counts:TeamCounts};
export type TeamWorkload=Omit<Workload,'scope'|'bucket'|'can_view_team'|'counts'|'items'>&{group:string;selection_label:string;counts:TeamCounts;selected_counts:TeamCounts;groups:{items:TeamGroup[];total:number;page:number;limit:number};items:(WorkloadItem&{conversation_bound:boolean;stale_routing:boolean})[]};
