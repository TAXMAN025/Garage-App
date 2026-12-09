import { notFound } from 'next/navigation';
import { allJobs } from '@/lib/mocks/data';
import { JobDetailView } from './JobDetailView';

export function generateStaticParams() {
  return allJobs.map((j) => ({ jobId: j.id }));
}

export default async function JobDetailPage({ params }: PageProps<'/live-ops/[jobId]'>) {
  const { jobId } = await params;
  const job = allJobs.find((j) => j.id === jobId);
  if (!job) notFound();
  return <JobDetailView job={job} />;
}
