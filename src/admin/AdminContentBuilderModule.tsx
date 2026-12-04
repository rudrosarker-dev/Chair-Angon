import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { Link } from '../context/RouterContext';
import { IMG } from '../data/seedData';
import { useCms } from '../store/cmsStore';
import type { CustomPage, CustomPageSection } from '../types/cms';
import { ImagePickerField } from './ImagePickerField';
import { RichTextEditor } from './RichTextEditor';

type BuilderNode =
  | 'hero'
  | 'categories_sec'
  | 'bestsellers_sec'
  | 'split_banners'
  | 'trending_sec'
  | 'video_sec'
  | 'faq_sec'
  | 'floating_links'
  | 'builtin_pages'
  | 'custom_pages';

export function AdminContentBuilderModule() {
  const {
    state,
    updateState,
    saveCustomPage,
    deleteCustomPage,
    adminJumpTarget,
    setAdminJumpTarget,
    pushToast,
  } = useCms();

  const [activeNode, setActiveNode] = useState<BuilderNode>('hero');
  const [focusedSlug, setFocusedSlug] = useState<string | null>(null);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');

  useEffect(() => {
    if (adminJumpTarget?.tab === 'content') {
      if (adminJumpTarget.builderNode) {
        setActiveNode(adminJumpTarget.builderNode as BuilderNode);
      }
      if (adminJumpTarget.customPageSlug) {
        setFocusedSlug(adminJumpTarget.customPageSlug);
      }
      setAdminJumpTarget(null);
    }
  }, [adminJumpTarget, setAdminJumpTarget]);

  const treeItems: { id: BuilderNode; label: string; group: string }[] = [
    { id: 'hero', label: 'Hero Slides & Speed', group: 'Homepage' },
    { id: 'categories_sec', label: 'Category Showcase', group: 'Homepage' },
    { id: 'bestsellers_sec', label: 'Best Sellers', group: 'Homepage' },
    { id: 'split_banners', label: 'Split Lifestyle Banners', group: 'Homepage' },
    { id: 'trending_sec', label: 'New & Trending Grid', group: 'Homepage' },
    { id: 'video_sec', label: 'Real Delivery Videos', group: 'Homepage' },
    { id: 'faq_sec', label: 'GEO FAQ Accordion', group: 'Homepage' },
    { id: 'floating_links', label: 'Floating Contact Links', group: 'Global' },
    { id: 'builtin_pages', label: 'About, Contact & Legal', group: 'Pages' },
    { id: 'custom_pages', label: 'Custom Pages (/p/:slug)', group: 'Pages' },
  ];

  const handleAddHeroSlide = () => {
    updateState((prev) => ({
      ...prev,
      heroSlides: [
        ...prev.heroSlides,
        {
          id: `hero-${Date.now()}`,
          imageUrl: IMG.heroLiving,
          eyebrow: 'NEW COLLECTION',
          titleHtml: 'নতুন ফার্নিচার কালেকশন',
          subtitleHtml: 'সারা দেশে ফ্রি হোম ডেলিভারি',
          ctaLabel: 'Shop Now',
          ctaHref: '/shop',
          isVisible: true,
          sortOrder: prev.heroSlides.length + 1,
        },
      ],
    }));
    pushToast('Added new Hero Slide', 'success');
  };

  const handleAddSplitBanner = () => {
    updateState((prev) => ({
      ...prev,
      splitBanners: [
        ...prev.splitBanners,
        {
          id: `sb-${Date.now()}`,
          eyebrow: 'EDITORIAL FEATURE',
          titleHtml: 'আপনার অফিস ও বাসার জন্য আধুনিক চেয়ার',
          bodyHtml: '<p>সারা দেশে ফ্রি হোম ডেলিভারি এবং পণ্য হাতে পেয়ে পেমেন্ট সুবিধা।</p>',
          ctaLabel: 'Explore Collection',
          ctaHref: '/shop',
          imageUrl: IMG.heroLiving,
          imageSide: prev.splitBanners.length % 2 === 0 ? 'left' : 'right',
          isVisible: true,
        },
      ],
    }));
    pushToast('Added Split Banner', 'success');
  };

  const handleAddVideoItem = () => {
    updateState((prev) => ({
      ...prev,
      videoShowcase: [
        ...prev.videoShowcase,
        {
          id: `vid-${Date.now()}`,
          title: 'Customer Delivery Highlight',
          customerLocation: 'Dhaka',
          productSlug: prev.products[0]?.slug || '',
          thumbnailUrl: IMG.heroLiving,
          duration: '0:45',
          captionHtml: 'রিয়েল কাস্টমার ডেলিভারি রিভিউ',
          isVisible: true,
        },
      ],
    }));
    pushToast('Added Delivery Video item', 'success');
  };

  const handleAddFaq = () => {
    updateState((prev) => ({
      ...prev,
      faqs: [
        ...prev.faqs,
        {
          id: `faq-${Date.now()}`,
          question: 'নতুন প্রশ্ন লিখুন?',
          answerHtml: '<p>এখানে সংক্ষিপ্ত উত্তর লিখুন।</p>',
          sortOrder: prev.faqs.length + 1,
          isVisible: true,
        },
      ],
    }));
    pushToast('Added new FAQ item', 'success');
  };

  const handleCreateCustomPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;
    const slug =
      (newPageSlug.trim() || newPageTitle)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `page-${Date.now().toString().slice(-4)}`;
    const page: CustomPage = {
      id: `cp-${Date.now()}`,
      slug,
      title: newPageTitle.trim(),
      eyebrow: state.settings.brandName,
      subtitle: '',
      metaDescription: newPageTitle.trim(),
      bodyHtml: '<p>এখানে পেজের মূল লেখা লিখুন এবং নিচে চাইলে ছবি ও নতুন সেকশন যোগ করুন।</p>',
      sections: [],
      showInAutoFooter: false,
      isPublished: true,
      updatedAt: new Date().toISOString(),
    };
    saveCustomPage(page);
    setFocusedSlug(slug);
    setNewPageTitle('');
    setNewPageSlug('');
  };

  const addSectionToPage = (pg: CustomPage) => {
    const nextSec: CustomPageSection = {
      id: `sec-${Date.now()}`,
      heading: 'নতুন সেকশন শিরোনাম',
      bodyHtml: '<p>এই সেকশনের বিস্তারিত বর্ণনা এখানে লিখুন।</p>',
      imageUrl: '',
      imagePosition: 'right',
      ctaLabel: '',
      ctaHref: '',
    };
    saveCustomPage({
      ...pg,
      sections: [...(pg.sections || []), nextSec],
      updatedAt: new Date().toISOString(),
    });
  };

  const updatePageSection = (
    pg: CustomPage,
    secId: string,
    patch: Partial<CustomPageSection>
  ) => {
    saveCustomPage({
      ...pg,
      sections: (pg.sections || []).map((s) => (s.id === secId ? { ...s, ...patch } : s)),
      updatedAt: new Date().toISOString(),
    });
  };

  const movePageSection = (pg: CustomPage, idx: number, dir: -1 | 1) => {
    const list = [...(pg.sections || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const temp = list[idx];
    list[idx] = list[target];
    list[target] = temp;
    saveCustomPage({ ...pg, sections: list, updatedAt: new Date().toISOString() });
  };

  const deletePageSection = (pg: CustomPage, secId: string) => {
    saveCustomPage({
      ...pg,
      sections: (pg.sections || []).filter((s) => s.id !== secId),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Site Content &amp; Page Builder</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          ওয়েবসাইটের হোমপেজ, অ্যাবাউট, কন্টাক্ট, লিগ্যাল এবং নতুন যেকোনো কাস্টম পেজের লেখা, ব্যানার ছবি ও সেকশন এখান থেকে সম্পূর্ণভাবে এডিট করুন।
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Structured Tree Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E5E7EB] rounded-2xl p-3 space-y-1">
          {treeItems.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setActiveNode(node.id)}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                activeNode === node.id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#111111] hover:bg-[#F8F9FA]'
              }`}
            >
              <span>{node.label}</span>
              <span
                className={`text-[10px] ${
                  activeNode === node.id ? 'text-white/70' : 'text-[#555B66]'
                }`}
              >
                {node.group}
              </span>
            </button>
          ))}
        </aside>

        {/* Active Section Editor Canvas */}
        <div className="lg:col-span-9 space-y-5">
          {/* 1. HERO SLIDES */}
          {activeNode === 'hero' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.homeSections.showHero}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          homeSections: { ...prev.homeSections, showHero: e.target.checked },
                        }))
                      }
                    />
                    <span>Show Hero Slider</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-[#111111]">Auto-Slide Speed:</label>
                    <select
                      value={state.settings.heroAutoSlideMs}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, heroAutoSlideMs: Number(e.target.value) },
                        }))
                      }
                      className="px-3 py-1.5 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                    >
                      <option value={3500}>3.5 Seconds</option>
                      <option value={5000}>5 Seconds (Default)</option>
                      <option value={7000}>7 Seconds</option>
                      <option value={10000}>10 Seconds</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddHeroSlide}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Hero Slide</span>
                </button>
              </div>

              {state.heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Slide #{idx + 1}</h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.map((s) =>
                              s.id === slide.id ? { ...s, isVisible: !s.isVisible } : s
                            ),
                          }))
                        }
                        className="p-1.5 border border-[#E5E7EB] rounded-lg cursor-pointer"
                      >
                        {slide.isVisible ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-[#555B66]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.filter((s) => s.id !== slide.id),
                          }))
                        }
                        className="p-1.5 border border-[#E5E7EB] rounded-lg text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-4 aspect-[16/10] rounded-xl overflow-hidden bg-[#F8F9FA]">
                      <SafeImage
                        src={slide.imageUrl}
                        alt={slide.eyebrow}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-8 space-y-3">
                      <ImagePickerField
                        label="Slide Background Image"
                        value={slide.imageUrl}
                        onChange={(url) =>
                          updateState((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.map((s) =>
                              s.id === slide.id ? { ...s, imageUrl: url } : s
                            ),
                          }))
                        }
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                            Eyebrow Label
                          </label>
                          <input
                            type="text"
                            value={slide.eyebrow}
                            onChange={(e) =>
                              updateState((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((s) =>
                                  s.id === slide.id ? { ...s, eyebrow: e.target.value } : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                            CTA Button Text
                          </label>
                          <input
                            type="text"
                            value={slide.ctaLabel}
                            onChange={(e) =>
                              updateState((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((s) =>
                                  s.id === slide.id ? { ...s, ctaLabel: e.target.value } : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                            CTA Destination Route
                          </label>
                          <input
                            type="text"
                            value={slide.ctaHref}
                            onChange={(e) =>
                              updateState((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((s) =>
                                  s.id === slide.id ? { ...s, ctaHref: e.target.value } : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg font-mono-tabular"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <RichTextEditor
                    label="Headline (H1/H2)"
                    value={slide.titleHtml}
                    onChange={(html) =>
                      updateState((prev) => ({
                        ...prev,
                        heroSlides: prev.heroSlides.map((s) =>
                          s.id === slide.id ? { ...s, titleHtml: html } : s
                        ),
                      }))
                    }
                    rows={2}
                  />
                  <RichTextEditor
                    label="Subheadline"
                    value={slide.subtitleHtml}
                    onChange={(html) =>
                      updateState((prev) => ({
                        ...prev,
                        heroSlides: prev.heroSlides.map((s) =>
                          s.id === slide.id ? { ...s, subtitleHtml: html } : s
                        ),
                      }))
                    }
                    rows={2}
                  />
                </div>
              ))}
            </div>
          )}

          {/* 2. CATEGORY SECTION */}
          {activeNode === 'categories_sec' && (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.homeSections.showCategories}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, showCategories: e.target.checked },
                    }))
                  }
                  className="accent-[#111111]"
                />
                <span>Show Category Showcase on Homepage</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                    Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={state.homeSections.categorySectionEyebrow}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        homeSections: {
                          ...prev.homeSections,
                          categorySectionEyebrow: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    value={state.homeSections.categorySectionCtaLabel}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        homeSections: {
                          ...prev.homeSections,
                          categorySectionCtaLabel: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                    CTA Route
                  </label>
                  <input
                    type="text"
                    value={state.homeSections.categorySectionCtaHref}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        homeSections: {
                          ...prev.homeSections,
                          categorySectionCtaHref: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>

              <RichTextEditor
                label="Section Heading"
                value={state.homeSections.categorySectionTitleHtml}
                onChange={(html) =>
                  updateState((prev) => ({
                    ...prev,
                    homeSections: { ...prev.homeSections, categorySectionTitleHtml: html },
                  }))
                }
                rows={2}
              />
              <RichTextEditor
                label="Editorial Intro Copy"
                value={state.homeSections.categorySectionBodyHtml}
                onChange={(html) =>
                  updateState((prev) => ({
                    ...prev,
                    homeSections: { ...prev.homeSections, categorySectionBodyHtml: html },
                  }))
                }
                rows={3}
              />
            </div>
          )}

          {/* 3. BEST SELLERS */}
          {activeNode === 'bestsellers_sec' && (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.homeSections.showBestSellers}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, showBestSellers: e.target.checked },
                    }))
                  }
                  className="accent-[#111111]"
                />
                <span>Show Best Sellers Carousel on Homepage</span>
              </label>
              <RichTextEditor
                label="Section Heading"
                value={state.homeSections.bestSellersTitleHtml}
                onChange={(html) =>
                  updateState((prev) => ({
                    ...prev,
                    homeSections: { ...prev.homeSections, bestSellersTitleHtml: html },
                  }))
                }
                rows={2}
              />
              <RichTextEditor
                label="Section Subtitle"
                value={state.homeSections.bestSellersSubtitleHtml}
                onChange={(html) =>
                  updateState((prev) => ({
                    ...prev,
                    homeSections: { ...prev.homeSections, bestSellersSubtitleHtml: html },
                  }))
                }
                rows={2}
              />
            </div>
          )}

          {/* 4. SPLIT BANNERS */}
          {activeNode === 'split_banners' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.homeSections.showSplitBanners}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        homeSections: { ...prev.homeSections, showSplitBanners: e.target.checked },
                      }))
                    }
                  />
                  <span>Show Split Banners on Homepage</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddSplitBanner}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Banner</span>
                </button>
              </div>

              {state.splitBanners.map((b, i) => (
                <div
                  key={b.id}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Split Banner #{i + 1}</h3>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={b.isVisible}
                          onChange={(e) =>
                            updateState((prev) => ({
                              ...prev,
                              splitBanners: prev.splitBanners.map((item) =>
                                item.id === b.id ? { ...item, isVisible: e.target.checked } : item
                              ),
                            }))
                          }
                        />
                        <span>Visible</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            splitBanners: prev.splitBanners.filter((item) => item.id !== b.id),
                          }))
                        }
                        className="p-1.5 border border-[#E5E7EB] rounded-lg text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <ImagePickerField
                    label="Banner Image"
                    value={b.imageUrl}
                    onChange={(url) =>
                      updateState((prev) => ({
                        ...prev,
                        splitBanners: prev.splitBanners.map((item) =>
                          item.id === b.id ? { ...item, imageUrl: url } : item
                        ),
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                        Eyebrow
                      </label>
                      <input
                        type="text"
                        value={b.eyebrow}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            splitBanners: prev.splitBanners.map((item) =>
                              item.id === b.id ? { ...item, eyebrow: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                        Image Position
                      </label>
                      <select
                        value={b.imageSide}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            splitBanners: prev.splitBanners.map((item) =>
                              item.id === b.id
                                ? { ...item, imageSide: e.target.value as 'left' | 'right' }
                                : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                      >
                        <option value="left">Image Left</option>
                        <option value="right">Image Right</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                        CTA Text
                      </label>
                      <input
                        type="text"
                        value={b.ctaLabel}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            splitBanners: prev.splitBanners.map((item) =>
                              item.id === b.id ? { ...item, ctaLabel: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                        CTA Route
                      </label>
                      <input
                        type="text"
                        value={b.ctaHref}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            splitBanners: prev.splitBanners.map((item) =>
                              item.id === b.id ? { ...item, ctaHref: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg font-mono-tabular"
                      />
                    </div>
                  </div>

                  <RichTextEditor
                    label="Banner Title"
                    value={b.titleHtml}
                    onChange={(html) =>
                      updateState((prev) => ({
                        ...prev,
                        splitBanners: prev.splitBanners.map((item) =>
                          item.id === b.id ? { ...item, titleHtml: html } : item
                        ),
                      }))
                    }
                    rows={2}
                  />
                  <RichTextEditor
                    label="Banner Body"
                    value={b.bodyHtml}
                    onChange={(html) =>
                      updateState((prev) => ({
                        ...prev,
                        splitBanners: prev.splitBanners.map((item) =>
                          item.id === b.id ? { ...item, bodyHtml: html } : item
                        ),
                      }))
                    }
                    rows={3}
                  />
                </div>
              ))}
            </div>
          )}

          {/* 5. TRENDING SECTION */}
          {activeNode === 'trending_sec' && (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.homeSections.showTrendingGrid}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, showTrendingGrid: e.target.checked },
                    }))
                  }
                />
                <span>Show New Arrivals / What&apos;s Trending Grid</span>
              </label>
              <RichTextEditor
                label="Section Title"
                value={state.homeSections.trendingSectionTitleHtml}
                onChange={(html) =>
                  updateState((prev) => ({
                    ...prev,
                    homeSections: { ...prev.homeSections, trendingSectionTitleHtml: html },
                  }))
                }
                rows={2}
              />
            </div>
          )}

          {/* 6. VIDEO SHOWCASE */}
          {activeNode === 'video_sec' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.homeSections.showVideoShowcase}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          homeSections: {
                            ...prev.homeSections,
                            showVideoShowcase: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>Show Real Delivery Showcase on Homepage</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddVideoItem}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Video Card</span>
                  </button>
                </div>
                <RichTextEditor
                  label="Section Heading"
                  value={state.homeSections.videoSectionTitleHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, videoSectionTitleHtml: html },
                    }))
                  }
                  rows={2}
                />
                <RichTextEditor
                  label="Section Subtitle"
                  value={state.homeSections.videoSectionSubtitleHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, videoSectionSubtitleHtml: html },
                    }))
                  }
                  rows={2}
                />
              </div>
              {state.videoShowcase.map((vid) => (
                <div
                  key={vid.id}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{vid.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          videoShowcase: prev.videoShowcase.filter((v) => v.id !== vid.id),
                        }))
                      }
                      className="p-1.5 border border-[#E5E7EB] rounded-lg text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={vid.title}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          videoShowcase: prev.videoShowcase.map((v) =>
                            v.id === vid.id ? { ...v, title: e.target.value } : v
                          ),
                        }))
                      }
                      placeholder="Title"
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                    />
                    <input
                      type="text"
                      value={vid.customerLocation}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          videoShowcase: prev.videoShowcase.map((v) =>
                            v.id === vid.id ? { ...v, customerLocation: e.target.value } : v
                          ),
                        }))
                      }
                      placeholder="Location (e.g. Uttara, Dhaka)"
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                    />
                    <input
                      type="text"
                      value={vid.duration}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          videoShowcase: prev.videoShowcase.map((v) =>
                            v.id === vid.id ? { ...v, duration: e.target.value } : v
                          ),
                        }))
                      }
                      placeholder="Duration (0:45)"
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                    />
                  </div>
                  <ImagePickerField
                    label="Thumbnail Image"
                    value={vid.thumbnailUrl}
                    onChange={(url) =>
                      updateState((prev) => ({
                        ...prev,
                        videoShowcase: prev.videoShowcase.map((v) =>
                          v.id === vid.id ? { ...v, thumbnailUrl: url } : v
                        ),
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* 7. FAQ SECTION */}
          {activeNode === 'faq_sec' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.homeSections.showFaq}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          homeSections: { ...prev.homeSections, showFaq: e.target.checked },
                        }))
                      }
                    />
                    <span>Show FAQ Accordion on Homepage</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddFaq}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add FAQ</span>
                  </button>
                </div>
                <RichTextEditor
                  label="FAQ Section Heading"
                  value={state.homeSections.faqSectionTitleHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, faqSectionTitleHtml: html },
                    }))
                  }
                  rows={2}
                />
                <RichTextEditor
                  label="FAQ Section Subtitle"
                  value={state.homeSections.faqSectionSubtitleHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      homeSections: { ...prev.homeSections, faqSectionSubtitleHtml: html },
                    }))
                  }
                  rows={2}
                />
              </div>
              {state.faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          faqs: prev.faqs.map((f) =>
                            f.id === faq.id ? { ...f, question: e.target.value } : f
                          ),
                        }))
                      }
                      className="flex-1 px-3 py-2 text-sm font-medium border border-[#E5E7EB] rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          faqs: prev.faqs.filter((f) => f.id !== faq.id),
                        }))
                      }
                      className="p-2 text-red-600 border border-[#E5E7EB] rounded-xl cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <RichTextEditor
                    value={faq.answerHtml}
                    onChange={(html) =>
                      updateState((prev) => ({
                        ...prev,
                        faqs: prev.faqs.map((f) =>
                          f.id === faq.id ? { ...f, answerHtml: html } : f
                        ),
                      }))
                    }
                    rows={2}
                  />
                </div>
              ))}
            </div>
          )}

          {/* 8. FLOATING CONTACT LAUNCHER LINKS */}
          {activeNode === 'floating_links' && (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-semibold">
                Single Floating Contact Launcher Destinations
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Messenger URL</label>
                  <input
                    type="url"
                    value={state.settings.messengerUrl}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, messengerUrl: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">WhatsApp Number (880...)</label>
                  <input
                    type="text"
                    value={state.settings.whatsappNumber}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, whatsappNumber: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Call Now Phone</label>
                  <input
                    type="text"
                    value={state.settings.phone}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, phone: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-xl font-mono-tabular"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 9. BUILT-IN PAGES (Full Title + Banner Image + Body Control) */}
          {activeNode === 'builtin_pages' && (
            <div className="space-y-5">
              {/* About Us */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">About Us Page (/about)</h3>
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E05A2B]"
                  >
                    <span>View Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                    Page Title
                  </label>
                  <input
                    type="text"
                    value={state.builtInPages.aboutTitle}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        builtInPages: { ...prev.builtInPages, aboutTitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                  />
                </div>
                <ImagePickerField
                  label="Optional Top Banner Image"
                  value={state.builtInPages.aboutBannerUrl}
                  allowEmpty
                  onChange={(url) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, aboutBannerUrl: url },
                    }))
                  }
                />
                <RichTextEditor
                  label="About Us Content"
                  value={state.builtInPages.aboutBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, aboutBodyHtml: html },
                    }))
                  }
                  rows={5}
                />
              </div>

              {/* Contact Us */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Contact Us Page (/contact)</h3>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E05A2B]"
                  >
                    <span>View Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                      Contact Page Heading
                    </label>
                    <input
                      type="text"
                      value={state.builtInPages.contactTitle}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          builtInPages: { ...prev.builtInPages, contactTitle: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                      Showroom Opening Hours
                    </label>
                    <input
                      type="text"
                      value={
                        state.builtInPages.contactHours ||
                        'Saturday – Thursday: 10:00 AM – 8:30 PM'
                      }
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          builtInPages: { ...prev.builtInPages, contactHours: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                </div>
                <ImagePickerField
                  label="Optional Top Banner Image"
                  value={state.builtInPages.contactBannerUrl}
                  allowEmpty
                  onChange={(url) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, contactBannerUrl: url },
                    }))
                  }
                />
                <RichTextEditor
                  label="Contact Intro Description"
                  value={state.builtInPages.contactIntroHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, contactIntroHtml: html },
                    }))
                  }
                  rows={3}
                />
              </div>

              {/* Delivery & Return Policy */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Delivery &amp; Return Policy (/delivery-return-policy)
                  </h3>
                  <Link
                    to="/delivery-return-policy"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E05A2B]"
                  >
                    <span>View Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <input
                  type="text"
                  value={state.builtInPages.deliveryReturnTitle}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, deliveryReturnTitle: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                />
                <ImagePickerField
                  label="Optional Top Banner Image"
                  value={state.builtInPages.deliveryReturnBannerUrl}
                  allowEmpty
                  onChange={(url) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, deliveryReturnBannerUrl: url },
                    }))
                  }
                />
                <RichTextEditor
                  value={state.builtInPages.deliveryReturnBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, deliveryReturnBodyHtml: html },
                    }))
                  }
                  rows={4}
                />
              </div>

              {/* Privacy & Terms */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold">
                  Privacy Policy (/privacy-policy) &amp; Terms (/terms)
                </h3>
                <input
                  type="text"
                  value={state.builtInPages.privacyTitle}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, privacyTitle: e.target.value },
                    }))
                  }
                  placeholder="Privacy Policy Title"
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                />
                <RichTextEditor
                  label="Privacy Policy Body"
                  value={state.builtInPages.privacyBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, privacyBodyHtml: html },
                    }))
                  }
                  rows={4}
                />
                <input
                  type="text"
                  value={state.builtInPages.termsTitle}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, termsTitle: e.target.value },
                    }))
                  }
                  placeholder="Terms Title"
                  className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-xl"
                />
                <RichTextEditor
                  label="Terms & Conditions Body"
                  value={state.builtInPages.termsBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, termsBodyHtml: html },
                    }))
                  }
                  rows={4}
                />
              </div>
            </div>
          )}

          {/* 10. CUSTOM PAGES (Full Visual Builder: Hero Image + Rich Text + Unlimited Image/Text Sections) */}
          {activeNode === 'custom_pages' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateCustomPage}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-wrap items-end gap-3"
              >
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-xs font-semibold mb-1">New Custom Page Title *</label>
                  <input
                    type="text"
                    required
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="e.g. Corporate Office Furniture"
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-xs font-semibold mb-1">URL Slug (/p/...)</label>
                  <input
                    type="text"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    placeholder="corporate-furniture"
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] hover:bg-[#E05A2B] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                >
                  + Create Custom Page
                </button>
              </form>

              {state.customPages.map((pg) => {
                const isFocused = focusedSlug === pg.slug;
                const sections = pg.sections || [];
                return (
                  <div
                    key={pg.id}
                    className={`bg-white rounded-2xl p-5 sm:p-6 space-y-4 ${
                      isFocused ? 'border-2 border-[#E05A2B]' : 'border border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                      <div>
                        <h3 className="text-base font-semibold text-[#111111]">{pg.title}</h3>
                        <p className="text-xs font-mono-tabular text-[#555B66]">
                          URL: /p/{pg.slug}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pg.isPublished}
                            onChange={(e) =>
                              saveCustomPage({ ...pg, isPublished: e.target.checked })
                            }
                          />
                          <span>Published</span>
                        </label>
                        <Link
                          to={`/p/${pg.slug}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-xs font-semibold text-[#111111] hover:border-[#111111]"
                        >
                          <span>Preview Page</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteCustomPage(pg.id)}
                          className="p-1.5 text-red-600 border border-[#E5E7EB] rounded-lg hover:bg-red-50 cursor-pointer"
                          title="Delete page"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Meta & Header Settings */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                          Page Title
                        </label>
                        <input
                          type="text"
                          value={pg.title}
                          onChange={(e) => saveCustomPage({ ...pg, title: e.target.value })}
                          className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                          URL Slug (/p/...)
                        </label>
                        <input
                          type="text"
                          value={pg.slug}
                          onChange={(e) =>
                            saveCustomPage({
                              ...pg,
                              slug: e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9-]+/g, '-')
                                .replace(/^-+|-+$/g, ''),
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                          Eyebrow Badge
                        </label>
                        <input
                          type="text"
                          value={pg.eyebrow || ''}
                          onChange={(e) => saveCustomPage({ ...pg, eyebrow: e.target.value })}
                          placeholder="e.g. CHAIR ANGAN"
                          className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                          Short Subtitle
                        </label>
                        <input
                          type="text"
                          value={pg.subtitle || ''}
                          onChange={(e) => saveCustomPage({ ...pg, subtitle: e.target.value })}
                          placeholder="Optional subtitle under heading..."
                          className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                        />
                      </div>
                    </div>

                    <ImagePickerField
                      label="Top Hero / Cover Image (Optional)"
                      value={pg.heroImageUrl}
                      allowEmpty
                      onChange={(url) => saveCustomPage({ ...pg, heroImageUrl: url })}
                    />

                    <RichTextEditor
                      label="Main Page Rich Text Content"
                      value={pg.bodyHtml}
                      onChange={(html) => saveCustomPage({ ...pg, bodyHtml: html })}
                      rows={4}
                    />

                    {/* Custom Image + Text Blocks */}
                    <div className="pt-3 border-t border-[#E5E7EB] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-semibold text-[#111111]">
                            Extra Image &amp; Text Sections ({sections.length})
                          </h4>
                          <p className="text-[11px] text-[#555B66]">
                            এই পেজে যত খুশি ছবি + লেখা + বাটন সেকশন যোগ করুন।
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addSectionToPage(pg)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111111] hover:bg-[#E05A2B] text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Image / Text Section</span>
                        </button>
                      </div>

                      {sections.map((sec, sIdx) => (
                        <div
                          key={sec.id}
                          className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#111111]">
                              Section #{sIdx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={sIdx === 0}
                                onClick={() => movePageSection(pg, sIdx, -1)}
                                className="p-1 bg-white border border-[#E5E7EB] rounded disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={sIdx === sections.length - 1}
                                onClick={() => movePageSection(pg, sIdx, 1)}
                                className="p-1 bg-white border border-[#E5E7EB] rounded disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePageSection(pg, sec.id)}
                                className="p-1 bg-white border border-red-200 text-red-600 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                                Section Heading
                              </label>
                              <input
                                type="text"
                                value={sec.heading}
                                onChange={(e) =>
                                  updatePageSection(pg, sec.id, { heading: e.target.value })
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                                Image Layout
                              </label>
                              <select
                                value={sec.imagePosition || 'right'}
                                onChange={(e) =>
                                  updatePageSection(pg, sec.id, {
                                    imagePosition: e.target.value as
                                      | 'left'
                                      | 'right'
                                      | 'top'
                                      | 'none',
                                  })
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                              >
                                <option value="right">Image on Right + Text on Left</option>
                                <option value="left">Image on Left + Text on Right</option>
                                <option value="top">Full-Width Banner Image on Top</option>
                                <option value="none">Text Only (No Image)</option>
                              </select>
                            </div>
                          </div>

                          {sec.imagePosition !== 'none' && (
                            <ImagePickerField
                              label="Section Image"
                              value={sec.imageUrl}
                              allowEmpty
                              onChange={(url) => updatePageSection(pg, sec.id, { imageUrl: url })}
                            />
                          )}

                          <RichTextEditor
                            label="Section Text"
                            value={sec.bodyHtml}
                            onChange={(html) => updatePageSection(pg, sec.id, { bodyHtml: html })}
                            rows={3}
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                                Optional Button Text
                              </label>
                              <input
                                type="text"
                                value={sec.ctaLabel || ''}
                                onChange={(e) =>
                                  updatePageSection(pg, sec.id, { ctaLabel: e.target.value })
                                }
                                placeholder="e.g. Browse Chairs"
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#555B66] mb-1">
                                Optional Button Link
                              </label>
                              <input
                                type="text"
                                value={sec.ctaHref || ''}
                                onChange={(e) =>
                                  updatePageSection(pg, sec.id, { ctaHref: e.target.value })
                                }
                                placeholder="/shop"
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg font-mono-tabular"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
