import PageHeader from '@/components/PageHeader';
import { TrainingLoadMap } from '@/components/TrainingLoadMap';
import { useTrainingLoad } from '@/hooks/useTrainingLoad';

export default function TrainingLoad() {
  const { data: loads, isLoading } = useTrainingLoad();

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Training Load" subtitle="Acute vs chronic load analysis per muscle group" />

      {isLoading ? (
        <div className="text-muted-foreground text-sm py-12">Loading…</div>
      ) : (
        <TrainingLoadMap loads={loads} showDetails={true} />
      )}
    </div>
  );
}
