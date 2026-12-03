import React, { useEffect, useMemo, useRef, useState } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';
const COLLECTIONS_API_URL = `${API_BASE_URL}/api/v1/collections/`;
const COLLECTIONS_CACHE_KEY = 'linoleum_collections_cache_v1';
const COLLECTIONS_CACHE_TTL_MS = 5 * 60 * 1000;
const COLLECTION_PAGE_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_SORT = 'price_desc';
const PRODUCT_PAGE_SIZE = 100;
const RETRY_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 700;
const RETRY_MAX_DELAY_MS = 2400;
const MIN_ERROR_DELAY_MS = 6000;
const MIN_SKELETON_MS = 500;
const COLLECTION_DETAIL_CACHE_PREFIX = 'linoleum_collection_detail_v1_';
const COLLECTION_CATEGORIES_CACHE_PREFIX = 'linoleum_collection_categories_v1_';
const CATEGORY_PRODUCTS_CACHE_PREFIX = 'linoleum_category_products_v1_';
const PRODUCT_DETAIL_CACHE_PREFIX = 'linoleum_product_detail_v1_';
const CONTACT_PHONES = ['+79178527248', '+79178546819'];
const CONTACT_EMAIL = 'linoleum-nk@mail.ru';
const VK_GROUP_URL = import.meta.env.VITE_VK_GROUP_URL ?? 'https://vk.com/linoleumnk';
const STORE_ADDRESS =
  'г. Нижнекамск, ул. Ахтубинская 5в, Центральный рынок, мебельный ряд, павильон №515';
const YANDEX_MAP_URL = `https://yandex.ru/map-widget/v1/?z=16&text=${encodeURIComponent(
  STORE_ADDRESS
)}`;
const HERO_BACKGROUND_IMAGES = ['/image/img1.webp', '/image/img2.webp', '/image/img3.webp'];
const TAG_ICON_MAP = {
  'Защитный лак Titan': '🛡️',
  'Прочный': '💪',
  'Повышенная износостойкость': '🧱',
  'Подходит для теплых полов': '♨️',
  'Защитный лак Extreme Protection': '🔰',
  "Эффект 'Живая структура'": '🌿',
  'Устойчивый к перепадам температур': '🌡️',
  'Улучшенная тепло- и звукоизоляция': '🔇',
  'Влагостойкий': '💧',
  'Быстрая и простая укладка': '⚡',
  'Лёгкий уход': '✨',
};
const DEFAULT_PAGE_TITLE = 'Линолеум-НК | Линолеум в Нижнекамске';
const DEFAULT_PAGE_DESCRIPTION =
  'Линолеум и напольные покрытия в Нижнекамске: коллекции, товары, цены и подбор под ваш объект.';
const SITE_ORIGIN =
  import.meta.env.VITE_SITE_ORIGIN ?? window.location.origin;

function formatImageUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${window.location.origin}${url}`;
}

function readCollectionsCache() {
  const parsed = readCache(COLLECTIONS_CACHE_KEY, COLLECTIONS_CACHE_TTL_MS);
  if (!parsed || !Array.isArray(parsed.items)) return null;
  return parsed.items;
}

function writeCollectionsCache(items) {
  writeCache(COLLECTIONS_CACHE_KEY, { items });
}

function readCache(key, ttlMs) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > ttlMs) return null;
    return parsed.payload ?? null;
  } catch {
    return null;
  }
}

function writeCache(key, payload) {
  try {
    localStorage.setItem(key, JSON.stringify({ payload, ts: Date.now() }));
  } catch {
    // ignore storage errors
  }
}

function collectionDetailCacheKey(collectionId) {
  return `${COLLECTION_DETAIL_CACHE_PREFIX}${collectionId}`;
}

function collectionCategoriesCacheKey(collectionId) {
  return `${COLLECTION_CATEGORIES_CACHE_PREFIX}${collectionId}`;
}

function categoryProductsCacheKey(categoryId, sort) {
  return `${CATEGORY_PRODUCTS_CACHE_PREFIX}${categoryId}_${sort}`;
}

function productDetailCacheKey(productId) {
  return `${PRODUCT_DETAIL_CACHE_PREFIX}${productId}`;
}

function parseItems(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function truncateText(value, maxLength) {
  if (!value) return '';
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength).trimEnd()}...`;
}

