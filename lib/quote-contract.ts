export type Quote = {
 id:string;version:number;scope:string;terms:string;currency:'AUD'|'USD'|'EUR'|'GBP';amount:string;amount_minor:string;
 state:'draft'|'offered'|'stale'|'superseded'|'withdrawn'|'accepted';created_at:string;offered_at:string|null;withdrawn_at:string|null;accepted_at:string|null;acceptance_id:string|null;can_accept:boolean;
 approval:{note:string;evidence_url:string;actor_profile_id:string}|null;
};
export type QuoteHistory={items:Quote[];total:number;page:number;limit:number;revision:number;record_version:number;conversation_version:number;can_prepare:boolean;accepted_quote_id:string|null;payment:'unavailable';project_conversion:'unavailable'};
export type QuoteReceipt={event_id:string;revision:number;quote_id:string;quote_version:number;action:'draft'|'offer'|'withdraw'|'accept';created_at:string};
