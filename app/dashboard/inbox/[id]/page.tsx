import {WebsiteSubmission} from '@/components/core/inbox';
export default async function Submission({params}:{params:Promise<{id:string}>}){const {id}=await params;return <WebsiteSubmission submissionId={id}/>;}
