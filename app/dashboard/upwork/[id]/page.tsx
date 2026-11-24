import { UpworkProposal } from '@/components/core/upwork-proposal';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UpworkProposal record={id}/>;
}
