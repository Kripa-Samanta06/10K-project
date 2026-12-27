import { OnlineTestRunner } from '@/components/OnlineTestRunner';

export default async function StudentTestRunnerPage({
  params
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  return <OnlineTestRunner testId={testId} />;
}
