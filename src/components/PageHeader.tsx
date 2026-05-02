import { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Props {
  title: string;
  subtitle?: string;
  back?: string;
  right?: ReactNode;
}

export default function PageHeader({ title, subtitle, back, right }: Props) {
  return (
    <header className="px-5 pt-6 pb-3 flex items-end justify-between gap-3 safe-top">
      <div className="flex items-center gap-2 min-w-0">
        {back && (
          <Link to={back} className="p-2 -ml-2 rounded-full hover:bg-muted">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="min-w-0">
          {subtitle && <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{subtitle}</div>}
          <h1 className="text-2xl font-bold leading-tight truncate">{title}</h1>
        </div>
      </div>
      {right}
    </header>
  );
}
