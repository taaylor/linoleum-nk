import React, { useEffect, useMemo, useRef, useState } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';
const COLLECTIONS_API_URL = `${API_BASE_URL}/api/v1/collections/`;
const COLLECTIONS_CACHE_KEY = 'linoleum_collections_cache_v1';
const COLLECTIONS_CACHE_TTL_MS = 5 * 60 * 1000;
const COLLECTION_PAGE_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_SORT = 'price_desc';
const PRODUCT_PAGE_SIZE = 100;
const PRODUCTS_SLIDE_SIZE = 8;
const RETRY_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 700;
const RETRY_MAX_DELAY_MS = 2400;
const MIN_ERROR_DELAY_MS = 6000;
const MIN_SKELETON_MS = 500;
const COLLECTION_DETAIL_CACHE_PREFIX = 'linoleum_collection_detail_v1_';
const COLLECTION_CATEGORIES_CACHE_PREFIX = 'linoleum_collection_categories_v1_';
const CATEGORY_PRODUCTS_CACHE_PREFIX = 'linoleum_category_products_v1_';
const PRODUCT_DETAIL_CACHE_PREFIX = 'linoleum_product_detail_v1_';
const CONTACT_PHONE = '+7 (900) 000-00-00';
const CONTACT_EMAIL = 'info@linoleum-nk.ru';
const VK_GROUP_URL = import.meta.env.VITE_VK_GROUP_URL ?? 'https://vk.com/linoleumnk';
const TELEGRAM_URL = import.meta.env.VITE_TELEGRAM_URL ?? 'https://t.me/';
const MAX_MESSENGER_URL = import.meta.env.VITE_MAX_MESSENGER_URL ?? 'https://max.ru/';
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
  const match = window.location.pathname.match(/^\/catalog\/(\d+)\/?$/);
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