function getCollectionIdFromUrl() {
  const match = window.location.pathname.match(
    /^\/catalog\/(\d+)(?:\/category\/\d+)?\/?$/
  );
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function getCategoryIdFromUrl() {
  const match = window.location.pathname.match(
    /^\/catalog\/\d+\/category\/(\d+)\/?$/
  );
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function getProductIdFromUrl() {
  const match = window.location.pathname.match(/^\/product\/(\d+)\/?$/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function setPath(pathname, replace = false) {
  const nextUrl = pathname;
  if (replace) {
    window.history.replaceState({}, '', nextUrl);
    return;
  }
  window.history.pushState({}, '', nextUrl);
}

function getCanonicalUrl(pathname = window.location.pathname) {
  return `${SITE_ORIGIN}${pathname}`;
}

function getDescriptionFromText(value, fallback) {
  const normalized = (value ?? '').trim();
  if (!normalized) return fallback;
  return normalized.length > 160 ? `${normalized.slice(0, 157).trimEnd()}...` : normalized;
}

function upsertMetaTag(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

function updateDocumentMeta({ title, description, canonical, ogType = 'website' }) {
  document.title = title;
  upsertMetaTag('meta[name="description"]', {
    name: 'description',
    content: description,
  });
  upsertMetaTag('meta[name="robots"]', {
    name: 'robots',
    content: 'index,follow',
  });
  upsertMetaTag('link[rel="canonical"]', {
    rel: 'canonical',
    href: canonical,
  });
  upsertMetaTag('meta[property="og:site_name"]', {
    property: 'og:site_name',
    content: 'Линолеум-НК',
  });
  upsertMetaTag('meta[property="og:title"]', {
    property: 'og:title',
    content: title,
  });
  upsertMetaTag('meta[property="og:description"]', {
    property: 'og:description',
    content: description,
  });
  upsertMetaTag('meta[property="og:type"]', {
    property: 'og:type',
    content: ogType,
  });
  upsertMetaTag('meta[property="og:url"]', {
    property: 'og:url',
    content: canonical,
  });
  upsertMetaTag('meta[name="twitter:card"]', {
    name: 'twitter:card',
    content: 'summary_large_image',
  });
}

const MAIN_SKELETON_COUNT = 4;
const PRODUCT_SKELETON_COUNT = 4;

function sleep(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };

    if (signal?.aborted) {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    signal?.addEventListener('abort', onAbort);
  });
}

async function fetchJsonWithRetry(url, signal) {
  const startedAt = Date.now();
  let attempt = 0;
  let delayMs = RETRY_BASE_DELAY_MS;

  while (attempt < RETRY_ATTEMPTS) {
    try {
      const response = await fetch(url, { signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      attempt += 1;

      if (attempt >= RETRY_ATTEMPTS) {
        const elapsed = Date.now() - startedAt;
        const waitMs = Math.max(0, MIN_ERROR_DELAY_MS - elapsed);
        await sleep(waitMs, signal);
        throw err;
      }

      await sleep(delayMs, signal);
      delayMs = Math.min(
        Math.round(delayMs * 1.7),
        RETRY_MAX_DELAY_MS
      );
    }
  }

  throw new Error('Retry attempts exhausted.');
}

async function fetchProductsByCategory(categoryId, sort, signal) {
  let page = 1;
  let totalPages = 1;
  let total = 0;
  const items = [];

  while (page <= totalPages) {
    const params = new URLSearchParams({
      sort,
      page: String(page),
      page_size: String(PRODUCT_PAGE_SIZE),
    });
    const payload = await fetchJsonWithRetry(
      `${API_BASE_URL}/api/v1/categories/${categoryId}/products/?${params.toString()}`,
      signal
    );
    const pageItems = Array.isArray(payload?.items) ? payload.items : [];
    items.push(...pageItems);
    total = typeof payload?.total === 'number' ? payload.total : items.length;
    totalPages =
      typeof payload?.total_pages === 'number' ? payload.total_pages : 1;
    page += 1;
  }

  return { items, total };
}

async function withMinDelay(work, minMs) {
  const startedAt = Date.now();
  const result = await work();
  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, minMs - elapsed);
  if (remaining > 0) {
    await sleep(remaining);
  }
  return result;
}

export default function App() {
  const [activeCollectionId, setActiveCollectionId] = useState(
    getCollectionIdFromUrl()
  );
  const [activeCategoryId, setActiveCategoryId] = useState(
    getCategoryIdFromUrl()
  );
  const [activeProductId, setActiveProductId] = useState(getProductIdFromUrl());
  const [productReturnPath, setProductReturnPath] = useState(null);

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [collectionDetail, setCollectionDetail] = useState(null);
  const [categories, setCategories] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [categorySorts, setCategorySorts] = useState({});
  const [categoryProducts, setCategoryProducts] = useState({});
  const [productDetail, setProductDetail] = useState(null);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState('');
  const [productTab, setProductTab] = useState('specs');
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const searchBoxRef = useRef(null);
  const searchInputRef = useRef(null);

  const activeCategory = categories.find(
    (category) => category.id === activeCategoryId
  );
  const activeCategorySort = categorySorts[activeCategoryId] ?? DEFAULT_SORT;
  const activeCategoryProducts = categoryProducts[activeCategoryId] ?? {
    items: [],
    total: 0,
    loading: true,
    error: '',
  };
  const isProductPage = activeProductId !== null;
  const isCategoryProductsPage = activeCategoryId !== null && !isProductPage;
  const isCollectionPage =
    activeCollectionId !== null && !isCategoryProductsPage && !isProductPage;

  useEffect(() => {
    const onPopState = () => {
      setActiveCollectionId(getCollectionIdFromUrl());
      setActiveCategoryId(getCategoryIdFromUrl());
      setActiveProductId(getProductIdFromUrl());
      setProductReturnPath(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!contactModalOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setContactModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contactModalOpen]);

  useEffect(() => {
    const onClickOutside = (event) => {
      if (!searchBoxRef.current) return;
      if (!searchBoxRef.current.contains(event.target)) {
        setIsSearchOpen(false);
        setIsMobileSearchOpen(false);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    return () => window.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (
      activeCollectionId !== null ||
      activeProductId !== null ||
      HERO_BACKGROUND_IMAGES.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % HERO_BACKGROUND_IMAGES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeCollectionId, activeProductId]);

  useEffect(() => {
    const normalized = searchQuery.trim();
    if (normalized.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      try {
        setSearchLoading(true);
        const params = new URLSearchParams({
          query: normalized,
          limit: '8',
        });
        const response = await fetch(
          `${API_BASE_URL}/api/v1/products/search/?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const items = Array.isArray(payload?.items) ? payload.items : [];
        setSearchResults(items);
        setIsSearchOpen(true);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setSearchResults([]);
        }
      } finally {
        setSearchLoading(false);
      }
    }, 260);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    if (activeCollectionId !== null || activeProductId !== null) {
      return;
    }

    const controller = new AbortController();
    const cached = readCollectionsCache();
    if (cached) {
      setCollections(cached);
      setLoading(false);
    }

    async function loadCollections() {
      try {
        if (!cached) setLoading(true);
        const payload = await withMinDelay(
          () => fetchJsonWithRetry(COLLECTIONS_API_URL, controller.signal),
          MIN_SKELETON_MS
        );
        const items = parseItems(payload);
        setCollections(items);
        writeCollectionsCache(items);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setError('Не удалось загрузить каталог.');
        }
      } finally {
        setLoading(false);
      }
    }

    loadCollections();
    return () => controller.abort();
  }, [activeCollectionId, activeProductId]);

  useEffect(() => {
    if (activeCollectionId === null) {
      return;
    }

    const controller = new AbortController();

    async function loadCollectionPage() {
      try {
        setDetailLoading(true);
        setDetailError('');
        setCollectionDetail(null);
        setCategories([]);
        setCategorySorts({});
        setCategoryProducts({});

        const cachedDetail = readCache(
          collectionDetailCacheKey(activeCollectionId),
          COLLECTION_PAGE_CACHE_TTL_MS
        );
        const cachedCategories = readCache(
          collectionCategoriesCacheKey(activeCollectionId),
          COLLECTION_PAGE_CACHE_TTL_MS
        );

        if (
          cachedDetail &&
          Array.isArray(cachedCategories) &&
          cachedCategories.length > 0
        ) {
          setCollectionDetail(cachedDetail);
          setCategories(cachedCategories);
          const cachedSorts = Object.fromEntries(
            cachedCategories.map((category) => [category.id, DEFAULT_SORT])
          );
          setCategorySorts(cachedSorts);
          setDetailLoading(false);
        }

        const [detailPayload, categoriesPayload] = await withMinDelay(
          () =>
            Promise.all([
              fetchJsonWithRetry(
                `${API_BASE_URL}/api/v1/collections/${activeCollectionId}/`,
                controller.signal
              ),
              fetchJsonWithRetry(
                `${API_BASE_URL}/api/v1/collections/${activeCollectionId}/categories/`,
                controller.signal
              ),
            ]),
          MIN_SKELETON_MS
        );
        const categoryItems = parseItems(categoriesPayload);

        setCollectionDetail(detailPayload);
        setCategories(categoryItems);
        writeCache(collectionDetailCacheKey(activeCollectionId), detailPayload);
        writeCache(collectionCategoriesCacheKey(activeCollectionId), categoryItems);

        const initialSorts = Object.fromEntries(
          categoryItems.map((category) => [category.id, DEFAULT_SORT])
        );
        setCategorySorts(initialSorts);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setDetailError('Не удалось загрузить коллекцию.');
        }
      } finally {
        setDetailLoading(false);
      }
    }

    loadCollectionPage();
    return () => controller.abort();
  }, [activeCollectionId]);

  useEffect(() => {
    if (activeCategoryId === null) return;

    const controller = new AbortController();
    const sort = categorySorts[activeCategoryId] ?? DEFAULT_SORT;

    async function loadCategoryProducts() {
      const cached = readCache(
        categoryProductsCacheKey(activeCategoryId, sort),
        COLLECTION_PAGE_CACHE_TTL_MS
      );
      if (cached) {
        setCategoryProducts((prev) => ({
          ...prev,
          [activeCategoryId]: {
            items: Array.isArray(cached.items) ? cached.items : [],
            total: typeof cached.total === 'number' ? cached.total : 0,
            loading: false,
            error: '',
          },
        }));
      } else {
        setCategoryProducts((prev) => ({
          ...prev,
          [activeCategoryId]: {
            items: [],
            total: 0,
            loading: true,
            error: '',
          },
        }));
      }

      try {
        const result = await withMinDelay(
          () => fetchProductsByCategory(activeCategoryId, sort, controller.signal),
          MIN_SKELETON_MS
        );
        writeCache(categoryProductsCacheKey(activeCategoryId, sort), result);
        setCategoryProducts((prev) => ({
          ...prev,
          [activeCategoryId]: {
            items: result.items,
            total: result.total,
            loading: false,
            error: '',
          },
        }));
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setCategoryProducts((prev) => ({
          ...prev,
          [activeCategoryId]: {
            items: [],
            total: 0,
            loading: false,
            error: 'Не удалось загрузить товары категории.',
          },
        }));
      }
    }

    loadCategoryProducts();
    return () => controller.abort();
  }, [activeCategoryId]);

  useEffect(() => {
    if (activeProductId === null) return;

    const controller = new AbortController();

    async function loadProductPage() {
      try {
        setProductLoading(true);
        setProductError('');

        const cached = readCache(
          productDetailCacheKey(activeProductId),
          COLLECTION_PAGE_CACHE_TTL_MS
        );
        if (cached) {
          setProductDetail(cached);
          setProductLoading(false);
        }

        const payload = await withMinDelay(
          () =>
            fetchJsonWithRetry(
              `${API_BASE_URL}/api/v1/products/${activeProductId}/`,
              controller.signal
            ),
          MIN_SKELETON_MS
        );
        setProductDetail(payload);
        writeCache(productDetailCacheKey(activeProductId), payload);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setProductError('Не удалось загрузить товар.');
        }
      } finally {
        setProductLoading(false);
      }
    }

    loadProductPage();
    return () => controller.abort();
  }, [activeProductId]);

  useEffect(() => {
    setProductTab('specs');
  }, [activeProductId]);

  useEffect(() => {
    document.documentElement.classList.add('js-enabled');

    const revealed = new WeakSet();

    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('[data-reveal]').forEach((element) => {
        element.classList.add('is-visible');
      });
      return undefined;
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || revealed.has(entry.target)) continue;
          revealed.add(entry.target);
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      },
      {
        threshold: 0.14,
        rootMargin: '0px 0px -8% 0px',
      }
    );

    const observeCandidate = (node) => {
      if (!(node instanceof Element)) return;
      if (node.matches('[data-reveal]')) revealObserver.observe(node);
      node.querySelectorAll('[data-reveal]').forEach((element) => {
        revealObserver.observe(element);
      });
    };

    document.querySelectorAll('[data-reveal]').forEach(observeCandidate);

    const mutationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach(observeCandidate);
      }
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      revealObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    if (isProductPage) {
      const title = productDetail
        ? `${productDetail.title} | Линолеум-НК`
        : 'Товар | Линолеум-НК';
      const description = productDetail
        ? getDescriptionFromText(
            productDetail.description,
            `${productDetail.title} - цена ${productDetail.price} ₽, ${productDetail.metric_unit || 'м²'}.`
          )
        : DEFAULT_PAGE_DESCRIPTION;
      updateDocumentMeta({
        title,
        description,
        canonical: getCanonicalUrl(),
        ogType: 'product',
      });
      return;
    }

    if (isCategoryProductsPage) {
      const title = activeCategory
        ? `${activeCategory.title} | Товары категории`
        : 'Товары категории | Линолеум-НК';
      const description = activeCategory
        ? getDescriptionFromText(
            activeCategory.description,
            `Товары из категории ${activeCategory.title}.`
          )
        : DEFAULT_PAGE_DESCRIPTION;
      updateDocumentMeta({
        title,
        description,
        canonical: getCanonicalUrl(),
        ogType: 'website',
      });
      return;
    }

    if (isCollectionPage) {
      const title = collectionDetail
        ? `${collectionDetail.title} | Коллекция линолеума`
        : 'Коллекция | Линолеум-НК';
      const description = collectionDetail
        ? getDescriptionFromText(
            collectionDetail.description,
            collectionDetail.short_description ||
              `${collectionDetail.title} - коллекция линолеума и напольных покрытий.`
          )
        : DEFAULT_PAGE_DESCRIPTION;
      updateDocumentMeta({
        title,
        description,
        canonical: getCanonicalUrl(),
        ogType: 'article',
      });
      return;
    }

    updateDocumentMeta({
      title: DEFAULT_PAGE_TITLE,
      description: DEFAULT_PAGE_DESCRIPTION,
      canonical: getCanonicalUrl('/'),
      ogType: 'website',
    });
  }, [
    activeCollectionId,
    activeProductId,
    activeCategory,
    isCategoryProductsPage,
    collectionDetail,
    isCollectionPage,
    isProductPage,
    productDetail,
  ]);

  const cards = useMemo(
    () =>
      collections.map((item) => ({
        id: item.id,
        title: item.title,
        shortDescription:
          item.short_description ||
          truncateText(
            item.description || 'Практичное покрытие для дома и бизнеса.',
            100
          ),
        image: formatImageUrl(item.media?.url || item.image_url || ''),
      })),
    [collections]
  );

  function openCollection(collectionId) {
    setPath(`/catalog/${collectionId}/`);
    setActiveCollectionId(collectionId);
    setActiveCategoryId(null);
    setActiveProductId(null);
    setProductReturnPath(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openCategory(collectionId, categoryId) {
    setPath(`/catalog/${collectionId}/category/${categoryId}/`);
    setActiveCollectionId(collectionId);
    setActiveCategoryId(categoryId);
    setActiveProductId(null);
    setProductReturnPath(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeCategoryProductsPage() {
    setPath(`/catalog/${activeCollectionId}/`, true);
    setActiveCategoryId(null);
    setActiveProductId(null);
    setProductReturnPath(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeCollectionPage() {
    setPath('/');
    setActiveCollectionId(null);
    setActiveCategoryId(null);
    setActiveProductId(null);
    setProductReturnPath(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openProduct(productId) {
    setProductReturnPath(window.location.pathname);
    setPath(`/product/${productId}/`);
    setActiveCollectionId(null);
    setActiveCategoryId(null);
    setActiveProductId(productId);
    setIsSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeProductPage() {
    if (productReturnPath) {
      window.history.back();
      return;
    }
    if (productDetail?.collection_id) {
      openCollection(productDetail.collection_id);
      return;
    }
    closeCollectionPage();
  }

  function openContactModal() {
    setContactModalOpen(true);
  }

  function closeContactModal() {
    setContactModalOpen(false);
  }

  async function handleSortChange(categoryId, nextSort) {
    setCategorySorts((prev) => ({ ...prev, [categoryId]: nextSort }));
    const cachedProducts = readCache(
      categoryProductsCacheKey(categoryId, nextSort),
      COLLECTION_PAGE_CACHE_TTL_MS
    );
    if (cachedProducts) {
      setCategoryProducts((prev) => ({
        ...prev,
        [categoryId]: {
          items: Array.isArray(cachedProducts.items) ? cachedProducts.items : [],
          total: typeof cachedProducts.total === 'number' ? cachedProducts.total : 0,
          loading: false,
          error: '',
        },
      }));
      return;
    }

    setCategoryProducts((prev) => ({
      ...prev,
      [categoryId]: {
        ...(prev[categoryId] ?? {}),
        loading: true,
        error: '',
      },
    }));

    try {
      const result = await withMinDelay(
        () => fetchProductsByCategory(categoryId, nextSort),
        MIN_SKELETON_MS
      );
      writeCache(categoryProductsCacheKey(categoryId, nextSort), result);
      setCategoryProducts((prev) => ({
        ...prev,
        [categoryId]: {
          items: result.items,
          total: result.total,
          loading: false,
          error: '',
        },
      }));
    } catch {
      setCategoryProducts((prev) => ({
        ...prev,
        [categoryId]: {
          items: [],
          total: 0,
          loading: false,
          error: 'Не удалось загрузить товары категории.',
        },
      }));
    }
  }

  function handleSortToggle(categoryId) {
    const currentSort = categorySorts[categoryId] ?? DEFAULT_SORT;
    const nextSort = currentSort === 'price_desc' ? 'price_asc' : 'price_desc';
    void handleSortChange(categoryId, nextSort);
  }

  const hasSearchDropdownContent =
    searchLoading ||
    searchResults.length > 0 ||
    (searchQuery.trim().length >= 2 && searchResults.length === 0);
  const showSearchDropdown = (isMobileSearchOpen || isSearchOpen) && hasSearchDropdownContent;
  const showPageLoadingOverlay =
    ((isCollectionPage || isCategoryProductsPage) && detailLoading) ||
    (isProductPage && productLoading) ||
    (!isCollectionPage && !isCategoryProductsPage && !isProductPage && loading && cards.length > 0);

  function toggleMobileSearch() {
    const nextState = !isMobileSearchOpen;
    setIsMobileSearchOpen(nextState);
    if (!nextState) {
      setIsSearchOpen(false);
      return;
    }
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="container topbar__inner">
          <button className="brand brand-btn" onClick={closeCollectionPage} type="button">
            linoleum-nk
          </button>
          <nav className="menu">
            {!isCollectionPage && !isCategoryProductsPage && !isProductPage ? (
              <a href="#contacts">Контакты</a>
            ) : null}
          </nav>
          <button
            aria-label={isMobileSearchOpen ? 'Скрыть поиск' : 'Открыть поиск'}
            className="search-mobile-toggle"
            onClick={toggleMobileSearch}
            type="button"
          >
            {isMobileSearchOpen ? '✕' : '⌕'}
          </button>
          <div className={`search-box ${isMobileSearchOpen ? 'search-box--mobile-open' : ''}`} ref={searchBoxRef}>
            <div className="search-box__input-wrap">
              <span className="search-box__icon">⌕</span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Поиск по товарам"
                value={searchQuery}
                onFocus={() => {
                  if (searchResults.length > 0 || searchQuery.trim().length >= 2) {
                    setIsSearchOpen(true);
                  }
                }}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
            {showSearchDropdown ? (
              <div className="search-dropdown">
                {searchLoading ? <p className="muted">Поиск...</p> : null}
                {!searchLoading && searchQuery.trim().length >= 2 && searchResults.length === 0 ? (
                  <p className="muted">Ничего не найдено</p>
                ) : null}
                {searchResults.map((item) => (
                  <button
                    className="search-item"
                    key={item.id}
                    type="button"
                    onClick={() => openProduct(item.id)}
                  >
                    <div className="search-item__media">
                      {item.media?.url ? (
                        <img src={formatImageUrl(item.media.url)} alt={item.title} />
                      ) : (
                        <div className="card__placeholder">linoleum-nk</div>
                      )}
                    </div>
                    <div className="search-item__body">
                      <p className="search-item__title">{item.title}</p>
                      <p className="search-item__price">{item.price} ₽</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <a
            className="header-social"
            href={VK_GROUP_URL}
            rel="noreferrer"
            target="_blank"
          >
            ВКонтакте
          </a>
        </div>
        {isMobileSearchOpen ? (
          <button
            aria-label="Закрыть поиск"
            className="search-mobile-backdrop skeleton"
            onClick={() => {
              setIsMobileSearchOpen(false);
              setIsSearchOpen(false);
            }}
            type="button"
          />
        ) : null}
      </header>

      {!isCollectionPage && !isCategoryProductsPage && !isProductPage ? (
        <main id="top">
          <section className="hero">
            <div className="hero__bg">
              {HERO_BACKGROUND_IMAGES.map((imageSrc, index) => (
                <div
                  aria-hidden="true"
                  className={`hero__bg-slide ${index === heroSlide ? 'is-active' : ''}`}
                  key={imageSrc}
                  style={{ backgroundImage: `url(${imageSrc})` }}
                />
              ))}
              <div aria-hidden="true" className="hero__bg-overlay" />
            </div>
            <div className="container hero__inner" data-reveal>
              <p className="eyebrow">Напольные покрытия в Нижнекамске</p>
              <h1>Линолеум для дома, офиса и коммерческих пространств</h1>
              <p className="hero__text">
                Подберем покрытие под ваш бюджет и нагрузку. Покажем образцы,
                поможем с выбором и доставим в удобное время.
              </p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#catalog">
                  Смотреть каталог
                </a>
              </div>
            </div>
          </section>

          <section className="section" id="catalog" data-reveal>
            <div className="container">
              <div className="section__head">
                <h2>Каталог</h2>
              </div>

              {error ? <p className="muted">{error}</p> : null}
              {!loading && !error && cards.length === 0 ? (
                <p className="muted">Каталог пока не добавлены.</p>
              ) : null}

              <div className="collection-list">
                {loading
                  ? Array.from({ length: MAIN_SKELETON_COUNT }).map((_, index) => (
                      <article
                        className="collection-list__item card"
                        data-reveal
                        key={`collection-skeleton-${index}`}
                        style={{ '--reveal-delay': `${index * 55}ms` }}
                      >
                        <div className="card__media skeleton" />
                        <div className="card__body">
                          <div className="skeleton skeleton-line skeleton-line--title" />
                          <div className="skeleton skeleton-line skeleton-line--text" />
                        </div>
                      </article>
                    ))
                  : cards.map((card) => (
                      <article
                        className="collection-list__item card card--interactive"
                        data-reveal
                        key={card.id}
                        style={{
                          '--reveal-delay': `${Math.min(240, (card.id % 6) * 55)}ms`,
                        }}
                      >
                        <button
                          className="card__action-area collection-list__action"
                          onClick={() => openCollection(card.id)}
                          type="button"
                        >
                          <div className="card__media">
                            {card.image ? (
                              <img src={card.image} alt={card.title} loading="lazy" />
                            ) : (
                              <div className="card__placeholder">linoleum-nk</div>
                            )}
                          </div>
                          <div className="card__body">
                            <h3>{card.title}</h3>
                            <p>{card.shortDescription}</p>
                          </div>
                        </button>
                      </article>
                    ))}
              </div>
            </div>
          </section>

          <section className="section section--contrast" id="about" data-reveal>
            <div className="container split">
              <div>
                <h2>Почему выбирают нас</h2>
                <p>
                  Работаем с линолеумом и сопутствующими материалами, ориентируемся
                  на реальные задачи клиента: долговечность, комфорт и внешний вид.
                </p>
              </div>
              <ul className="features">
                <li>Точный подбор под помещение и нагрузку</li>
                <li>Прозрачные цены и понятные рекомендации</li>
                <li>Быстрая логистика по городу</li>
              </ul>
            </div>
          </section>

          <section className="section section--cta" id="contacts" data-reveal>
            <div className="container cta">
              <div>
                <h2>Нужен расчет и подбор линолеума?</h2>
                <p>
                  Оставьте заявку, и мы подберем оптимальный вариант под ваш
                  объект.
                </p>
              </div>
              <div className="cta__actions">
                <button
                  className="btn btn--primary cta__contact-btn"
                  onClick={openContactModal}
                  type="button"
                >
                  Связаться с нами
                </button>
              </div>
            </div>
          </section>
        </main>
      ) : isCollectionPage ? (
        <main className="section">
          <div className="container collection-page" data-reveal>
            <button className="back-link" onClick={closeCollectionPage} type="button">
              ← Назад к коллекциям
            </button>

            {detailError ? <p className="muted">{detailError}</p> : null}

            {detailLoading && !collectionDetail ? (
              <>
              <section className="collection-head" data-reveal>
                  <div className="skeleton skeleton-line skeleton-line--head" />
                  <div className="skeleton skeleton-line skeleton-line--text" />
                  <div className="skeleton skeleton-line skeleton-line--text-short" />
                </section>
                <div className="category-list">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <article
                      className="category-list__item category-list__item--skeleton"
                      key={`category-skeleton-${index}`}
                    >
                      <div className="category-list__content">
                        <div className="skeleton skeleton-line skeleton-line--category" />
                        <div className="skeleton skeleton-line skeleton-line--text" />
                      </div>
                      <div className="skeleton category-list__button-skeleton" />
                    </article>
                  ))}
                </div>
              </>
            ) : null}

            {collectionDetail ? (
                <section className="collection-head" data-reveal>
                <h1 className="collection-head__title">{collectionDetail.title}</h1>
                <p className="collection-head__description">
                  {collectionDetail.description || 'Описание каталога отсутствует.'}
                </p>
              </section>
            ) : null}

            <div className="category-list">
              {categories.map((category) => (
                  <button
                  className="category-list__item"
                    data-reveal
                  key={category.id}
                  onClick={() => openCategory(activeCollectionId, category.id)}
                    style={{
                      '--reveal-delay': `${Math.min(240, (category.id % 6) * 55)}ms`,
                    }}
                  type="button"
                >
                  <div className="category-list__media">
                    {category.media?.url ? (
                      <img
                        src={formatImageUrl(category.media.url)}
                        alt={category.title}
                        loading="lazy"
                      />
                    ) : (
                      <div className="card__placeholder">linoleum-nk</div>
                    )}
                  </div>
                  <div className="category-list__content">
                    <h2>{category.title}</h2>
                    <p className="muted">
                      {truncateText(
                        category.description || 'Описание категории отсутствует.',
                        160
                      )}
                    </p>
                  </div>
                </button>
              ))}
              {!detailLoading && !detailError && categories.length === 0 ? (
                <p className="muted">В этой коллекции пока нет категорий.</p>
              ) : null}
            </div>
          </div>
        </main>
      ) : isCategoryProductsPage ? (
        <main className="section">
          <div className="container collection-page">
            <button
              className="back-link"
              onClick={closeCategoryProductsPage}
              type="button"
            >
              ← Назад к категориям
            </button>

            {detailError ? <p className="muted">{detailError}</p> : null}
            {activeCategoryProducts.error ? (
              <p className="muted">{activeCategoryProducts.error}</p>
            ) : null}

            {activeCategory ? (
              <section className="collection-head" data-reveal>
                <h1 className="collection-head__title">{activeCategory.title}</h1>
                <p className="collection-head__description">
                  {activeCategory.description || 'Описание категории отсутствует.'}
                </p>
                <div className="category-products__toolbar">
                  <p className="muted">Товаров: {activeCategoryProducts.total}</p>
                  <div className="sort-box">
                    <span>Сортировка</span>
                    <button
                      type="button"
                      className="sort-box__toggle"
                      onClick={() => handleSortToggle(activeCategoryId)}
                    >
                      Цена: {activeCategorySort === 'price_desc' ? '↓' : '↑'}
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {activeCategoryProducts.loading ? (
              <div className="products-list">
                {Array.from({ length: PRODUCT_SKELETON_COUNT }).map((_, index) => (
                  <article
                    className="product-list-item"
                    data-reveal
                    key={`product-list-skeleton-${index}`}
                    style={{ '--reveal-delay': `${index * 55}ms` }}
                  >
                    <div className="product-list-item__media skeleton" />
                    <div className="product-list-item__body">
                      <div className="skeleton skeleton-line skeleton-line--product-title" />
                      <div className="skeleton skeleton-line skeleton-line--text" />
                      <div className="skeleton skeleton-line skeleton-line--price" />
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {!detailLoading && !activeCategory && !detailError ? (
              <p className="muted">Категория не найдена.</p>
            ) : null}
            {!activeCategoryProducts.loading &&
            !activeCategoryProducts.error &&
            activeCategoryProducts.items.length === 0 ? (
              <p className="muted">В этой категории пока нет товаров.</p>
            ) : null}

            {!activeCategoryProducts.loading && activeCategoryProducts.items.length > 0 ? (
              <div className="products-list">
                {activeCategoryProducts.items.map((product) => (
                  <article
                    className="product-list-item"
                    data-reveal
                    key={product.id}
                    style={{
                      '--reveal-delay': `${Math.min(240, (product.id % 6) * 55)}ms`,
                    }}
                  >
                    <button
                      className="product-list-item__action"
                      onClick={() => openProduct(product.id)}
                      type="button"
                    >
                      <div className="product-list-item__media">
                        {product.media?.url ? (
                          <img
                            src={formatImageUrl(product.media.url)}
                            alt={product.title}
                            loading="lazy"
                          />
                        ) : (
                          <div className="card__placeholder">linoleum-nk</div>
                        )}
                      </div>
                      <div className="product-list-item__body">
                        <h2>{product.title}</h2>
                        <p className="product-list-item__description">
                          {truncateText(
                            product.description || 'Описание товара отсутствует.',
                            240
                          )}
                        </p>
                        <div className="product-card__meta">
                          <p
                            className={`availability ${product.is_availability ? 'availability--yes' : 'availability--no'}`}
                          >
                            <span className="availability__icon" aria-hidden="true">
                              {product.is_availability ? '✓' : '⊘'}
                            </span>
                            <span>
                              {product.is_availability ? 'В наличии' : 'Нет в наличии'}
                            </span>
                          </p>
                          <p className="product-card__price">
                            {product.price} ₽ / {product.metric_unit || 'м²'}
                          </p>
                        </div>
                      </div>
                    </button>
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </main>
      ) : (
        <main className="section">
          <div className="container collection-page" data-reveal>
            <button className="back-link" onClick={closeProductPage} type="button">
              ← Назад к каталогу
            </button>

            {productError ? <p className="muted">{productError}</p> : null}

            {productLoading && !productDetail ? (
              <section className="product-detail" data-reveal>
                <div className="product-detail__media skeleton" />
                <div>
                  <div className="skeleton skeleton-line skeleton-line--head" />
                  <div className="skeleton skeleton-line skeleton-line--text" />
                  <div className="skeleton skeleton-line skeleton-line--price" />
                </div>
              </section>
            ) : null}

            {productDetail ? (
              <>
                <section className="product-detail" data-reveal>
                  <div className="product-detail__media">
                    {productDetail.media?.url ? (
                      <img
                        src={formatImageUrl(productDetail.media.url)}
                        alt={productDetail.title}
                        loading="lazy"
                      />
                    ) : (
                      <div className="card__placeholder">linoleum-nk</div>
                    )}
                  </div>
                  <div className="product-detail__body">
                    <h1 className="collection-head__title">{productDetail.title}</h1>
                    <div className="product-tabs">
                      <div className="product-tabs__controls" role="tablist" aria-label="Информация о товаре">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={productTab === 'specs'}
                          className={`product-tabs__btn ${productTab === 'specs' ? 'is-active' : ''}`}
                          onClick={() => setProductTab('specs')}
                        >
                          Характеристики
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={productTab === 'description'}
                          className={`product-tabs__btn ${productTab === 'description' ? 'is-active' : ''}`}
                          onClick={() => setProductTab('description')}
                        >
                          Описание
                        </button>
                      </div>
                      <div className="product-tabs__viewport">
                        <div
                          className="product-tabs__track"
                          style={{
                            transform:
                              productTab === 'description'
                                ? 'translateX(-50%)'
                                : 'translateX(0%)',
                          }}
                        >
                          <div className="product-tabs__pane">
                            <ul className="product-specs">
                              <li className="product-specs__item">
                                <span className="product-specs__label">Цена</span>
                                <span className="product-specs__value">{productDetail.price} ₽</span>
                              </li>
                              <li className="product-specs__item">
                                <span className="product-specs__label">Цена за</span>
                                <span className="product-specs__value">
                                  {productDetail.metric_unit || 'м²'}
                                </span>
                              </li>
                              <li className="product-specs__item">
                                <span className="product-specs__label">Категория</span>
                                <span className="product-specs__value">{productDetail.category_title}</span>
                              </li>
                              <li className="product-specs__item">
                                <span className="product-specs__label">Наличие</span>
                                <span
                                  className={`availability ${productDetail.is_availability
                                    ? 'availability--yes'
                                    : 'availability--no'
                                    }`}
                                >
                                  <span className="availability__icon" aria-hidden="true">
                                    {productDetail.is_availability ? '✓' : '⊘'}
                                  </span>
                                  <span>{productDetail.is_availability ? 'В наличии' : 'Нет в наличии'}</span>
                                </span>
                              </li>
                            </ul>
                          </div>
                          <div className="product-tabs__pane">
                            <div className="product-description-box">
                              {(productDetail.description || 'Описание товара отсутствует.').slice(0, 1000)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn--primary product-detail__cta"
                      onClick={openContactModal}
                    >
                      Позвонить
                    </button>
                  </div>
                  {Array.isArray(productDetail.tags) && productDetail.tags.length > 0 ? (
                    <ul className="product-effects product-detail__effects">
                      {productDetail.tags.map((tag) => (
                        <li className="product-effects__item" key={tag}>
                          <span className="product-effects__icon" aria-hidden="true">
                            {TAG_ICON_MAP[tag] ?? '◉'}
                          </span>
                          <span className="product-effects__text">{tag}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>

                <section className="store-map" data-reveal>
                  <h2>Как нас найти</h2>
                  <p className="muted">{STORE_ADDRESS}</p>
                  <div className="store-map__frame">
                    <iframe
                      title="Карта магазина linoleum-nk"
                      src={YANDEX_MAP_URL}
                      loading="lazy"
                    />
                  </div>
                </section>
              </>
            ) : null}
          </div>
        </main>
      )}

      {showPageLoadingOverlay ? (
        <div className="page-loading-overlay" aria-hidden="true">
          <div className="page-loading-overlay__content">
            <span className="loading-spinner loading-spinner--xl" />
          </div>
        </div>
      ) : null}

      {contactModalOpen ? (
        <div
          className="contact-modal-overlay"
          onClick={closeContactModal}
          role="presentation"
        >
          <div
            className="contact-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Контакты магазина"
          >
            <button
              type="button"
              className="contact-modal__close"
              onClick={closeContactModal}
            >
              ×
            </button>
            <p className="muted">
              Быстро проконсультируем по товару и наличию.
            </p>
            <div className="contact-modal__actions">
              {CONTACT_PHONES.map((phone) => (
                <a className="btn btn--primary" href={`tel:${phone}`} key={phone}>
                  {phone}
                </a>
              ))}
              <a className="btn contact-modal__mail" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>
        </div>
      ) : null}

      <footer className="footer" id="contacts">
        <div className="container footer__inner">
          <p>© 2000 - {new Date().getFullYear()} linoleum-nk</p>
          <p>Республика Татарстан, г. Нижнекамск</p>
        </div>
      </footer>
    </div>
  );
}
