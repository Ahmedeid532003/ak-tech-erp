import { useEffect, useRef, useState } from 'react';
import { brandWorkbook } from '../lib/excelBrand';
import { Boxes, Coins, Columns3, Package, Pencil, Plus, Tag, Trash2, TrendingDown, TriangleAlert, Upload, Warehouse } from 'lucide-react';
import { loadExcel } from '../lib/excel';
import { api, formatMoney, formatPercent, getApiBase, initialQuery, productImageUrl, formatQty } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useConfirm, useToast } from '../lib/feedback';
import { ListBar, IconAction } from '../components/ListBar';
import { useColumns } from '../lib/columns';
import { WarehouseMultiSelect } from '../components/WarehouseMultiSelect';
import { visibleWarehouses } from '../lib/warehouses';
import {
  AmountTd, AmountTh, Badge, Button, Card, Empty, Field, Input, Label, Modal, NumberInput, PageHeader, Pager, Qty, SegmentTabs, Select, StatCard, StatGrid, Table, Td, Th,
} from '../components/ui';

function ProductThumb({ product, size = 'md' }: { product: { id: string; name: string; imageFile?: string | null }; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14 rounded-xl' : 'h-10 w-10 rounded-lg';
  if (product.imageFile) {
    return <img src={productImageUrl(product.id, product.imageFile)} alt="" loading="lazy" className={`${box} shrink-0 border border-slate-200 bg-white object-cover`} />;
  }
  return (
    <span className={`${box} grid shrink-0 place-items-center border border-[var(--line)] bg-[var(--paper)] text-[var(--accent)]`}>
      <Package size={size === 'lg' ? 20 : 16} />
    </span>
  );
}

type CustomField = {
  id: string;
  name: string;
  label: string;
  fieldType: string;
  options?: string | null;
  isRequired: boolean;
};

type Product = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  wholesalePrice?: number;
  minStock: number;
  barcode?: string | null;
  brand?: string | null;
  batterySize?: string | null;
  categoryId?: string | null;
  packUnit?: string | null;
  packSize?: number;
  imageFile?: string | null;
  fieldValues: { fieldId: string; value: string; field: CustomField }[];
  stockBalances: { quantity: number; warehouse: { name: string } }[];
  warehouses?: { warehouseId: string; warehouse?: { id: string; name: string } }[];
  category?: { id: string; name: string } | null;
};

const DRAFT_KEY = 'm5azen.productDraft';
const VIEW_KEY = 'm5azen.productsView';

const UNIT_OPTIONS = ['قطعة', 'كيلو'] as const;

const emptyCreate = {
  sku: '',
  name: '',
  unit: 'قطعة' as string,
  salePrice: '' as number | '',
  wholesalePrice: '' as number | '',
  minStock: '' as number | '',
  barcode: '',
  brand: '',
  batterySize: '',
  categoryId: '',
  warehouseIds: [] as string[],
};

type ProductForm = typeof emptyCreate;

function normalizeUnit(unit: string) {
  return unit === 'كيلو' ? 'كيلو' : 'قطعة';
}

function productIssues(form: ProductForm, items: Product[], ignoreId?: string, costPrice = 0) {
  const errors: Partial<Record<'sku' | 'name' | 'barcode' | 'salePrice', string>> = {};
  const warnings: Partial<Record<'salePrice', string>> = {};
  const sku = form.sku.trim();
  const name = form.name.trim();
  const barcode = form.barcode.trim();
  if (!sku) errors.sku = 'كود الصنف مطلوب';
  else if (items.some((item) => item.id !== ignoreId && item.sku.toLowerCase() === sku.toLowerCase())) errors.sku = 'هذا الكود مستخدم لصنف آخر';
  if (name.length < 2) errors.name = 'اكتب اسمًا من حرفين على الأقل';
  if (barcode && items.some((item) => item.id !== ignoreId && item.barcode && item.barcode === barcode)) errors.barcode = 'هذا الباركود مسجل لصنف آخر';
  if (form.salePrice !== '' && Number(form.salePrice) < 0) errors.salePrice = 'السعر لا يكون بالسالب';
  else if (costPrice > 0 && form.salePrice !== '' && Number(form.salePrice) < costPrice) warnings.salePrice = 'سعر البيع أقل من تكلفة آخر شراء. تقدر تحفظه لو ده مقصود.';
  return { errors, warnings };
}