function setPath(pathname) {
  const nextUrl = pathname;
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

const MAIN_SKELETON_COUNT = 6;
const PRODUCT_SKELETON_COUNT = 4;

function getCollectionsPerSlide() {
  if (window.innerWidth < 700) return 1;
  if (window.innerWidth < 980) return 2;
  return 4;
}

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

function splitIntoChunks(items, chunkSize) {
  const chunks = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

export default function App() {
  const [activeCollectionId, setActiveCollectionId] = useState(
    getCollectionIdFromUrl()
  );
  const [activeProductId, setActiveProductId] = useState(getProductIdFromUrl());

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [collectionsSlide, setCollectionsSlide] = useState(0);
  const [collectionsPerSlide, setCollectionsPerSlide] = useState(
    getCollectionsPerSlide()
  );
  const [collectionsDragOffset, setCollectionsDragOffset] = useState(0);

  const [collectionDetail, setCollectionDetail] = useState(null);
  const [categories, setCategories] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [categorySorts, setCategorySorts] = useState({});
  const [categoryProducts, setCategoryProducts] = useState({});
  const [categorySlides, setCategorySlides] = useState({});
  const [categoryDragOffsets, setCategoryDragOffsets] = useState({});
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
  const collectionsDragStartXRef = useRef(0);
  const collectionsDraggingRef = useRef(false);
  const collectionsMovedRef = useRef(false);
  const categoryDragStartXRef = useRef({});
  const categoryDraggingRef = useRef({});
  const categoryMovedRef = useRef({});
  const searchBoxRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onPopState = () => {
      setActiveCollectionId(getCollectionIdFromUrl());
      setActiveProductId(getProductIdFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onResize = () => setCollectionsPerSlide(getCollectionsPerSlide());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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
          setError('Не удалось загрузить коллекции.');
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
        setCategorySlides({});
        setCategoryDragOffsets({});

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
          setCategoryProducts(
            Object.fromEntries(
              cachedCategories.map((category) => {
                const cachedProducts = readCache(
                  categoryProductsCacheKey(category.id, DEFAULT_SORT),
                  COLLECTION_PAGE_CACHE_TTL_MS
                );
                if (cachedProducts) {
                  return [
                    category.id,
                    {
                      items: Array.isArray(cachedProducts.items)
                        ? cachedProducts.items
                        : [],
                      total:
                        typeof cachedProducts.total === 'number'
                          ? cachedProducts.total
                          : 0,
                      loading: false,
                      error: '',
                    },
                  ];
                }
                return [
                  category.id,
                  {
                    items: [],
                    total: 0,
                    loading: true,
                    error: '',
                  },
                ];
              })
            )
          );
          setCategorySlides(
            Object.fromEntries(
              cachedCategories.map((category) => [category.id, 0])
            )
          );
          setCategoryDragOffsets(
            Object.fromEntries(
              cachedCategories.map((category) => [category.id, 0])
            )
          );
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
        setCategorySlides(
          Object.fromEntries(categoryItems.map((category) => [category.id, 0]))
        );
        setCategoryDragOffsets(
          Object.fromEntries(categoryItems.map((category) => [category.id, 0]))
        );

        await Promise.all(
          categoryItems.map(async (category) => {
            setCategoryProducts((prev) => ({
              ...prev,
              [category.id]: {
                items: [],
                total: 0,
                loading: true,
                error: '',
              },
            }));

            try {
              const result = await withMinDelay(
                () =>
                  fetchProductsByCategory(
                    category.id,
                    DEFAULT_SORT,
                    controller.signal
                  ),
                MIN_SKELETON_MS
              );
              writeCache(
                categoryProductsCacheKey(category.id, DEFAULT_SORT),
                result
              );
              setCategoryProducts((prev) => ({
                ...prev,
                [category.id]: {
                  items: result.items,
                  total: result.total,
                  loading: false,
                  error: '',
                },
              }));
            } catch (innerErr) {
              if (innerErr?.name === 'AbortError') return;
              setCategoryProducts((prev) => ({
                ...prev,
                [category.id]: {
                  items: [],
                  total: 0,
                  loading: false,
                  error: 'Не удалось загрузить товары категории.',
                },
              }));
            }
          })
        );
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

  const isProductPage = activeProductId !== null;
  const isCollectionPage = activeCollectionId !== null && !isProductPage;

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

  useEffect(() => {
    setCollectionsSlide(0);
  }, [collectionsPerSlide, cards.length]);

  function openCollection(collectionId) {
    setPath(`/catalog/${collectionId}/`);
    setActiveCollectionId(collectionId);
    setActiveProductId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeCollectionPage() {
    setPath('/');
    setActiveCollectionId(null);
    setActiveProductId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openProduct(productId) {
    setPath(`/product/${productId}/`);
    setActiveCollectionId(null);
    setActiveProductId(productId);
    setIsSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeProductPage() {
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

  function prevCollectionsSlide() {
    setCollectionsSlide((prev) => Math.max(0, prev - 1));
  }

  function nextCollectionsSlide(totalSlides) {
    setCollectionsSlide((prev) => Math.min(totalSlides - 1, prev + 1));
  }

  function onCollectionsPointerDown(event) {
    if (cards.length <= collectionsPerSlide) return;
    collectionsDraggingRef.current = true;
    collectionsMovedRef.current = false;
    collectionsDragStartXRef.current = event.clientX;
    setCollectionsDragOffset(0);
  }

  function onCollectionsPointerMove(event) {
    if (!collectionsDraggingRef.current) return;
    const deltaX = event.clientX - collectionsDragStartXRef.current;
    if (Math.abs(deltaX) > 6) collectionsMovedRef.current = true;
    setCollectionsDragOffset(deltaX);
  }

  function onCollectionsPointerUp() {
    if (!collectionsDraggingRef.current) return;
    collectionsDraggingRef.current = false;
    const threshold = 60;
    if (collectionsDragOffset <= -threshold) {
      nextCollectionsSlide(totalCollectionSlides);
    } else if (collectionsDragOffset >= threshold) {
      prevCollectionsSlide();
    }
    setCollectionsDragOffset(0);
  }

  function prevCategorySlide(categoryId) {
    setCategorySlides((prev) => ({
      ...prev,
      [categoryId]: Math.max(0, (prev[categoryId] ?? 0) - 1),
    }));
  }

  function nextCategorySlide(categoryId, totalSlides) {
    setCategorySlides((prev) => ({
      ...prev,
      [categoryId]: Math.min(totalSlides - 1, (prev[categoryId] ?? 0) + 1),
    }));
  }

  function onCategoryPointerDown(event, categoryId, totalSlides) {
    if (totalSlides <= 1) return;
    categoryDraggingRef.current[categoryId] = true;
    categoryMovedRef.current[categoryId] = false;
    categoryDragStartXRef.current[categoryId] = event.clientX;
    setCategoryDragOffsets((prev) => ({ ...prev, [categoryId]: 0 }));
  }

  function onCategoryPointerMove(event, categoryId) {
    if (!categoryDraggingRef.current[categoryId]) return;
    const startX = categoryDragStartXRef.current[categoryId] ?? event.clientX;
    const deltaX = event.clientX - startX;
    if (Math.abs(deltaX) > 6) categoryMovedRef.current[categoryId] = true;
    setCategoryDragOffsets((prev) => ({ ...prev, [categoryId]: deltaX }));
  }

  function onCategoryPointerUp(categoryId, totalSlides) {
    if (!categoryDraggingRef.current[categoryId]) return;
    categoryDraggingRef.current[categoryId] = false;
    const threshold = 60;
    const deltaX = categoryDragOffsets[categoryId] ?? 0;
    if (deltaX <= -threshold) {
      nextCategorySlide(categoryId, totalSlides);
    } else if (deltaX >= threshold) {
      prevCategorySlide(categoryId);
    }
    setCategoryDragOffsets((prev) => ({ ...prev, [categoryId]: 0 }));
  }

  async function handleSortChange(categoryId, nextSort) {
    setCategorySorts((prev) => ({ ...prev, [categoryId]: nextSort }));
    setCategorySlides((prev) => ({ ...prev, [categoryId]: 0 }));
    setCategoryDragOffsets((prev) => ({ ...prev, [categoryId]: 0 }));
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

  const totalCollectionSlides =
    cards.length > 0 ? Math.ceil(cards.length / collectionsPerSlide) : 0;
  const hasSearchDropdownContent =
    searchLoading ||
    searchResults.length > 0 ||
    (searchQuery.trim().length >= 2 && searchResults.length === 0);
  const showSearchDropdown = (isMobileSearchOpen || isSearchOpen) && hasSearchDropdownContent;
  const showPageLoadingOverlay =
    (isCollectionPage && detailLoading) ||
    (isProductPage && productLoading) ||
    (!isCollectionPage && !isProductPage && loading && cards.length > 0);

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
            {!isCollectionPage && !isProductPage ? <a href="#contacts">Контакты</a> : null}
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

      {!isCollectionPage && !isProductPage ? (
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
                  Смотреть коллекции
                </a>
              </div>
            </div>
          </section>

          <section className="section" id="catalog" data-reveal>
            <div className="container">
              <div className="section__head">
                <h2>Коллекции</h2>
              </div>

              {error ? <p className="muted">{error}</p> : null}
              {!loading && !error && cards.length === 0 ? (
                <p className="muted">Коллекции пока не добавлены.</p>
              ) : null}

              <div
                className="collections-carousel"
                onPointerDown={onCollectionsPointerDown}
                onPointerMove={onCollectionsPointerMove}
                onPointerUp={onCollectionsPointerUp}
                onPointerCancel={onCollectionsPointerUp}
                onPointerLeave={onCollectionsPointerUp}
              >
                {loading
                  ? Array.from({ length: collectionsPerSlide }).map((_, index) => (
                      <article
                        className="card collections-carousel__item"
                        data-reveal
                        key={`main-skeleton-${index}`}
                        style={{ '--collections-per-slide': collectionsPerSlide }}
                      >
                        <div className="card__media skeleton" />
                        <div className="card__body">
                          <div className="skeleton skeleton-line skeleton-line--title" />
                          <div className="skeleton skeleton-line skeleton-line--text" />
                          <div className="skeleton skeleton-line skeleton-line--text-short" />
                        </div>
                      </article>
                    ))
                  : null}
                {!loading ? (
                  <div
                    className="collections-carousel__track"
                    style={{
                      '--collections-per-slide': collectionsPerSlide,
                      transform: `translateX(calc(${-collectionsSlide} * (100% + var(--collections-gap)) + ${collectionsDragOffset}px))`,
                      transition:
                        collectionsDragOffset === 0
                          ? 'transform 320ms cubic-bezier(.2,.8,.2,1)'
                          : 'none',
                    }}
                  >
                    {cards.map((card) => (
                      <article
                        className="card card--interactive collections-carousel__item"
                        data-reveal
                        key={card.id}
                        style={{
                          '--collections-per-slide': collectionsPerSlide,
                          '--reveal-delay': `${Math.min(240, card.id % 6 * 70)}ms`,
                        }}
                      >
                        <button
                          className="card__action-area"
                          onClick={() => {
                            if (collectionsMovedRef.current) return;
                            openCollection(card.id);
                          }}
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
                ) : null}
              </div>
              {!loading && !error && totalCollectionSlides > 1 ? (
                <div className="carousel-controls carousel-controls--collections">
                  <button
                    type="button"
                    className="carousel-controls__btn"
                    onClick={prevCollectionsSlide}
                    disabled={collectionsSlide <= 0}
                  >
                    ←
                  </button>
                  <span className="carousel-controls__meta">
                    {collectionsSlide + 1} / {totalCollectionSlides}
                  </span>
                  <button
                    type="button"
                    className="carousel-controls__btn"
                    onClick={() => nextCollectionsSlide(totalCollectionSlides)}
                    disabled={collectionsSlide >= totalCollectionSlides - 1}
                  >
                    →
                  </button>
                </div>
              ) : null}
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
                {Array.from({ length: 2 }).map((_, index) => (
                  <section className="category-block" key={`category-skeleton-${index}`}>
                    <div className="category-block__head">
                      <div className="skeleton skeleton-line skeleton-line--category" />
                    </div>
                    <div className="products-grid">
                      {Array.from({ length: PRODUCT_SKELETON_COUNT }).map(
                        (_, productIndex) => (
                          <article
                            className="product-card"
                            key={`product-skeleton-${index}-${productIndex}`}
                          >
                            <div className="product-card__media skeleton" />
                            <div className="product-card__body">
                              <div className="skeleton skeleton-line skeleton-line--product-title" />
                              <div className="skeleton skeleton-line skeleton-line--price" />
                            </div>
                          </article>
                        )
                      )}
                    </div>
                  </section>
                ))}
              </>
            ) : null}

            {collectionDetail ? (
                <section className="collection-head" data-reveal>
                <h1 className="collection-head__title">{collectionDetail.title}</h1>
                <p className="collection-head__description">
                  {collectionDetail.description || 'Описание коллекции отсутствует.'}
                </p>
              </section>
            ) : null}

            {categories.map((category) => {
              const currentSort = categorySorts[category.id] ?? DEFAULT_SORT;
              const productsPayload = categoryProducts[category.id] ?? {
                items: [],
                total: 0,
                loading: true,
                error: '',
              };
              const currentSlide = categorySlides[category.id] ?? 0;
              const allProducts = Array.isArray(productsPayload.items)
                ? productsPayload.items
                : [];
              const showInlineLoader =
                productsPayload.loading && allProducts.length > 0;
              const showSkeletonLoader =
                productsPayload.loading && allProducts.length === 0;
              const productPages = splitIntoChunks(
                allProducts,
                PRODUCTS_SLIDE_SIZE
              );
              const totalSlides = productPages.length;
              const safeCurrentSlide =
                totalSlides > 0 ? Math.min(currentSlide, totalSlides - 1) : 0;
              const dragOffset = categoryDragOffsets[category.id] ?? 0;

              return (
                <section className="category-block" key={category.id} data-reveal>
                  <div className="category-block__head">
                    <div>
                      <h2>{category.title}</h2>
                      <p className="category-block__description muted">
                        {truncateText(
                          category.description || 'Описание категории отсутствует.',
                          160
                        )}
                      </p>
                      <p className="muted">
                        Товаров: {productsPayload.total ?? 0}
                      </p>
                    </div>

                    <div className="sort-box">
                      <span>Сортировка</span>
                      <div className="sort-box__control">
                        <button
                          type="button"
                          className="sort-box__toggle"
                          onClick={() => handleSortToggle(category.id)}
                        >
                          Цена: {currentSort === 'price_desc' ? '↓' : '↑'}
                        </button>
                        {showInlineLoader ? (
                          <span className="inline-spinner" aria-label="Загрузка" />
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {productsPayload.error ? (
                    <p className="muted">{productsPayload.error}</p>
                  ) : null}
                  {!productsPayload.loading &&
                  !productsPayload.error &&
                  productsPayload.items.length === 0 ? (
                    <p className="muted">В этой категории пока нет товаров.</p>
                  ) : null}

                  {showSkeletonLoader ? (
                    <div className="products-grid">
                      {Array.from({ length: PRODUCT_SKELETON_COUNT }).map(
                        (_, index) => (
                          <article
                            className="product-card"
                            key={`product-skeleton-live-${category.id}-${index}`}
                            data-reveal
                          >
                            <div className="product-card__media skeleton" />
                            <div className="product-card__body">
                              <div className="skeleton skeleton-line skeleton-line--product-title" />
                              <div className="skeleton skeleton-line skeleton-line--price" />
                            </div>
                          </article>
                        )
                      )}
                    </div>
                  ) : (
                    <div
                      className="product-carousel"
                      onPointerDown={(event) =>
                        onCategoryPointerDown(event, category.id, totalSlides)
                      }
                      onPointerMove={(event) =>
                        onCategoryPointerMove(event, category.id)
                      }
                      onPointerUp={() => onCategoryPointerUp(category.id, totalSlides)}
                      onPointerCancel={() =>
                        onCategoryPointerUp(category.id, totalSlides)
                      }
                      onPointerLeave={() =>
                        onCategoryPointerUp(category.id, totalSlides)
                      }
                    >
                      {showInlineLoader ? (
                        <div className="category-loading-overlay" aria-hidden="true">
                          <span className="loading-spinner loading-spinner--lg" />
                        </div>
                      ) : null}
                      <div
                        className="product-carousel__track"
                        style={{
                          transform: `translateX(calc(${-safeCurrentSlide} * (100% + var(--products-gap)) + ${dragOffset}px))`,
                          transition:
                            dragOffset === 0
                              ? 'transform 320ms cubic-bezier(.2,.8,.2,1)'
                              : 'none',
                        }}
                      >
                        {productPages.map((pageItems, pageIndex) => (
                          <div
                            className="product-carousel__page"
                            key={`category-${category.id}-page-${pageIndex}`}
                          >
                            <div className="products-grid">
                              {pageItems.map((product, productIndex) => (
                                <article
                                  className="product-card product-card--interactive"
                                  key={product.id}
                                  data-reveal
                                  style={{
                                    '--reveal-delay': `${Math.min(
                                      240,
                                      (pageIndex * PRODUCTS_SLIDE_SIZE + productIndex) * 55
                                    )}ms`,
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="card__action-area"
                                    onClick={() => {
                                      if (categoryMovedRef.current[category.id]) return;
                                      openProduct(product.id);
                                    }}
                                  >
                                    <div className="product-card__media">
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
                                    <div className="product-card__body">
                                      <h3>{product.title}</h3>
                                      <div className="product-card__meta">
                                        <p
                                          className={`availability ${
                                            product.is_availability
                                              ? 'availability--yes'
                                              : 'availability--no'
                                          }`}
                                        >
                                          <span className="availability__icon" aria-hidden="true">
                                            {product.is_availability ? '✓' : '⊘'}
                                          </span>
                                          <span>{product.is_availability ? 'В наличии' : 'Нет в наличии'}</span>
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
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {!productsPayload.loading &&
                  !productsPayload.error &&
                  totalSlides > 1 ? (
                    <div className="carousel-controls">
                      <button
                        type="button"
                        className="carousel-controls__btn"
                        onClick={() => prevCategorySlide(category.id)}
                        disabled={safeCurrentSlide <= 0}
                      >
                        ←
                      </button>
                      <span className="carousel-controls__meta">
                        {safeCurrentSlide + 1} / {totalSlides}
                      </span>
                      <button
                        type="button"
                        className="carousel-controls__btn"
                        onClick={() => nextCategorySlide(category.id, totalSlides)}
                        disabled={safeCurrentSlide >= totalSlides - 1}
                      >
                        →
                      </button>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </main>
      ) : (
        <main className="section">
          <div className="container collection-page" data-reveal>
            <button className="back-link" onClick={closeProductPage} type="button">
              ← Назад к коллекции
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
                                  className={`availability ${
                                    productDetail.is_availability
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
            <h3>Свяжитесь с нами</h3>
            <p className="muted">
              Быстро проконсультируем по товару и наличию.
            </p>
            <div className="contact-modal__actions">
              <a className="btn btn--primary" href="tel:+79000000000">
                {CONTACT_PHONE}
              </a>
              <a className="btn contact-modal__mail" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              <a
                className="btn contact-modal__mail"
                href={MAX_MESSENGER_URL}
                rel="noreferrer"
                target="_blank"
              >
                MAX
              </a>
              <a
                className="btn contact-modal__mail"
                href={TELEGRAM_URL}
                rel="noreferrer"
                target="_blank"
              >
                Telegram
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
