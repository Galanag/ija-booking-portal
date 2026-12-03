import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useCurrency } from '../lib/currency';
import ProductImage from '../components/ProductImage';
import { getImageUrl } from '../lib/utils';
import api, { apiUrl } from '../lib/api';

const CHILD_CATEGORY_LABELS = {
  'All Beach Activity': 'Beach Activities',
  'ALCOHOLIC BEVERAGE BOTTLE': 'Alcoholic Beverage (Bottle)',
  'ALCOHOLIC BEVERAGE SHOOT': 'Alcoholic Beverage (Shoot)',
  'Barbique and buffet': 'BBQ & Buffet',
  'Beer and Softdrink': 'Beer & Softdrink',
  'Hot Drink': 'Hot Drinks',
  'soft Drink': 'Soft Drinks',
  softDrink: 'Soft Drinks',
  'Juice': 'Juice',
  JUICE: 'Juice',
};

const CATEGORY_LABELS = {
  'All Beach Activity': 'Beach Activities',
  'ALCOHOLIC BEVERAGE BOTTLE': 'Alcoholic Beverage (Bottle)',
  'ALCOHOLIC BEVERAGE SHOOT': 'Alcoholic Beverage (Shoot)',
  'Barbique and buffet': 'BBQ & Buffet',
  'Beer and Softdrink': 'Beer & Softdrink',
  'Hot Drink': 'Hot Drinks',
  'soft Drink': 'Soft Drinks',
  softDrink: 'Soft Drinks',
};

const PARENT_CATEGORY_BADGE = {
  Food: 'bg-rose-50 text-rose-700 border-rose-200',
  Beverage: 'bg-sky-50 text-sky-700 border-sky-200',
  Other: 'bg-slate-50 text-slate-700 border-slate-200',
};

const PARENT_CATEGORY_DOT = {
  Food: 'bg-rose-500',
  Beverage: 'bg-sky-500',
  Other: 'bg-slate-500',
};

function normalizeBranch(branch) {
  if (!branch) return '';
  const b = String(branch).toLowerCase();
  if (b === 'langano') return 'Langano';
  if (b === 'shabale') return 'Shabale';
  return branch;
}

function normalizeParentCategory(p) {
  if (!p) return '';
  const s = String(p).toLowerCase();
  if (s === 'food') return 'Food';
  if (s === 'beverage') return 'Beverage';
  if (s === 'other') return 'Other';
  return p;
}

function labelForCategory(cat) {
  return CATEGORY_LABELS[cat] || cat;
}

function labelForChild(cat) {
  return CHILD_CATEGORY_LABELS[cat] || cat;
}

function perLabel(uom) {
  const u = (uom || '').toLowerCase();
  if (!u || u === 'pcs') return null;
  if (u === 'bottle') return 'per bottle';
  if (u === 'cup' || u === 'cups') return 'per cup';
  if (u === 'piece' || u === 'pieces') return 'per piece';
  if (u === 'glass') return 'per glass';
  if (u === 'kg') return 'per kg';
  return `per ${u}`;
}

function parseURLFilters(query) {
  const q = query || {};
  return {
    branch: normalizeBranch(q.branch || 'All') || 'All',
    parent: normalizeParentCategory(q.parent_category || 'All') || 'All',
    cat: q.category || '',
    search: q.q || '',
  };
}