const STEPS = ['بيانات الصنف', 'السعر والمخزون'];

function ProductFormWizard({
  form,
  setForm,
  issues,
  categories,
  warehouses,
  costPrice,
  onAddCategory,
  onSubmit,
  submitLabel,
}: {
  form: ProductForm;
  setForm: (form: ProductForm) => void;
  issues: ReturnType<typeof productIssues>;
  categories: { id: string; name: string }[];
  warehouses: { id: string; name: string; code?: string }[];
  costPrice?: number;
  onAddCategory: (name: string) => Promise<string>;
  onSubmit: () => void;
  submitLabel: string;
}) {
  const [step, setStep] = useState(0);
  const [categoryName, setCategoryName] = useState('');
  const blocked = step === 0 && !!(issues.errors.sku || issues.errors.name || issues.errors.barcode);
  const lastStep = STEPS.length - 1;

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            className={`rounded-xl px-2 py-2 text-xs font-bold ${index === step ? 'bg-brand-600 text-white' : index < step ? 'bg-brand-50 text-brand-800' : 'bg-slate-100 text-slate-500'}`}
            onClick={() => {
              if (index > step && blocked) return;
              setStep(index);
            }}
          >
            {index + 1}. {label}
          </button>
        ))}
      </div>
      {step === 0 && (
        <div className="space-y-3">
          <Field label="كود الصنف" icon={<Tag size={16} />} hint="يتولد تلقائيًا">
            <Input value={form.sku} readOnly disabled dir="ltr" />
          </Field>
          <Field label="اسم الصنف" icon={<Package size={16} />} error={issues.errors.name}>
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="وحدة القياس" icon={<Boxes size={16} />}>
            <Select value={normalizeUnit(form.unit)} onChange={(event) => setForm({ ...form, unit: event.target.value })}>
              {UNIT_OPTIONS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </Select>
          </Field>
          <Field label="التصنيف" icon={<Warehouse size={16} />}>
            <Select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
              <option value="">بدون</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </Field>
          <div className="flex gap-2">
            <Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="تصنيف جديد" />
            <Button type="button" variant="secondary" onClick={async () => {
              if (!categoryName.trim()) return;
              const id = await onAddCategory(categoryName.trim());
              setForm({ ...form, categoryId: id });
              setCategoryName('');
            }}>إضافة</Button>
          </div>
          <div>
            <Label>
              <span className="inline-flex items-center gap-1.5"><Warehouse size={15} className="text-slate-400" /> المخازن</span>
            </Label>
            <WarehouseMultiSelect
              warehouses={warehouses}
              value={form.warehouseIds}
              onChange={(warehouseIds) => setForm({ ...form, warehouseIds })}
              hint="اختار مخزن أو أكتر. لو مفيش اختيار، الصنف يبقى لكل المخازن"
            />
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-3">
          {costPrice !== undefined && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <div className="text-muted">سعر التكلفة من آخر شراء</div>
              <div className="font-bold">{formatMoney(costPrice)}</div>
            </div>
          )}
          <Field label="سعر البيع" error={issues.errors.salePrice} warning={issues.warnings.salePrice} hint="تكلفة الشراء تتحدث وحدها من فاتورة المشتريات">
            <NumberInput value={form.salePrice} onValueChange={(value) => setForm({ ...form, salePrice: value })} />
          </Field>
          <Field label="سعر الجملة">
            <NumberInput value={form.wholesalePrice} onValueChange={(value) => setForm({ ...form, wholesalePrice: value })} />
          </Field>
          <Field label="حد الطلب" hint="لو الرصيد نزل عن الرقم ده يظهر تنبيه نقص">
            <NumberInput value={form.minStock} onValueChange={(value) => setForm({ ...form, minStock: value })} />
          </Field>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        {step > 0 && <Button type="button" variant="secondary" onClick={() => setStep((current) => current - 1)}>السابق</Button>}
        {step < lastStep ? (
          <Button type="button" className="flex-1" disabled={blocked} onClick={() => setStep((current) => current + 1)}>التالي</Button>
        ) : (
          <Button type="button" className="flex-1" onClick={onSubmit}>{submitLabel}</Button>
        )}
      </div>
    </div>
  );
}

