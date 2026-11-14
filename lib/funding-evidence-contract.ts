import type {FundingReport,FundingReview,FundingReceipt} from './funding-contract';
export type FundingClaim={version:number;correction_id:string|null;amount_text:string;amount_minor:string;currency:string;currency_exponent:number;note:string;evidence_reference:string;quote_comparison:string};
export type FundingCorrection={id:string;version:number;amount_text:string;amount_minor:string;currency:string;currency_exponent:number;note:string;evidence_reference:string;actor_profile_id:string;created_at:string};
export type FundingHold={id:string;version:number;claim_version:number;state:'held'|'cleared';note:string;evidence_reference:string;actor_profile_id:string;created_at:string};
export type FundingEvidenceEvent={id:string;action:'report'|'review'|'correction'|'hold';actor_profile_id:string;created_at:string;claim_version:number;hold_version:number;correction:FundingCorrection|null;hold:FundingHold|null;review:(FundingReview&{claim_version:number;hold_version:number})|null};
export type FundingEvidence={report:FundingReport;current_claim:FundingClaim;hold_version:number;held:boolean;latest_hold:FundingHold|null;items:FundingEvidenceEvent[];total:number;page:number;limit:number};
export type FundingEvidenceReceipt=Omit<FundingReceipt,'action'>&{action:'review'|'correction'|'hold';claim_version:number;hold_version:number;correction_id:string|null;hold_id:string|null};
