import { useMemo } from 'react';
import { Network } from 'lucide-react';
import { useOrgChart } from '@/hooks/queries/employee/useOrgChart';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { FormField } from '@/components/common/form-field';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { buildOrgTree, findOrgPath } from '../services/orgChart.service';
import { OrgChartCanvas } from '../components/OrgChartCanvas';
import { useListValue } from '@/hooks/store/useListValue';

/** Horilla Organization Chart: pick a reporting manager, see who reports to them (and further down), search a person. */
export default function OrgChartPage() {
  useDocumentTitle('Organization Chart');
  const { data, isLoading, error } = useOrgChart();
  const [picked, setPicked] = useListValue<string>('employee.org-chart', 'picked', '');
  const [searchText, setSearchText] = useListValue<string>('employee.org-chart', 'search', '');
  const query = useDebounce(searchText, 300);

  // Start at the top of the company: a manager who reports to nobody (falls back to the first manager).
  const topId = useMemo(() => {
    const noManager = new Set(data?.members.filter((member) => member.reporting_manager_id === null).map((member) => member.id));
    return data?.managers.find((manager) => noManager.has(manager.id))?.id ?? data?.managers[0]?.id;
  }, [data]);
  const managerId = picked || String(topId ?? '');
  const pickedRoot = useMemo(() => (data && managerId ? buildOrgTree(data.members, Number(managerId)) : null), [data, managerId]);
  const top = useMemo(() => (data && topId ? buildOrgTree(data.members, topId) : null), [data, topId]);
  // Search the selected manager's team first; if the person isn't there, search the whole company.
  const { root, search } = useMemo(() => {
    const inPicked = pickedRoot ? findOrgPath(pickedRoot, query) : null;
    if (inPicked || !query.trim() || !top) return { root: pickedRoot, search: inPicked };
    const inTop = findOrgPath(top, query);
    return inTop ? { root: top, search: inTop } : { root: pickedRoot, search: null };
  }, [pickedRoot, top, query]);
  const options = useMemo(() => (data?.managers ?? []).map((match) => ({ value: String(match.id), label: match.name })), [data]);

  let body;
  if (isLoading) body = <PageLoader />;
  else if (error) body = <EmptyState title="Could not load the organization chart" icon={Network}>{error.message}</EmptyState>;
  else if (!root) body = <EmptyState title="No reporting managers yet" icon={Network}>Set a reporting manager on an employee's work information to build the chart.</EmptyState>;
  else body = <OrgChartCanvas key={root.member.id} root={root} search={search} notice={query.trim() && !search ? `No employee named “${query.trim()}” in the organization chart.` : undefined} />;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Organization Chart</h1>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm font-semibold whitespace-nowrap">Reporting Managers :</span>
            <FormField type="select" compact name="org-manager" aria-label="Reporting manager" className="w-[160px]"
              value={managerId} onChange={(value) => { setPicked(value); setSearchText(''); }} options={options} placeholder="Select manager..." />
          </div>
        </div>
        <FormField type="search" name="search" value={searchText} onChange={setSearchText} placeholder="Search" />
      </div>
      {body}
    </div>
  );
}
