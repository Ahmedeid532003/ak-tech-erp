import { useEffect, useMemo, useState } from 'react';
import { brandWorkbook } from '../lib/excelBrand';
import { useNavigate } from 'react-router-dom';
import { Boxes, CheckCircle2, Hash, MapPin, PackageCheck, Pencil, Plus, Trash2, Warehouse } from 'lucide-react';
import { loadExcel } from '../lib/excel';
import { api, initialQuery, formatQty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useColumns } from '../lib/columns';
import { useConfirm, useToast } from '../lib/feedback';
import { usePagedList } from '../lib/paging';
import { FilterOption, IconAction, ListBar } from '../components/ListBar';
import { visibleWarehouses } from '../lib/warehouses';
import {
  AmountTh, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Pager, Qty, StatCard, StatGrid, Table, Td, Th,
} from '../components/ui';

type Warehouse = {
  id: string;
  code: string;
  name: string;
  location?: string | null;
  description?: string | null;
  isActive: boolean;
  itemCount?: number;
  quantity?: number;
};

type FormState = {
  code: string;
  name: string;
  location: string;
  description: string;
  isActive: boolean;
};

const emptyForm: FormState = { code: '', name: '', location: '', description: '', isActive: true };
const VIEW_KEY = 'm5azen.warehousesView';

function issues(form: FormState, items: Warehouse[], currentId?: string) {
  const errors: Partial<Record<'code' | 'name', string>> = {};
  const code = form.code.trim();
  const name = form.name.trim();
  if (!code) errors.code = 'كود المخزن مطلوب';
  else if (items.some((row) => row.id !== currentId && row.code.toLowerCase() === code.toLowerCase())) errors.code = 'الكود مستخدم لمخزن آخر';
  if (name.length < 2) errors.name = 'اسم المخزن حرفين على الأقل';
  return errors;
}

