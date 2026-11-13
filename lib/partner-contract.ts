export type PartnerEvidence={skills:string[];portfolio_url:string;weekly_hours:number;available_until:string;review_reference:string};
export type PartnerReview={id:string;version:number;decision:'approved'|'rejected';note:string;data:PartnerEvidence|null;actor_profile_id:string;created_at:string;context_current:boolean};
export type PartnerLink={id:string;version:number;review_id:string;actor_profile_id:string;target_membership_version:number;identity_note:string;identity_reference:string;created_at:string};
export type PartnerBinding={id:string;member_profile_id:string;freelancer_id:string;name:string;member_active:boolean;membership_version:number;created_at:string;latest_link:PartnerLink};
export type PartnerEvent={id:string;sequence:number;action:'review'|'link';actor_profile_id:string;created_at:string;review:PartnerReview;link:PartnerLink|null};
export type PartnerHistory={application_id:string;latest_review:PartnerReview|null;review_version:number;link_version:number;binding:PartnerBinding|null;review_ready:boolean;identity_link_current:boolean;assignment_ready:false;blockers:string[];can_link:boolean;items:PartnerEvent[];total:number;page:number;limit:number};
export type PartnerCandidate={profile_id:string;name:string;email:string|null;membership_version:number;bound_application_id:string|null};
export type PartnerReceipt={event_id:string;action:'review'|'link';application_id:string;sequence:number;review_id:string;review_version:number;link_id:string|null;link_version:number|null;created_at:string};
