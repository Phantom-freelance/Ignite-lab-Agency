import {ProjectDetail} from '@/components/core/projects';
export default async function Page({params}:{params:Promise<{id:string}>}) { return <ProjectDetail projectId={(await params).id}/>; }