export function WarehousesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<Warehouse[]>([]);
  const [search, setSearch] = useState(initialQuery);
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [stockedOnly, setStockedOnly] = useState(false);
  const [view, setView] = useState<'table' | 'cards'>(() => (localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'table'));
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const columns = useColumns('m5azen.cols.warehouses', [
    { id: 'code', label: 'الكود' },
    { id: 'name', label: 'الاسم' },
    { id: 'location', label: 'الموقع' },
    { id: 'description', label: 'الوصف' },
    { id: 'items', label: 'الأصناف' },
    { id: 'qty', label: 'الكمية' },
    { id: 'status', label: 'الحالة' },
  ]);

  async function load() {
    setItems(visibleWarehouses(await api<Warehouse[]>('/warehouses')));
  }

  useEffect(() => {
    load().catch((err) => toast.error(err instanceof Error ? err.message : 'تعذر تحميل المخازن'));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((row) => {
      if (status === 'active' && !row.isActive) return false;
      if (status === 'inactive' && row.isActive) return false;
      if (stockedOnly && !(row.quantity || 0)) return false;
      if (!q) return true;
      return [row.code, row.name, row.location || '', row.description || ''].some((value) => value.toLowerCase().includes(q));
    });
  }, [items, search, status, stockedOnly]);

  const pager = usePagedList(filtered, `${search}:${status}:${stockedOnly}`);
  const formErrors = issues(form, items, editingId || undefined);
  const activeCount = items.filter((row) => row.isActive).length;
  const stockedCount = items.filter((row) => (row.quantity || 0) > 0).length;
  const totalQty = items.reduce((sum, row) => sum + (row.quantity || 0), 0);
  const maxQty = Math.max(1, ...items.map((row) => row.quantity || 0));

  function openStock(row: Warehouse) {
    navigate(`/stock?warehouse=${encodeURIComponent(row.id)}`);
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(row: Warehouse) {
    setEditingId(row.id);
    setForm({
      code: row.code,
      name: row.name,
      location: row.location || '',
      description: row.description || '',
      isActive: row.isActive,
    });
    setOpen(true);
  }

  async function save() {
    if (Object.keys(formErrors).length) return;
    setSaving(true);
    try {
      const body = {
        code: form.code.trim(),
        name: form.name.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        ...(editingId ? { isActive: form.isActive } : {}),
      };
      await api(editingId ? `/warehouses/${editingId}` : '/warehouses', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      toast.success(editingId ? 'تم تعديل المخزن' : 'تم إضافة المخزن');
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ المخزن');
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: Warehouse) {
    const ok = await confirm({
      title: 'حذف المخزن',
      message: `حذف ${row.name}؟ الحذف يتوقف لو المخزن فيه رصيد.`,
      confirmLabel: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/warehouses/${row.id}`, { method: 'DELETE' });
      toast.success('تم حذف المخزن');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر حذف المخزن');
    }
  }

  async function exportRows() {
    const ExcelJS = await loadExcel();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('المخازن');
    sheet.addRow(['الكود', 'الاسم', 'الموقع', 'الوصف', 'الأصناف', 'الكمية', 'الحالة']);
    filtered.forEach((row) => {
      sheet.addRow([row.code, row.name, row.location || '', row.description || '', row.itemCount || 0, row.quantity || 0, row.isActive ? 'نشط' : 'متوقف']);
    });
    await brandWorkbook(workbook);
    const buffer = await workbook.xlsx.writeBuffer();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([buffer]));
    link.download = 'warehouses.xlsx';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div>
      <PageHeader
        title="المخازن"
        actions={<Button onClick={openCreate}><Plus size={16} /> مخزن جديد</Button>}
      />

      <StatGrid>
        <StatCard label="إجمالي المخازن" value={items.length} hint="كل الفروع ونقاط التخزين" icon={Warehouse} tone="brand" active={status === 'all' && !stockedOnly} onClick={() => { setStatus('all'); setStockedOnly(false); }} />
        <StatCard label="مخازن نشطة" value={activeCount} hint={`${items.length - activeCount} متوقف`} icon={CheckCircle2} tone="emerald" active={status === 'active'} onClick={() => setStatus('active')} />
        <StatCard label="فيها رصيد" value={stockedCount} hint="اضغط لعرضها فقط" icon={PackageCheck} tone="sky" active={stockedOnly} onClick={() => setStockedOnly((value) => !value)} />
        <StatCard label="إجمالي الوحدات" value={formatQty(totalQty)} hint="مجموع الكميات في كل المخازن" icon={Boxes} tone="violet" />
      </StatGrid>

      <Card>
        <ListBar
          search={search}
          onSearch={setSearch}
          placeholder="بحث بالكود أو الاسم أو الموقع"
          view={view}
          onView={(mode) => { setView(mode); localStorage.setItem(VIEW_KEY, mode); }}
          onExport={exportRows}
          columns={columns.columns}
          onToggleColumn={columns.toggle}
          filterActive={status !== 'all' || stockedOnly}
          filter={(
            <div className="space-y-1">
              <div className="mb-2 text-xs font-bold text-muted">حالة المخزن</div>
              {([['all', 'الكل'], ['active', 'نشط'], ['inactive', 'متوقف']] as const).map(([key, label]) => (
                <FilterOption key={key} active={status === key} onClick={() => setStatus(key)}>{label}</FilterOption>
              ))}
              <label className="mt-2 flex cursor-pointer items-center gap-2 border-t border-slate-100 pt-2 text-sm">
                <input type="checkbox" checked={stockedOnly} onChange={(event) => setStockedOnly(event.target.checked)} />
                فيها رصيد فقط
              </label>
            </div>
          )}
        />

        {filtered.length === 0 ? <Empty text="لا توجد مخازن مطابقة" hint="غيّر البحث أو حالة المخزن" /> : view === 'cards' ? (
          <>
            <div className="ledger-list">
              {pager.slice.map((row) => (
                <div key={row.id} className="ledger-row cursor-pointer" onClick={() => openStock(row)}>
                  <div className="min-w-0">
                    <div className="ledger-code">{row.code}</div>
                    <div className="ledger-title truncate">{row.name}</div>
                    <div className="ledger-meta">{row.location || 'بدون موقع'} · {row.isActive ? 'نشط' : 'متوقف'}</div>
                  </div>
                  <div>
                    <Qty value={row.quantity || 0} unit="وحدة" />
                    <div className="ledger-meta">{row.itemCount || 0} صنف</div>
                    <div className="qty-bar"><span style={{ width: `${Math.max(3, ((row.quantity || 0) / maxQty) * 100)}%` }} /></div>
                  </div>
                  <div className="ledger-actions" onClick={(event) => event.stopPropagation()}>
                    {row.code === 'RETURNS' ? (
                      <Badge tone="amber">نظام</Badge>
                    ) : (
                      <>
                        <IconAction label="تعديل" onClick={() => openEdit(row)}><Pencil size={14} /></IconAction>
                        {user?.role === 'ADMIN' && <IconAction label="حذف" danger onClick={() => remove(row)}><Trash2 size={14} /></IconAction>}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Pager page={pager.page} pages={pager.pages} total={pager.total} from={pager.from} to={pager.to} pageSize={pager.pageSize} onPageSize={pager.setPageSize} onPage={pager.setPage} />
          </>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {columns.visible('code') && <Th>الكود</Th>}
                  {columns.visible('name') && <Th>الاسم</Th>}
                  {columns.visible('location') && <Th>الموقع</Th>}
                  {columns.visible('description') && <Th>الوصف</Th>}
                  {columns.visible('items') && <AmountTh>الأصناف</AmountTh>}
                  {columns.visible('qty') && <AmountTh>الكمية</AmountTh>}
                  {columns.visible('status') && <Th>الحالة</Th>}
                  <Th>الإجراءات</Th>
                </tr>
              </thead>
              <tbody>
                {pager.slice.map((row) => (
                  <tr key={row.id} className="cursor-pointer" onClick={() => openStock(row)}>
                    {columns.visible('code') && <Td className="num text-xs text-[var(--accent)]">{row.code}</Td>}
                    {columns.visible('name') && <Td className="font-medium">{row.name}</Td>}
                    {columns.visible('location') && <Td className="text-muted">{row.location || '—'}</Td>}
                    {columns.visible('description') && <Td className="max-w-xs truncate text-muted">{row.description || '—'}</Td>}
                    {columns.visible('items') && <Td className="num text-end">{formatQty(row.itemCount || 0)}</Td>}
                    {columns.visible('qty') && (
                      <Td className="text-end">
                        <div className="ms-auto min-w-[7rem]">
                          <Qty value={row.quantity || 0} />
                          <div className="qty-bar"><span style={{ width: `${Math.max(3, ((row.quantity || 0) / maxQty) * 100)}%` }} /></div>
                        </div>
                      </Td>
                    )}
                    {columns.visible('status') && (
                      <Td><Badge tone={row.isActive ? 'emerald' : 'slate'}>{row.isActive ? 'نشط' : 'متوقف'}</Badge></Td>
                    )}
                    <Td>
                      <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                        {row.code === 'RETURNS' ? (
                          <Badge tone="amber">نظام</Badge>
                        ) : (
                          <>
                            <IconAction label="تعديل" onClick={() => openEdit(row)}><Pencil size={14} /></IconAction>
                            {user?.role === 'ADMIN' && <IconAction label="حذف" danger onClick={() => remove(row)}><Trash2 size={14} /></IconAction>}
                          </>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={pager.page} pages={pager.pages} total={pager.total} from={pager.from} to={pager.to} pageSize={pager.pageSize} onPageSize={pager.setPageSize} onPage={pager.setPage} />
          </>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'تعديل مخزن' : 'مخزن جديد'}>
        <div className="space-y-3">
          <Field label="كود المخزن" icon={<Hash size={16} />} error={formErrors.code} hint="كود قصير ومميز، مثل WH-01">
            <Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
          </Field>
          <Field label="اسم المخزن" icon={<Warehouse size={16} />} error={formErrors.name}>
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="الموقع" icon={<MapPin size={16} />} hint="المدينة أو العنوان داخل الشركة">
            <Input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
          </Field>
          <Field label="الوصف">
            <Input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </Field>
          {editingId && (
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
              المخزن نشط
            </label>
          )}
          <Button className="w-full" disabled={saving || Object.keys(formErrors).length > 0} onClick={save}>
            {editingId ? 'حفظ التعديلات' : 'حفظ المخزن'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
