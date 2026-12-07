import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit2,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Product, ProductSupplierLink, Supplier } from '../../types/commerce';
import {
  deleteCategoryDoc,
  deleteProductDoc,
  saveCategory,
  saveProduct,
  saveProductSupplierAdmin,
  updateProductStock,
  uploadProductImageToStorage,
} from '../../services/firestoreService';
import {
  calculateDiscountPercent,
  calculateSupplierProfit,
  formatCurrency,
  slugify,
} from '../../utils/commerce';

interface AdminProductsPanelProps {
  products: Product[];
  categories: Category[];
  suppliers: Supplier[];
  productSuppliers: Record<string, ProductSupplierLink>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export const AdminProductsPanel: React.FC<AdminProductsPanelProps> = ({
  products,
  categories,
  suppliers,
  productSuppliers,
  onRefresh,
  onToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'fashion-accessories');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [originalPriceINR, setOriginalPriceINR] = useState(14999);
  const [priceINR, setPriceINR] = useState(11999);
  const [stock, setStock] = useState(20);
  const [sku, setSku] = useState('NXR-NEW-001');
  const [imageList, setImageList] = useState<string[]>([
    '/src/assets/images/product_chronograph_watch_1796465388635.jpg',
  ]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sizesText, setSizesText] = useState('One Size');
  const [colorsText, setColorsText] = useState('Obsidian / Gold');
  const [featured, setFeatured] = useState(true);
  const [trending, setTrending] = useState(false);
  const [bestSeller, setBestSeller] = useState(false);
  const [newArrival, setNewArrival] = useState(true);
  const [specialDeal, setSpecialDeal] = useState(false);

  // Dropshipping supplier mapping fields
  const [supplierId, setSupplierId] = useState('');
  const [supplierProductId, setSupplierProductId] = useState('');
  const [supplierCostINR, setSupplierCostINR] = useState(0);
  const [supplierShippingINR, setSupplierShippingINR] = useState(0);

  const profitPreview = calculateSupplierProfit(priceINR, supplierCostINR, supplierShippingINR);
  const discountPercent = calculateDiscountPercent(originalPriceINR, priceINR);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter]);

  const openNew = () => {
    setEditingId(null);
    setName('');
    setCategoryId(categories[0]?.id || 'fashion-accessories');
    setShortDescription('');
    setDescription('');
    setOriginalPriceINR(14999);
    setPriceINR(11999);
    setStock(20);
    setSku(`NXR-${Date.now().toString().slice(-4)}`);
    setImageList(['/src/assets/images/product_chronograph_watch_1796465388635.jpg']);
    setNewImageUrl('');
    setUploadError('');
    setSizesText('One Size');
    setColorsText('Obsidian / Gold');
    setFeatured(true);
    setTrending(false);
    setBestSeller(false);
    setNewArrival(true);
    setSpecialDeal(false);
    setSupplierId('');
    setSupplierProductId('');
    setSupplierCostINR(0);
    setSupplierShippingINR(0);
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    const link = productSuppliers[p.id];
    setEditingId(p.id);
    setName(p.name);
    setCategoryId(p.categoryId);
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setOriginalPriceINR(p.originalPriceINR);
    setPriceINR(p.priceINR);
    setStock(p.stock);
    setSku(p.sku);
    setImageList(p.images.length > 0 ? p.images : []);
    setNewImageUrl('');
    setUploadError('');
    setSizesText(p.sizes.join(', '));
    setColorsText(p.colors.join(', '));
    setFeatured(p.featured);
    setTrending(p.trending);
    setBestSeller(p.bestSeller);
    setNewArrival(p.newArrival);
    setSpecialDeal(p.specialDeal);
    setSupplierId(link?.supplierId || '');
    setSupplierProductId(link?.supplierProductId || '');
    setSupplierCostINR(link?.supplierCostINR || 0);
    setSupplierShippingINR(link?.supplierShippingINR || 0);
    setShowForm(true);
  };

  const handleStorageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadError('');
    setUploadingImage(true);
    setUploadProgress(0);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadProductImageToStorage(file, 'products', (pct) => {
          setUploadProgress(pct);
        });
        uploadedUrls.push(url);
      }
      setImageList((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      onToast(`Uploaded ${uploadedUrls.length} image(s) to Firebase Storage.`, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to upload image.';
      setUploadError(message);
      onToast(message, 'error');
    } finally {
      setUploadingImage(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const clean = newImageUrl.trim();
    if (!clean) return;
    if (imageList.length >= 8) {
      onToast('Maximum 8 images per product.', 'error');
      return;
    }
    setImageList((prev) => [...prev, clean]);
    setNewImageUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const slug = slugify(cleanName);
    const id = editingId || slug || `prod_${Date.now()}`;
    const cat = categories.find((c) => c.id === categoryId);
    const images = imageList.map((s) => s.trim()).filter(Boolean).slice(0, 8);
    const sizes = sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const colors = colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (cleanName.length < 2 || images.length === 0) {
      onToast('Product name and at least one product image are required.', 'error');
      return;
    }

    const safeOrig = Math.max(priceINR, originalPriceINR);
    setSaving(true);
    try {
      await saveProduct(
        {
          id,
          name: cleanName,
          slug: slug || id,
          shortDescription: shortDescription.trim() || `${cleanName} crafted for everyday precision.`,
          description:
            description.trim().length >= 10
              ? description.trim()
              : `${cleanName} — curated luxury release from NEXORA.`,
          categoryId: cat?.id || categoryId,
          categoryName: cat?.name || 'Fashion & Accessories',
          originalPriceINR: safeOrig,
          priceINR,
          originalPriceUSD: Math.max(
            Math.max(1, Math.round(priceINR / 84.5)),
            Math.round(safeOrig / 84.5)
          ),
          priceUSD: Math.max(1, Math.round(priceINR / 84.5)),
          images,
          sizes: sizes.length ? sizes : ['One Size'],
          colors: colors.length ? colors : ['Obsidian'],
          stock,
          sku: sku.trim() || `NXR-${id.slice(0, 6).toUpperCase()}`,
          featured,
          trending,
          bestSeller,
          newArrival,
          specialDeal,
        },
        !editingId
      );

      if (supplierId) {
        const sup = suppliers.find((s) => s.id === supplierId);
        await saveProductSupplierAdmin({
          productId: id,
          supplierId,
          supplierName: sup?.name || 'Assigned Supplier',
          supplierProductId: supplierProductId.trim() || sku.trim() || id,
          supplierCostINR: Math.max(0, supplierCostINR),
          supplierShippingINR: Math.max(0, supplierShippingINR),
        });
      }

      setShowForm(false);
      await onRefresh();
      onToast(editingId ? 'Product updated in Firestore.' : 'Product added to Firestore.', 'success');
    } catch {
      onToast('Failed to save product. Check all required fields.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteProductDoc(p.id);
      setConfirmDeleteId(null);
      await onRefresh();
      onToast(`Deleted ${p.name}.`);
    } catch {
      onToast('Unable to delete product.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Catalog Studio</p>
          <h2 className="font-display text-3xl text-[#0B0B0D]">Product Management</h2>
          <p className="text-xs text-[#52504C] mt-0.5">
            Create products, upload imagery via Firebase Storage, manage discounts, variants, and supplier margins.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Product
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E6E2DA] p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[#EFECE5] pb-4">
            <h3 className="font-display text-2xl text-[#0B0B0D]">
              {editingId ? 'Edit Product' : 'Add New Product'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close product form"
              className="p-1.5 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Original MRP (INR) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={originalPriceINR}
                onChange={(e) => setOriginalPriceINR(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#3A3835]">
                  Selling Price (INR) *
                </label>
                {discountPercent > 0 && (
                  <span className="text-[11px] font-mono-num font-semibold text-[#245A31]">
                    {discountPercent}% OFF
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                required
                value={priceINR}
                onChange={(e) => setPriceINR(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Stock Quantity</label>
              <input
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">SKU</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Size Variants (comma-separated)
              </label>
              <input
                type="text"
                value={sizesText}
                onChange={(e) => setSizesText(e.target.value)}
                placeholder="S, M, L, XL or 40mm, 42mm"
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Color Variants (comma-separated)
              </label>
              <input
                type="text"
                value={colorsText}
                onChange={(e) => setColorsText(e.target.value)}
                placeholder="Obsidian, Champagne Gold, Ivory"
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Short Summary *</label>
              <input
                type="text"
                required
                minLength={5}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Full Description *</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>
          </div>

          {/* Firebase Storage Image Upload & Gallery */}
          <div className="pt-4 border-t border-[#EFECE5] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0B0B0D]">
                  Product Media (Firebase Storage)
                </p>
                <p className="text-[11px] text-[#6B6760]">
                  Upload JPG, PNG, WebP, or AVIF images (max 5 MB each, up to 8 images) or add a hosted URL.
                </p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  onChange={handleStorageUpload}
                  className="hidden"
                  id="admin-product-image-upload"
                />
                <label
                  htmlFor="admin-product-image-upload"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] cursor-pointer"
                >
                  {uploadingImage ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading {uploadProgress}%</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-3.5 h-3.5 text-[#E5C887]" />
                      <span>Upload to Firebase Storage</span>
                    </>
                  )}
                </label>
              </div>
            </div>

            {uploadError && (
              <div className="p-3 bg-[#FDF2F2] border border-[#ECC8C4] text-xs text-[#8E2A22]">
                {uploadError}
              </div>
            )}

            {imageList.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {imageList.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="relative group border border-[#E6E2DA] bg-[#FAFAF8] aspect-square overflow-hidden"
                  >
                    <img src={imgUrl} alt={`Product media ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageList((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 p-1 bg-[#0B0B0D]/85 text-white hover:bg-[#A33B2E] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-[#0B0B0D]/80 text-[10px] text-[#E5C887]">
                        Primary
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Or paste an image URL / asset path (https://... or /src/assets/images/...)"
                className="flex-1 px-3 py-2 text-xs font-mono-num border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="px-4 py-2 border border-[#0B0B0D] text-xs font-medium hover:bg-[#0B0B0D] hover:text-white transition-colors cursor-pointer"
              >
                Add URL
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-[#3A3835]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              Featured
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} />
              Trending
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={bestSeller} onChange={(e) => setBestSeller(e.target.checked)} />
              Best Seller
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={newArrival} onChange={(e) => setNewArrival(e.target.checked)} />
              New Arrival
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={specialDeal} onChange={(e) => setSpecialDeal(e.target.checked)} />
              Special Deal
            </label>
          </div>

          {/* Admin-only Dropshipping Supplier Mapping */}
          <div className="pt-4 border-t border-[#E6E2DA] space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9F7C38]">
              Dropshipping Supplier Assignment & Profit Calculator (Private)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#52504C] mb-1">Supplier</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E6E2DA]"
                >
                  <option value="">Unassigned</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#52504C] mb-1">Supplier Product ID</label>
                <input
                  type="text"
                  value={supplierProductId}
                  onChange={(e) => setSupplierProductId(e.target.value)}
                  placeholder="SUP-SKU-01"
                  className="w-full px-3 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52504C] mb-1">Supplier Cost (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={supplierCostINR}
                  onChange={(e) => setSupplierCostINR(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#52504C] mb-1">Supplier Shipping (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={supplierShippingINR}
                  onChange={(e) => setSupplierShippingINR(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                />
              </div>
            </div>
            <p className="text-xs text-[#3A3835] font-mono-num">
              Projected Net Profit:{' '}
              <strong className={profitPreview.netProfitINR >= 0 ? 'text-[#245A31]' : 'text-[#A33B2E]'}>
                {formatCurrency(profitPreview.netProfitINR, 'INR')}
              </strong>{' '}
              · Margin: <strong>{profitPreview.marginPercent}%</strong>
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving to Firestore...' : editingId ? 'Update Product' : 'Publish Product'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-5 py-2.5 border border-[#E6E2DA] text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#78746C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products by name, SKU, or category..."
            aria-label="Search products"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter products by category"
          className="px-3.5 py-2 text-xs bg-white border border-[#E6E2DA]"
        >
          <option value="ALL">All Categories ({products.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E6E2DA] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E6E2DA] text-xs text-[#6B6760] bg-[#FAFAF8]">
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-right">Price (INR)</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium">Supplier / Est. Profit</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EFE9]">
            {filteredProducts.map((p) => {
              const link = productSuppliers[p.id];
              const profit = link
                ? calculateSupplierProfit(p.priceINR, link.supplierCostINR, link.supplierShippingINR)
                : null;
              const disc = calculateDiscountPercent(p.originalPriceINR, p.priceINR);
              return (
                <tr key={p.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      {p.images[0] ? (
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          className="w-10 h-10 object-cover border border-[#E6E2DA] shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-[#F2EFE9] border border-[#E6E2DA] shrink-0" />
                      )}
                      <div>
                        <p className="font-medium text-[#0B0B0D] text-xs sm:text-sm">{p.name}</p>
                        <p className="text-[11px] font-mono-num text-[#78746C]">
                          {p.sku} · {p.sizes.length} size(s) · {p.colors.length} color(s)
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#52504C]">{p.categoryName}</td>
                  <td className="py-3 px-4 text-right font-mono-num text-xs sm:text-sm">
                    <p className="font-medium text-[#0B0B0D]">{formatCurrency(p.priceINR, 'INR')}</p>
                    {disc > 0 && (
                      <p className="text-[11px] text-[#245A31]">
                        {disc}% off ({formatCurrency(p.originalPriceINR, 'INR')})
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num text-xs sm:text-sm">
                    <span
                      className={
                        p.stock === 0
                          ? 'text-[#A33B2E] font-semibold'
                          : p.stock <= 10
                            ? 'text-[#9F7C38] font-semibold'
                            : 'text-[#0B0B0D]'
                      }
                    >
                      {p.stock}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#52504C]">
                    {link ? (
                      <span>
                        {link.supplierName} ·{' '}
                        <strong className="font-mono-num text-[#245A31]">
                          {formatCurrency(profit?.netProfitINR || 0, 'INR')} ({profit?.marginPercent}%)
                        </strong>
                      </span>
                    ) : (
                      <span className="text-[#8A857C]">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="px-2.5 py-1 bg-[#A33B2E] text-white text-[11px] font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 border border-[#E6E2DA] text-[11px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          className="p-1.5 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-[#52504C] hover:text-[#A33B2E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface AdminCategoriesPanelProps {
  categories: Category[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export const AdminCategoriesPanel: React.FC<AdminCategoriesPanelProps> = ({
  categories,
  onRefresh,
  onToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('/src/assets/images/product_leather_weekender_1796465388983.jpg');
  const [featured, setFeatured] = useState(true);
  const [sortOrder, setSortOrder] = useState(1);
  const [uploadingCover, setUploadingCover] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setFeatured(true);
    setSortOrder(categories.length + 1);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await uploadProductImageToStorage(file, 'categories');
      setImage(url);
      onToast('Category cover uploaded to Firebase Storage.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Cover upload failed.', 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = slugify(name);
    const id = editingId || slug;
    try {
      await saveCategory(
        {
          id,
          name: name.trim(),
          slug,
          description: description.trim(),
          image: image.trim(),
          featured,
          sortOrder,
        },
        !editingId
      );
      resetForm();
      await onRefresh();
      onToast(editingId ? 'Category updated.' : 'Category created.', 'success');
    } catch {
      onToast('Failed to save category.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Merchandising</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Category Management</h2>
        <p className="text-xs text-[#52504C] mt-0.5">Add, edit, reorder, or remove storefront departments.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E6E2DA] p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          type="text"
          required
          placeholder="Category Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3 py-2 text-sm border border-[#E6E2DA]"
        />
        <input
          type="number"
          min={0}
          placeholder="Sort Order"
          value={sortOrder}
          onChange={(e) => setSortOrder(Number(e.target.value))}
          className="px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
        />
        <input
          type="text"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="md:col-span-2 px-3 py-2 text-sm border border-[#E6E2DA]"
        />
        <div className="md:col-span-2 flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Cover Image URL / Path"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            className="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono-num border border-[#E6E2DA]"
          />
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0B0B0D] text-xs font-medium hover:bg-[#0B0B0D] hover:text-white transition-colors cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{uploadingCover ? 'Uploading...' : 'Upload Cover'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleCoverUpload}
              className="hidden"
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
          Feature on Homepage Department Grid
        </label>
        <div className="flex gap-2 justify-end">
          {editingId && (
            <button type="button" onClick={resetForm} className="px-4 py-2 border border-[#E6E2DA] text-xs cursor-pointer">
              Cancel
            </button>
          )}
          <button type="submit" className="px-5 py-2 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer">
            {editingId ? 'Update Category' : 'Add Category'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#E6E2DA] divide-y divide-[#F2EFE9]">
        {categories.map((cat) => (
          <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {cat.image && (
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-11 h-11 object-cover border border-[#E6E2DA] shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#0B0B0D]">
                  {cat.name} <span className="font-mono-num text-xs text-[#78746C]">/{cat.slug}</span>
                </p>
                <p className="text-xs text-[#52504C] truncate">{cat.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingId(cat.id);
                  setName(cat.name);
                  setDescription(cat.description);
                  setImage(cat.image);
                  setFeatured(cat.featured);
                  setSortOrder(cat.sortOrder);
                }}
                aria-label={`Edit category ${cat.name}`}
                className="p-1.5 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteCategoryDoc(cat.id);
                  await onRefresh();
                  onToast(`Deleted category ${cat.name}.`);
                }}
                aria-label={`Delete category ${cat.name}`}
                className="p-1.5 text-[#52504C] hover:text-[#A33B2E] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminInventoryPanel: React.FC<{
  products: Product[];
  lowStockThreshold?: number;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({ products, lowStockThreshold = 10, onRefresh, onToast }) => {
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'ALL' | 'LOW' | 'OUT' | 'HEALTHY'>('ALL');

  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= lowStockThreshold);
  const outOfStockProducts = products.filter((p) => p.stock <= 0);

  const visibleProducts = products.filter((p) => {
    if (filterMode === 'OUT') return p.stock <= 0;
    if (filterMode === 'LOW') return p.stock > 0 && p.stock <= lowStockThreshold;
    if (filterMode === 'HEALTHY') return p.stock > lowStockThreshold;
    return true;
  });

  const commitStock = async (p: Product, nextStock: number) => {
    setSavingId(p.id);
    try {
      await updateProductStock(p, nextStock);
      setDrafts((prev) => ({ ...prev, [p.id]: nextStock }));
      await onRefresh();
      onToast(`Updated stock for ${p.name} to ${nextStock}.`, 'success');
    } catch {
      onToast('Unable to update stock right now. Please try again.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Warehouse & Availability</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Inventory Management</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Track live stock units, respond to low-stock alerts (≤ {lowStockThreshold} units), and toggle availability.
        </p>
      </div>

      {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
        <div className="p-4 bg-[#FDF6E8] border border-[#E5CFA0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B4E16]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Stock Attention Needed:</strong> {outOfStockProducts.length} out-of-stock item(s) and{' '}
              {lowStockProducts.length} low-stock item(s) below your threshold of {lowStockThreshold} units.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFilterMode(outOfStockProducts.length > 0 ? 'OUT' : 'LOW')}
            className="px-3 py-1 bg-[#0B0B0D] text-white font-medium cursor-pointer"
          >
            Inspect Alerts
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            { key: 'ALL', label: `All SKUs (${products.length})` },
            { key: 'LOW', label: `Low Stock (${lowStockProducts.length})` },
            { key: 'OUT', label: `Out of Stock (${outOfStockProducts.length})` },
            {
              key: 'HEALTHY',
              label: `In Stock (${products.length - lowStockProducts.length - outOfStockProducts.length})`,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilterMode(item.key)}
            className={`px-3.5 py-2 border font-medium transition-colors cursor-pointer ${
              filterMode === item.key
                ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                : 'bg-white text-[#52504C] border-[#E6E2DA] hover:border-[#0B0B0D]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E6E2DA] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E6E2DA] text-xs text-[#6B6760] bg-[#FAFAF8]">
              <th className="py-3 px-4 font-medium">SKU</th>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Availability</th>
              <th className="py-3 px-4 font-medium text-right">Stock Units</th>
              <th className="py-3 px-4 font-medium text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EFE9]">
            {visibleProducts.map((p) => {
              const currentVal = drafts[p.id] ?? p.stock;
              const isSaving = savingId === p.id;
              return (
                <tr key={p.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4 font-mono-num text-xs text-[#52504C]">{p.sku}</td>
                  <td className="py-3 px-4 font-medium text-[#0B0B0D] text-xs sm:text-sm">{p.name}</td>
                  <td className="py-3 px-4 text-xs">
                    {p.stock === 0 ? (
                      <span className="inline-block px-2 py-0.5 bg-[#FDF2F2] border border-[#ECC8C4] text-[#A33B2E] font-medium">
                        Out of Stock
                      </span>
                    ) : p.stock <= lowStockThreshold ? (
                      <span className="inline-block px-2 py-0.5 bg-[#FDF6E8] border border-[#E8D5AE] text-[#8A6724] font-medium">
                        Low Stock
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 bg-[#EEF6F0] border border-[#C9E2CF] text-[#245A31] font-medium">
                        Available
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={currentVal}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [p.id]: Math.max(0, Number(e.target.value)) }))
                      }
                      aria-label={`Stock level for ${p.name}`}
                      className="w-24 px-2.5 py-1 text-right font-mono-num text-sm border border-[#E6E2DA]"
                    />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => commitStock(p, currentVal + 10)}
                        className="px-2.5 py-1.5 border border-[#E6E2DA] text-[11px] font-mono-num hover:border-[#0B0B0D] cursor-pointer"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => commitStock(p, p.stock === 0 ? 15 : 0)}
                        className="px-2.5 py-1.5 border border-[#E6E2DA] text-[11px] text-[#52504C] hover:border-[#0B0B0D] cursor-pointer"
                      >
                        {p.stock === 0 ? 'Restock' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => commitStock(p, currentVal)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0B0B0D] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Save
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
