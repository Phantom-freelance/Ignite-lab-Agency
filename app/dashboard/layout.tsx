import type { ReactNode } from 'react';
import { CoreShell } from '@/components/core/workspace';
export default function Layout({children}:{children:ReactNode}) { return <CoreShell>{children}</CoreShell>; }
