import { RequestDetail } from '@/components/core/workspace';
export default async function Page({params}:{params:Promise<{id:string}>}) { return <RequestDetail recordId={(await params).id}/>; }
