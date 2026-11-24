export type DeliveryFile={id:string;version:number;filename:string;bytes:number;sha256:string;created_at:string;download_allowed:boolean};
export type DeliveryEvent={id:string;revision:number;assignment_id:string;action:string;file_id:string|null;note:string;created_at:string};
export type DeliveryHistory={project_id:string;mode:'owner'|'va'|'client'|'freelancer';revision:number;assignment_id:string|null;work_authorized:boolean;payment_executed:false;payout_executed:false;verification:{id:string;current:boolean;action:string}|null;files:DeliveryFile[];events:DeliveryEvent[]};