function formatUpdatedAgo(date) {
  if (!date) return '';
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

function slugId(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function MenuPage() {
  const { formatPrice } = useCurrency();
  const router = useRouter();

  const [branch, setBranch] = useState('All');
  const [parentCategory, setParentCategory] = useState('All');
  const [childCategory, setChildCategory] = useState('');
  const [search, setSearch] = useState('');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filtersHydrated, setFiltersHydrated] = useState(false);

  const loadMenu = useCallback(() => {
    setLoading(true);
    setError(null);
    let cancelled = false;
    api
      .get(apiUrl('/menu'))
      .then((res) => {
        if (cancelled) return;
        const normalized = res.data.map((p) => ({
          ...p,
          branch: normalizeBranch(p.branch),
          price: Number(p.price),
          base_price: p.base_price == null ? null : Number(p.base_price),
          parentCategory: normalizeParentCategory(p.parent_category),
          is_active: Number(p.is_active) === 1,
        }));
        setProducts(normalized);
        setLastUpdated(new Date());
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Failed to load menu');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadMenu();
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [loadMenu, retryTick]);

  // Sync filters from URL on mount + when router query changes
  useEffect(() => {
    if (!router.isReady) return;
    const q = parseURLFilters(router.query);
    setBranch(q.branch);
    setParentCategory(q.parent);
    setChildCategory(q.cat);
    setSearch(q.search);
    setFiltersHydrated(true);
  }, [router.isReady, router.query]);

  // Sync filters to URL
  useEffect(() => {
    if (!router.isReady || !filtersHydrated) return;
    const q = {};
    if (branch && branch !== 'All') q.branch = branch.toLowerCase();
    if (parentCategory && parentCategory !== 'All') q.parent_category = parentCategory;
    if (childCategory) q.category = childCategory;
    if (search && search.trim()) q.q = search.trim();
    const queryStr = Object.keys(q).length
      ? `?${new URLSearchParams(q).toString()}`
      : '';
    const newUrl = `/menu${queryStr}`;
    if (router.asPath !== newUrl) {
      router.replace(newUrl, undefined, { scroll: false });
    }
  }, [branch, parentCategory, childCategory, search, router, filtersHydrated]);

  // Counts
  const counts = useMemo(() => {
    const branchCounts = new Map();
    for (const p of products) {
      branchCounts.set(p.branch, (branchCounts.get(p.branch) || 0) + 1);
    }
    return branchCounts;
  }, [products]);

  const parentCounts = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (branch !== 'All' && p.branch !== branch) continue;
      map.set(p.parentCategory, (map.get(p.parentCategory) || 0) + 1);
    }
    return map;
  }, [products, branch]);

  const childCounts = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (branch !== 'All' && p.branch !== branch) continue;
      if (parentCategory !== 'All' && p.parentCategory !== parentCategory) continue;
      map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    return map;
  }, [products, branch, parentCategory]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.is_active) return false;
      if (branch !== 'All' && p.branch !== branch) return false;
      if (parentCategory !== 'All' && p.parentCategory !== parentCategory) return false;
      if (childCategory && p.category !== childCategory) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, branch, parentCategory, childCategory, search]);

  const groupedProducts = useMemo(() => {
    if (branch !== 'All') return null;
    const groups = new Map();
    for (const p of filteredProducts) {
      if (!groups.has(p.branch)) groups.set(p.branch, []);
      groups.get(p.branch).push(p);
    }
    return groups;
  }, [filteredProducts, branch]);

  const activeChildCategories = useMemo(() => {
    const set = new Set();
    for (const p of products) {
      if (branch !== 'All' && p.branch !== branch) continue;
      if (parentCategory !== 'All' && p.parentCategory !== parentCategory) continue;
      set.add(p.category);
    }
    return [...set].sort((a, b) => labelForChild(a).localeCompare(labelForChild(b)));
  }, [products, branch, parentCategory]);

  const activeFilters = useMemo(() => {
    const arr = [];
    if (branch !== 'All') arr.push({ key: 'branch', label: `Branch: ${branch}`, onClear: () => setBranch('All') });
    if (parentCategory !== 'All') arr.push({ key: 'parent', label: `Category: ${parentCategory}`, onClear: () => setParentCategory('All') });
    if (childCategory) arr.push({ key: 'cat', label: `Child: ${labelForChild(childCategory)}`, onClear: () => setChildCategory('') });
    if (search.trim()) arr.push({ key: 'q', label: `Search: "${search.trim()}"`, onClear: () => setSearch('') });
    return arr;
  }, [branch, parentCategory, childCategory, search]);

  const hasActiveFilters = activeFilters.length > 0;

  const resetFilters = useCallback(() => {
    setBranch('All');
    setParentCategory('All');
    setChildCategory('');
    setSearch('');
  }, []);

  const openDrawer = () => setDrawerOpen(true);
  const closeDrawer = () => setDrawerOpen(false);

  const heroTitle =
    branch === 'Langano' ? 'Langano Menu' : branch === 'Shabale' ? 'Shabale Menu' : 'Our Menu';

  const totalCategories = useMemo(() => new Set(products.map((p) => p.category)).size, [products]);

  return (
    <>
      <Head>
        <title>Menu – Ija Developer Tourism Destinations</title>
        <meta name="description" content="Browse our full food and beverage menu for Langano and Shabale (Wabe Shabale)." />
      </Head>

      <div className="min-h-screen bg-gray-50/50 pb-20">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          {/* Header & Stats Section */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-8 gap-6 border-b border-gray-200 pb-8">
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-brand-primary mb-2">{heroTitle}</h1>
              <p className="text-gray-600 max-w-2xl text-sm md:text-base">
                Explore dishes and drinks from Langano and Wabe Shabale. Prices are in ETB and include 15% VAT + 5% service charge.
              </p>
            </div>
            
            <div className="flex gap-3 sm:gap-4 shrink-0">
              <div className="bg-white border border-gray-200 rounded-xl px-5 py-3 text-center shadow-sm min-w-[100px]">
                <div className="text-xl font-bold text-brand-green">{filteredProducts.length}</div>
                <div className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider font-medium mt-1">Items</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl px-5 py-3 text-center shadow-sm min-w-[100px]">
                <div className="text-xl font-bold text-brand-green">{totalCategories}</div>
                <div className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider font-medium mt-1">Categories</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl px-5 py-3 text-center shadow-sm min-w-[100px]">
                <div className="text-xl font-bold text-brand-green">{counts.size}</div>
                <div className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider font-medium mt-1">Branches</div>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
            
            {/* Left Sidebar (Desktop) */}
            <aside className="hidden lg:block w-[280px] shrink-0 sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 pb-8 custom-scrollbar">
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <FilterPanel
                  products={products}
                  counts={counts}
                  parentCounts={parentCounts}
                  childCounts={childCounts}
                  activeChildCategories={activeChildCategories}
                  activeFilters={activeFilters}
                  hasActiveFilters={hasActiveFilters}
                  branch={branch}
                  parentCategory={parentCategory}
                  childCategory={childCategory}
                  search={search}
                  onBranchChange={(v) => { setBranch(v); setChildCategory(''); }}
                  onParentChange={(v) => { setParentCategory(v); setChildCategory(''); }}
                  onChildChange={(v) => setChildCategory(v)}
                  onSearchChange={(v) => setSearch(v)}
                  onClearAll={resetFilters}
                />
              </div>
            </aside>

            {/* Right Content (Grid) */}
            <main className="flex-1 w-full min-w-0">
              
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-gray-800">
                  {branch === 'All' ? 'All Branches' : branch}
                </h2>
                <span className="text-sm text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200 shadow-sm">
                  Showing {filteredProducts.length} products
                  {lastUpdated ? <span className="ml-1 text-gray-400 text-xs hidden sm:inline">· updated {formatUpdatedAgo(lastUpdated)}</span> : null}
                </span>
              </div>

              {loading ? (
                <SkeletonGrid count={12} />
              ) : error ? (
                <ErrorCard message={error} onRetry={() => setRetryTick((t) => t + 1)} />
              ) : filteredProducts.length === 0 ? (
                <EmptyState onClear={resetFilters} />
              ) : (
                <div className="w-full">
                  {groupedProducts ? (
                    [...groupedProducts.entries()].map(([branchName, items]) => (
                      <BranchSection
                        key={branchName}
                        branchName={branchName}
                        items={items}
                        formatPrice={formatPrice}
                      />
                    ))
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 w-full">
                      {filteredProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          formatPrice={formatPrice}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </main>
          </div>
        </div>

        {/* Mobile FAB - Bottom Right */}
        <div className="lg:hidden fixed bottom-6 right-6 z-40">
          <button
            onClick={openDrawer}
            className="flex items-center gap-2 px-5 py-3.5 rounded-full shadow-2xl backdrop-blur-md bg-white/80 border border-white/50 text-gray-800 font-semibold active:scale-95 transition-transform"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
            Filters
            {hasActiveFilters && (
              <span className="bg-brand-gold text-white text-xs px-2 py-0.5 rounded-full ml-1">
                {activeFilters.length}
              </span>
            )}
          </button>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <Drawer onClose={closeDrawer}>
            <div className="p-4 h-full flex flex-col">
               <div className="flex-1 overflow-y-auto">
                  <FilterPanel
                    products={products}
                    counts={counts}
                    parentCounts={parentCounts}
                    childCounts={childCounts}
                    activeChildCategories={activeChildCategories}
                    activeFilters={activeFilters}
                    hasActiveFilters={hasActiveFilters}
                    branch={branch}
                    parentCategory={parentCategory}
                    childCategory={childCategory}
                    search={search}
                    onBranchChange={(v) => { setBranch(v); setChildCategory(''); }}
                    onParentChange={(v) => { setParentCategory(v); setChildCategory(''); }}
                    onChildChange={(v) => setChildCategory(v)}
                    onSearchChange={(v) => setSearch(v)}
                    onClearAll={resetFilters}
                  />
               </div>
               <div className="pt-4 border-t border-gray-100 shrink-0">
                  <button
                    type="button"
                    className="w-full bg-brand-green text-white font-bold py-3 rounded-lg shadow-md active:scale-95 transition-transform"
                    onClick={closeDrawer}
                  >
                    Apply Filters
                  </button>
               </div>
            </div>
          </Drawer>
        )}
      </div>
    </>
  );
}

function FilterPanel({
  products,
  counts,
  parentCounts,
  childCounts,
  activeChildCategories,
  activeFilters,
  hasActiveFilters,
  branch,
  parentCategory,
  childCategory,
  search,
  onBranchChange,
  onParentChange,
  onChildChange,
  onSearchChange,
  onClearAll,
}) {
  const branchOptions = ['All', ...Array.from(counts.keys()).sort()];
  const parentOptions = ['All', 'Food', 'Beverage', 'Other'];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800">Filters</h2>
        {hasActiveFilters && (
          <button type="button" className="text-xs text-brand-primary hover:underline font-medium" onClick={onClearAll}>
            Clear all
          </button>
        )}
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {activeFilters.map((f) => (
            <span key={f.key} className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-700 border border-gray-200 rounded-md px-2 py-1">
              {f.label}
              <button type="button" onClick={f.onClear} className="hover:text-red-500 ml-1 font-bold">✕</button>
            </span>
          ))}
        </div>
      )}

      <div className="mb-5">
        <label htmlFor="menu-search" className="block text-sm font-semibold text-gray-700 mb-1.5">Search</label>
        <input
          id="menu-search"
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-green focus:border-brand-green outline-none transition"
        />
      </div>

      <div className="mb-5">
        <p className="block text-sm font-semibold text-gray-700 mb-1.5">Branch</p>
        <div className="space-y-1">
          {branchOptions.map((b) => {
            const checked = branch === b;
            const count = b === 'All' ? products.length : counts.get(b) || 0;
            return (
              <label key={`branch-${b}`} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${checked ? 'bg-brand-green/10 text-brand-primary font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
                <input type="radio" name="branch-filter" checked={checked} onChange={() => onBranchChange(b)} className="accent-brand-primary w-4 h-4" />
                <span className="flex-1">{b}</span>
                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{count}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mb-5">
        <p className="block text-sm font-semibold text-gray-700 mb-1.5">Parent Category</p>
        <div className="space-y-1">
          {parentOptions.map((c) => {
            const checked = parentCategory === c;
            const count = c === 'All' ? products.filter((p) => branch === 'All' || p.branch === branch).length : parentCounts.get(c) || 0;
            return (
              <label key={`parent-${c}`} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${checked ? 'bg-brand-green/10 text-brand-primary font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
                <input type="radio" name="parent-filter" checked={checked} onChange={() => onParentChange(c)} className="accent-brand-primary w-4 h-4" />
                {PARENT_CATEGORY_DOT[c] && <span className={`w-2.5 h-2.5 rounded-full ${PARENT_CATEGORY_DOT[c]}`} />}
                <span className="flex-1">{c}</span>
                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{count}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mb-4">
        <p className="block text-sm font-semibold text-gray-700 mb-1.5">Child Category</p>
        {activeChildCategories.length === 0 ? (
          <p className="text-xs text-gray-400 italic">No subcategories available</p>
        ) : (
          <div className="max-h-64 overflow-y-auto pr-2 space-y-1 custom-scrollbar">
            {activeChildCategories.map((c) => {
              const count = childCounts.get(c) || 0;
              const checked = childCategory === c;
              return (
                <label key={`child-${c}`} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${checked ? 'bg-brand-green/10 text-brand-primary font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
                  <input type="checkbox" checked={checked} onChange={() => onChildChange(checked ? '' : c)} className="accent-brand-primary rounded w-4 h-4" />
                  <span className="flex-1 truncate" title={labelForChild(c)}>{labelForChild(c)}</span>
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{count}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductCard({ product, formatPrice }) {
  const uomLabel = perLabel(product.uom);
  const parentBadge = PARENT_CATEGORY_BADGE[product.parentCategory] || 'bg-gray-50 text-gray-700 border-gray-200';
  
  const img = product.image_url ? (
    <img src={getImageUrl(product.image_url)} alt={product.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
  ) : (
    <div className="w-full h-full flex items-center justify-center text-5xl bg-gray-50 group-hover:scale-105 transition-transform duration-500">
      {product.emoji || '🍽️'}
    </div>
  );

  return (
    <article className="group bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col h-full hover:shadow-lg transition-all duration-300 hover:border-brand-gold/30">
      <div className="w-full aspect-[4/3] overflow-hidden bg-gray-100 border-b border-gray-100 relative">
        {img}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <h3 className="text-sm font-bold text-gray-900 line-clamp-2 min-h-[40px] leading-tight mb-2" title={product.name}>
          {product.name}
        </h3>
        
        <div className="flex flex-wrap gap-1.5 mb-4 mt-1">
          {product.parentCategory && (
            <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-1 rounded-md border ${parentBadge}`}>
              {product.parentCategory}
            </span>
          )}
          <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-1 rounded-md border ${product.branch === 'Langano' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-purple-50 text-purple-700 border-purple-200'}`}>
            {product.branch}
          </span>
        </div>

        <div className="mt-auto pt-3 border-t border-gray-100 flex justify-between items-end w-full">
          <div className="text-lg font-extrabold text-brand-green">
            {formatPrice(product.price)}
          </div>
          {uomLabel && (
            <span className="text-[11px] font-medium text-gray-500 mb-0.5">
              {uomLabel}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function BranchSection({ branchName, items, formatPrice }) {
  return (
    <div className="mb-10 w-full">
      <h2 className="text-xl font-bold text-gray-800 mb-4 pb-2 border-b border-gray-200">{branchName}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 w-full">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} formatPrice={formatPrice} />
        ))}
      </div>
    </div>
  );
}

function SkeletonGrid({ count = 12 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 w-full">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="w-full aspect-[4/3] bg-gray-100 animate-pulse" />
          <div className="p-4 space-y-3">
            <div className="h-4 bg-gray-100 rounded animate-pulse w-3/4" />
            <div className="h-4 bg-gray-100 rounded animate-pulse w-1/2" />
            <div className="pt-3 border-t border-gray-100 mt-auto">
               <div className="h-5 bg-gray-100 rounded animate-pulse w-1/3" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ onClear }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-gray-200 border-dashed w-full">
      <div className="text-5xl mb-4 opacity-50">🍽️</div>
      <h2 className="text-xl font-bold text-gray-700">No products found</h2>
      <p className="text-sm text-gray-500 mt-2 mb-6 text-center max-w-sm">We couldn't find any items matching your current filters.</p>
      <button type="button" className="px-6 py-2.5 bg-brand-green text-white font-medium rounded-lg shadow hover:bg-brand-green/90 transition" onClick={onClear}>
        Clear all filters
      </button>
    </div>
  );
}

function ErrorCard({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 bg-red-50 rounded-xl border border-red-200 w-full">
      <div className="text-4xl mb-4">⚠️</div>
      <h2 className="text-xl font-bold text-red-800">Failed to load menu</h2>
      <p className="text-sm text-red-600 mt-2 mb-6">{message}</p>
      <button type="button" className="px-6 py-2.5 bg-red-600 text-white font-medium rounded-lg shadow hover:bg-red-700 transition" onClick={onRetry}>
        Try Again
      </button>
    </div>
  );
}

function Drawer({ onClose, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white h-full shadow-2xl flex flex-col animate-slide-in-right">
        <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
          <span className="text-lg font-bold text-gray-800">Filters</span>
          <button type="button" onClick={onClose} className="p-2 bg-gray-100 rounded-full text-gray-600 hover:bg-gray-200 transition">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}