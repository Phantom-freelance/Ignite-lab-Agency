import {Suspense} from 'react';
import {NotificationJobsWorkspace} from '@/components/core/notifications';
export default function Page(){return <Suspense fallback={<p>Loading job filters…</p>}><NotificationJobsWorkspace key="jobs"/></Suspense>;}