export function ProductsPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const { user } = useAuth();
  const importRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const canImport = user?.role === 'ADMIN' || user?.role === 'WAREHOUSE';
  const [items, setItems] = useState<Product[]>([]);
  const [listPage, setListPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, low: 0, noBarcode: 0, loss: 0, stockValue: 0, units: 0, brands: [] as string[], unitNames: [] as string[] });
  const [fields, setFields] = useState<CustomField[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [warehouses, setWarehouses] = useState<{ id: string; name: string; code?: string }[]>([]);
  const [search, setSearch] = useState(initialQuery);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [editForm, setEditForm] = useState({ ...emptyCreate });
  const [fieldForm, setFieldForm] = useState({
    name: '',
    label: '',
    fieldType: 'TEXT',
    options: '',
  });
  const [listFilter, setListFilter] = useState<'all' | 'low' | 'loss'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() => (localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'table'));

  async function load() {
    const params = new URLSearchParams({ page: String(listPage), pageSize: String(pageSize) });
    if (search.trim()) params.set('search', search.trim());
    if (listFilter !== 'all') params.set('filter', listFilter);
    const [products, defs, cats, wh] = await Promise.all([
      api<{ items: Product[]; total: number; summary: typeof stats }>(`/products?${params}`),
      api<CustomField[]>('/products/fields'),
      api<{ id: string; name: string }[]>('/products/categories'),
      api<{ id: string; name: string }[]>('/warehouses'),
    ]);
    setItems(products.items);
    setTotal(products.total);
    setStats(products.summary);
    setFields(defs);
    setCategories(cats);
    setWarehouses(visibleWarehouses(wh as { id: string; name: string; code?: string }[]));
  }

  useEffect(() => { setListPage(1); }, [search, listFilter, pageSize]);
  useEffect(() => {
    const timer = window.setTimeout(() => { load().catch(() => undefined); }, 200);
    return () => window.clearTimeout(timer);
  }, [listPage, pageSize, search, listFilter]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const pageFrom = total === 0 ? 0 : (Math.min(listPage, pageCount) - 1) * pageSize + 1;
  const pageTo = Math.min(Math.min(listPage, pageCount) * pageSize, total);
  const productColumns = useColumns('m5azen.cols.products', [
    { id: 'sku', label: 'الكود' },
    { id: 'name', label: 'الاسم' },
    { id: 'category', label: 'القسم' },
    { id: 'cost', label: 'سعر الشراء' },
    { id: 'margin', label: 'نسبة الربح' },
    { id: 'sale', label: 'سعر البيع' },
    { id: 'min', label: 'حد الطلب' },
    { id: 'qty', label: 'الرصيد' },
  ]);
  useEffect(() => {
    if (!createOpen) return;
    const timer = window.setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ form: createForm }));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [createOpen, createForm]);

  async function exportProducts() {
    const ExcelJS = await loadExcel();
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('الأصناف');
    sheet.columns = [
      { header: 'الكود', key: 'sku', width: 16 },
      { header: 'الاسم', key: 'name', width: 28 },
      { header: 'الوحدة', key: 'unit', width: 12 },
      { header: 'سعر البيع', key: 'salePrice', width: 14 },
      { header: 'الرصيد', key: 'qty', width: 12 },
    ];
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (listFilter !== 'all') params.set('filter', listFilter);
    const rows = await api<Product[]>(`/products${params.toString() ? `?${params}` : ''}`);
    rows.forEach((product) => {
      sheet.addRow({
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        salePrice: product.salePrice,
        qty: product.stockBalances.reduce((sum, row) => sum + row.quantity, 0),
      });
    });
    await brandWorkbook(wb);
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'products.xlsx';
    link.click();
  }

  async function uploadProductImage(id: string, file: File) {
    const body = new FormData();
    body.append('file', file);
    const token = localStorage.getItem('m5azen_token');
    const response = await fetch(`${getApiBase()}/api/products/${id}/image`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({} as { message?: string }));
      throw new Error(payload.message || 'تعذر رفع الصورة');
    }
    return response.json() as Promise<{ imageFile?: string }>;
  }

  async function saveCreate() {
    const problems = productIssues(createForm, items).errors;
    if (problems.sku || problems.name || problems.barcode || problems.salePrice) {
      toast.error('راجع الحقول المظللة قبل الحفظ');
      return;
    }
    try {
      const created = await api<{ id: string }>('/products', {
        method: 'POST',
        body: JSON.stringify({
          sku: createForm.sku.trim(),
          name: createForm.name.trim(),
          unit: normalizeUnit(createForm.unit),
          costPrice: 0,
          salePrice: createForm.salePrice === '' ? 0 : createForm.salePrice,
          wholesalePrice: createForm.wholesalePrice === '' ? 0 : createForm.wholesalePrice,
          minStock: createForm.minStock === '' ? 0 : createForm.minStock,
          barcode: createForm.barcode.trim(),
          brand: createForm.brand,
          batterySize: createForm.batterySize.trim(),
          categoryId: createForm.categoryId || undefined,
          warehouseIds: createForm.warehouseIds,
        }),
      });
      if (pendingImage) await uploadProductImage(created.id, pendingImage);
      setCreateOpen(false);
      setCreateForm(emptyCreate);
      setPendingImage(null);
      localStorage.removeItem(DRAFT_KEY);
      toast.success('تم حفظ الصنف');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ الصنف');
    }
  }

  function openEdit(p: Product) {
    setEditing(p);
    setEditForm({
      sku: p.sku,
      name: p.name,
      unit: normalizeUnit(p.unit),
      salePrice: p.salePrice,
      wholesalePrice: p.wholesalePrice || '',
      minStock: p.minStock,
      barcode: p.barcode || '',
      brand: p.brand || '',
      batterySize: p.batterySize || '',
      categoryId: p.categoryId || '',
      warehouseIds: (p.warehouses || []).map((row) => row.warehouseId),
    });
    setEditOpen(true);
  }

  async function removeProduct(product: Product) {
    const ok = await confirm({
      title: 'حذف الصنف',
      message: `حذف «${product.name}»؟ متاح فقط لو مفيش عليه فواتير أو حركات مخزون.`,
      confirmLabel: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/products/${product.id}`, { method: 'DELETE' });
      if (editing?.id === product.id) {
        setEditOpen(false);
        setEditing(null);
      }
      toast.success('تم حذف الصنف');
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'تعذر حذف الصنف');
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const problems = productIssues(editForm, items, editing.id, editing.costPrice).errors;
    if (problems.sku || problems.name || problems.barcode || problems.salePrice) {
      toast.error('راجع الحقول المظللة قبل الحفظ');
      return;
    }
    try {
      await api(`/products/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sku: editForm.sku.trim(),
          name: editForm.name.trim(),
          unit: normalizeUnit(editForm.unit),
          salePrice: editForm.salePrice === '' ? 0 : editForm.salePrice,
          wholesalePrice: editForm.wholesalePrice === '' ? 0 : editForm.wholesalePrice,
          minStock: editForm.minStock === '' ? 0 : editForm.minStock,
          barcode: editForm.barcode.trim(),
          brand: editForm.brand,
          batterySize: editForm.batterySize.trim(),
          categoryId: editForm.categoryId || null,
          warehouseIds: editForm.warehouseIds,
        }),
      });
      setEditOpen(false);
      setEditing(null);
      toast.success('تم تحديث الصنف');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تحديث الصنف');
    }
  }

  async function saveFieldDef() {
    await api('/products/fields', {
      method: 'POST',
      body: JSON.stringify(fieldForm),
    });
    setFieldForm({ name: '', label: '', fieldType: 'TEXT', options: '' });
    load();
  }

  async function deleteFieldDef(id: string) {
    const ok = await confirm({ title: 'حذف الحقل', message: 'حذف الحقل من كل الأصناف؟', confirmLabel: 'حذف', danger: true });
    if (!ok) return;
    await api(`/products/fields/${id}`, { method: 'DELETE' });
    toast.success('تم حذف الحقل');
    load();
  }

  async function openCreate() {
    const raw = localStorage.getItem(DRAFT_KEY);
    let restored = false;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { form?: ProductForm };
        if (parsed.form && (parsed.form.name || parsed.form.barcode)) {
          const next = await api<{ sku: string }>('/products/next-sku').catch(() => ({ sku: '' }));
          setCreateForm({
            ...emptyCreate,
            ...parsed.form,
            sku: next.sku || parsed.form.sku || '',
            unit: normalizeUnit(parsed.form.unit || 'قطعة'),
          });
          restored = true;
        }
      } catch {
        localStorage.removeItem(DRAFT_KEY);
      }
    }
    if (!restored) {
      try {
        const next = await api<{ sku: string }>('/products/next-sku');
        setCreateForm({ ...emptyCreate, sku: next.sku });
      } catch {
        setCreateForm(emptyCreate);
        toast.error('تعذر توليد كود الصنف');
      }
    } else toast.info('تم استرجاع المسودة المحفوظة تلقائيًا');
    setCreateOpen(true);
  }

  async function importProducts(file: File) {
    setImporting(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const token = localStorage.getItem('m5azen_token');
      const response = await fetch(`${getApiBase()}/api/products/import-file`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
      });
      const payload = await response.json().catch(() => ({} as { message?: string | string[]; created?: number; failed?: number; errors?: { message: string }[] }));
      if (!response.ok) {
        const message = Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
        throw new Error(message || 'تعذر استيراد الملف');
      }
      const created = payload.created || 0;
      const failed = payload.failed || 0;
      if (!created) throw new Error(payload.errors?.[0]?.message || 'لم يُحفظ أي صنف');
      toast.success(failed ? `تم تسجيل ${created} صنف، وتعذر ${failed}` : `تم تسجيل ${created} صنف`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'تعذر استيراد الملف');
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function addCategory(name: string) {
    const cat = await api<{ id: string; name: string }>('/products/categories', { method: 'POST', body: JSON.stringify({ name }) });
    setCategories((prev) => (prev.some((row) => row.id === cat.id) ? prev : [...prev, cat]));
    toast.success('تمت إضافة التصنيف');
    return cat.id;
  }

  return (
    <div>
      <PageHeader
        title="الأصناف"
        actions={
          <>
            {canImport && (
              <>
                <input
                  ref={importRef}
                  className="hidden"
                  type="file"
                  accept=".xlsx,.xlsm,.csv,.docx,.pdf,application/pdf"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) importProducts(file);
                  }}
                />
                <Button variant="secondary" disabled={importing} onClick={() => importRef.current?.click()}>
                  <Upload size={16} /> {importing ? 'جاري الاستيراد...' : 'استيراد'}
                </Button>
              </>
            )}
            <Button variant="secondary" onClick={() => setFieldsOpen(true)}><Columns3 size={16} /> إدارة الحقول</Button>
            <Button onClick={openCreate}><Plus size={16} /> صنف جديد</Button>
          </>
        }
      />
      <StatGrid>
        <StatCard label="إجمالي الأصناف" value={stats.total} qty hint={`${formatQty(stats.units)} وحدة في المخازن`} icon={Package} tone="brand" active={listFilter === 'all'} onClick={() => setListFilter('all')} />
        <StatCard label="قيمة المخزون بالتكلفة" value={stats.stockValue} hint="سعر الشراء × الرصيد" icon={Coins} tone="emerald" />
        <StatCard label="تحت حد الطلب" value={stats.low} qty hint="تحتاج إعادة شراء" icon={TriangleAlert} tone="amber" active={listFilter === 'low'} onClick={() => setListFilter('low')} />
        <StatCard label="سعر أقل من التكلفة" value={stats.loss} qty hint="مراجعة التسعير" icon={TrendingDown} tone="rose" active={listFilter === 'loss'} onClick={() => setListFilter('loss')} />
      </StatGrid>
      <Card>
        <SegmentTabs
          value={listFilter}
          onChange={setListFilter}
          items={[
            { id: 'all', label: 'الكل', count: stats.total },
            { id: 'low', label: 'نقص مخزون', count: stats.low },
            { id: 'loss', label: 'سعر خاسر', count: stats.loss },
          ]}
        />
        <ListBar
          search={search}
          onSearch={setSearch}
          placeholder="بحث بالاسم أو الكود..."
          view={viewMode}
          onView={(mode) => { setViewMode(mode); localStorage.setItem(VIEW_KEY, mode); }}
          onExport={exportProducts}
          columns={productColumns.columns}
          onToggleColumn={productColumns.toggle}
        />
        {items.length === 0 ? <Empty text="لا أصناف مطابقة" hint="غيّر البحث أو الفلتر" /> : viewMode === 'cards' ? (
          <>
            <div className="ledger-list">
              {items.map((product) => {
                const qty = product.stockBalances.reduce((sum, row) => sum + row.quantity, 0);
                const low = product.minStock > 0 && qty <= product.minStock;
                const fill = product.minStock > 0 ? Math.min(100, Math.max(4, (qty / (product.minStock * 3)) * 100)) : 100;
                return (
                  <button key={product.id} type="button" className="ledger-row" onClick={() => openEdit(product)}>
                    <div className="flex min-w-0 items-center gap-3">
                      <ProductThumb product={product} />
                      <div className="min-w-0">
                        <div className="ledger-code">{product.sku}</div>
                        <div className="ledger-title truncate">{product.name}</div>
                        <div className="ledger-meta">{product.category?.name || product.unit}</div>
                      </div>
                    </div>
                    <div>
                      <Qty value={qty} unit={product.unit} className={low ? 'money-neg' : ''} />
                      <div className={`qty-bar ${low ? 'is-low' : ''}`}><span style={{ width: `${fill}%` }} /></div>
                    </div>
                    <div className="text-end">
                      <div className="ledger-k">سعر البيع</div>
                      <div className="money">{formatMoney(product.salePrice)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <Pager page={listPage} pages={pageCount} total={total} from={pageFrom} to={pageTo} pageSize={pageSize} onPageSize={setPageSize} onPage={setListPage} />
          </>
        ) : (
          <>
          <Table>
            <thead>
              <tr>
                {productColumns.visible('sku') && <Th>الكود</Th>}
                {productColumns.visible('name') && <Th>الاسم</Th>}
                {productColumns.visible('category') && <Th>القسم</Th>}
                {productColumns.visible('cost') && <AmountTh>سعر الشراء</AmountTh>}
                {productColumns.visible('sale') && <AmountTh>سعر البيع</AmountTh>}
                {productColumns.visible('margin') && <AmountTh>نسبة الربح</AmountTh>}
                {productColumns.visible('qty') && <AmountTh>الرصيد</AmountTh>}
                {productColumns.visible('min') && <AmountTh>حد الطلب</AmountTh>}
                <Th>الإجراءات</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const qty = p.stockBalances.reduce((s, b) => s + b.quantity, 0);
                const low = p.minStock > 0 && qty <= p.minStock;
                const margin = p.costPrice > 0 ? formatPercent(((p.salePrice - p.costPrice) / p.costPrice) * 100, 0) : '—';
                return (
                  <tr key={p.id}>
                    {productColumns.visible('sku') && <Td className="num text-xs text-[var(--accent)]">{p.sku}</Td>}
                    {productColumns.visible('name') && (
                      <Td>
                        <div className="flex min-w-[14rem] items-center gap-3">
                          <ProductThumb product={p} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--ink)]">{p.name}</div>
                            <div className="mt-0.5 text-[11px] text-muted">{low ? 'تحت حد الطلب' : 'متوفر'} · {p.unit}</div>
                          </div>
                        </div>
                      </Td>
                    )}
                    {productColumns.visible('category') && <Td>{p.category?.name ? <Badge tone="brand">{p.category.name}</Badge> : <span className="text-muted">—</span>}</Td>}
                    {productColumns.visible('cost') && <AmountTd className="text-muted">{formatMoney(p.costPrice)}</AmountTd>}
                    {productColumns.visible('sale') && <AmountTd>{formatMoney(p.salePrice)}</AmountTd>}
                    {productColumns.visible('margin') && <AmountTd className={p.costPrice > 0 && p.salePrice < p.costPrice ? 'money-neg' : ''}>{margin}</AmountTd>}
                    {productColumns.visible('qty') && (
                      <AmountTd>
                        <Qty value={qty} unit={p.unit} className={low ? 'money-neg' : ''} />
                      </AmountTd>
                    )}
                    {productColumns.visible('min') && <AmountTd className="text-muted">{p.minStock ? formatQty(p.minStock) : '—'}</AmountTd>}
                    <Td>
                      <div className="flex items-center gap-0.5">
                        <IconAction label="تعديل" onClick={() => openEdit(p)}><Pencil size={14} /></IconAction>
                        <IconAction label="حذف" danger onClick={() => removeProduct(p)}><Trash2 size={14} /></IconAction>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pager page={listPage} pages={pageCount} total={total} from={pageFrom} to={pageTo} pageSize={pageSize} onPageSize={setPageSize} onPage={setListPage} />
          </>
        )}
      </Card>

      <Modal open={createOpen} onClose={() => { setCreateOpen(false); setPendingImage(null); }} title="صنف جديد" wide>
        <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm">
          <input className="hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setPendingImage(event.target.files?.[0] || null)} />
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-xs text-muted">
            {pendingImage ? <img src={URL.createObjectURL(pendingImage)} alt="" className="h-full w-full object-cover" /> : 'صورة'}
          </span>
          <span>{pendingImage ? pendingImage.name : 'أضف صورة للصنف، وتظهر في نقطة البيع'}</span>
        </label>
        <ProductFormWizard
          form={createForm}
          setForm={setCreateForm}
          issues={productIssues(createForm, items)}
          categories={categories}
          warehouses={warehouses}
          onAddCategory={addCategory}
          onSubmit={saveCreate}
          submitLabel="حفظ الصنف"
        />
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="تعديل صنف" wide>
        {editing && (
          <>
          <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm">
            <input
              className="hidden"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file || !editing) return;
                try {
                  const saved = await uploadProductImage(editing.id, file);
                  setEditing({ ...editing, imageFile: saved.imageFile || editing.imageFile });
                  toast.success('تم حفظ صورة الصنف');
                  load();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'تعذر رفع الصورة');
                }
              }}
            />
            <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-xs text-muted">
              {editing.imageFile ? <img src={productImageUrl(editing.id, editing.imageFile)} alt="" className="h-full w-full object-cover" /> : 'صورة'}
            </span>
            <span>غيّر صورة الصنف لتظهر في نقطة البيع</span>
          </label>
          <ProductFormWizard
            key={editing.id}
            form={editForm}
            setForm={setEditForm}
            issues={productIssues(editForm, items, editing.id, editing.costPrice)}
            categories={categories}
            warehouses={warehouses}
            costPrice={editing.costPrice}
            onAddCategory={async (name) => {
              const id = await addCategory(name);
              setEditForm((current) => ({ ...current, categoryId: id }));
              return id;
            }}
            onSubmit={saveEdit}
            submitLabel="حفظ التعديلات"
          />
          <div className="mt-4 border-t border-slate-100 pt-4">
            <Button type="button" variant="danger" onClick={() => removeProduct(editing)}>
              <Trash2 size={14} /> حذف الصنف
            </Button>
            <p className="mt-2 text-xs text-muted">الحذف يتاح فقط لو الصنف من غير فواتير أو حركات مخزون.</p>
          </div>
          </>
        )}
      </Modal>

      <Modal open={fieldsOpen} onClose={() => setFieldsOpen(false)} title="إدارة حقول الأصناف" wide>
        <div className="space-y-4">
          <p className="text-sm text-muted">
            حقول عامة اختيارية لكل الأصناف. الصنف اللي مش محتاج حقل معيّن يسيبه فاضي.
            بيانات الصنف الأساسية والأسعار والمخازن من هنا.
          </p>
          {fields.length === 0 ? <Empty text="لا توجد حقول بعد" /> : (
            <Table>
              <thead>
                <tr>
                  <Th>الاسم الداخلي</Th>
                  <Th>العنوان</Th>
                  <Th>النوع</Th>
                  <Th>خيارات</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr key={f.id}>
                    <Td className="font-mono text-xs">{f.name}</Td>
                    <Td>{f.label}</Td>
                    <Td>{f.fieldType}</Td>
                    <Td>{f.options || '—'}</Td>
                    <Td>
                      <button type="button" className="text-xs text-rose-600" onClick={() => deleteFieldDef(f.id)}>حذف</button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
            <div>
              <Label>الاسم الداخلي (إنجليزي)</Label>
              <Input value={fieldForm.name} onChange={(e) => setFieldForm({ ...fieldForm, name: e.target.value })} placeholder="brand" />
            </div>
            <div>
              <Label>العنوان الظاهر</Label>
              <Input value={fieldForm.label} onChange={(e) => setFieldForm({ ...fieldForm, label: e.target.value })} placeholder="الماركة" />
            </div>
            <div>
              <Label>النوع</Label>
              <Select value={fieldForm.fieldType} onChange={(e) => setFieldForm({ ...fieldForm, fieldType: e.target.value })}>
                <option value="TEXT">نص</option>
                <option value="NUMBER">رقم</option>
                <option value="DATE">تاريخ</option>
                <option value="SELECT">قائمة</option>
              </Select>
            </div>
            {fieldForm.fieldType === 'SELECT' && (
              <div>
                <Label>الخيارات (مفصولة بفاصلة)</Label>
                <Input value={fieldForm.options} onChange={(e) => setFieldForm({ ...fieldForm, options: e.target.value })} />
              </div>
            )}
            <div className="sm:col-span-2">
              <Button onClick={saveFieldDef}>إضافة حقل</Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
