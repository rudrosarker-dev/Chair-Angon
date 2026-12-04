import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { IMG } from '../data/seedData';
import { useCms } from '../store/cmsStore';
import type { CustomPage } from '../types/cms';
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
  const { state, updateState, saveCustomPage, deleteCustomPage, pushToast } = useCms();
  const [activeNode, setActiveNode] = useState<BuilderNode>('hero');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');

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
    const slug = (newPageSlug.trim() || newPageTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const page: CustomPage = {
      id: `cp-${Date.now()}`,
      slug,
      title: newPageTitle.trim(),
      metaDescription: newPageTitle.trim(),
      bodyHtml: '<p>Write your custom page content here.</p>',
      isPublished: true,
      updatedAt: new Date().toISOString(),
    };
    saveCustomPage(page);
    setNewPageTitle('');
    setNewPageSlug('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#111111]">Site Content &amp; Page Builder</h1>
        <p className="text-xs sm:text-sm text-[#555B66] mt-0.5">
          Edit every single headline, section visibility, image, FAQ, and policy page live with XSS-safe formatting.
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
                <div className="flex items-center gap-3">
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
                      <SafeImage src={slide.imageUrl} alt={slide.eyebrow} className="w-full h-full object-cover" />
                    </div>
                    <div className="sm:col-span-8 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            Image URL
                          </label>
                          <input
                            type="url"
                            value={slide.imageUrl}
                            onChange={(e) =>
                              updateState((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((s) =>
                                  s.id === slide.id ? { ...s, imageUrl: e.target.value } : s
                                ),
                              }))
                            }
                            className="w-full px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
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
                            CTA Route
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
              {state.splitBanners.map((b, i) => (
                <div key={b.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Split Banner #{i + 1}</h3>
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
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                      placeholder="Eyebrow"
                    />
                    <input
                      type="url"
                      value={b.imageUrl}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          splitBanners: prev.splitBanners.map((item) =>
                            item.id === b.id ? { ...item, imageUrl: e.target.value } : item
                          ),
                        }))
                      }
                      className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                      placeholder="Image URL"
                    />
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
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.homeSections.showVideoShowcase}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        homeSections: { ...prev.homeSections, showVideoShowcase: e.target.checked },
                      }))
                    }
                  />
                  <span>Show Real Delivery Showcase on Homepage</span>
                </label>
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
              </div>
              {state.videoShowcase.map((vid) => (
                <div key={vid.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                  />
                  <input
                    type="url"
                    value={vid.thumbnailUrl}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        videoShowcase: prev.videoShowcase.map((v) =>
                          v.id === vid.id ? { ...v, thumbnailUrl: e.target.value } : v
                        ),
                      }))
                    }
                    className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 7. FAQ SECTION */}
          {activeNode === 'faq_sec' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-white border border-[#E5E7EB] rounded-2xl p-4">
                <span className="text-xs font-semibold">
                  Answer-First GEO FAQs (auto-synced with FAQPage JSON-LD)
                </span>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>
              {state.faqs.map((faq) => (
                <div key={faq.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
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
              <h3 className="text-sm font-semibold">Single Floating Contact Launcher Destinations</h3>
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

          {/* 9. BUILT-IN PAGES */}
          {activeNode === 'builtin_pages' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold">About Us Page</h3>
                <RichTextEditor
                  value={state.builtInPages.aboutBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, aboutBodyHtml: html },
                    }))
                  }
                  rows={4}
                />
              </div>
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold">Delivery &amp; Return Policy</h3>
                <RichTextEditor
                  value={state.builtInPages.deliveryReturnBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, deliveryReturnBodyHtml: html },
                    }))
                  }
                  rows={3}
                />
              </div>
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold">Privacy Policy &amp; Terms</h3>
                <RichTextEditor
                  label="Privacy Policy"
                  value={state.builtInPages.privacyBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, privacyBodyHtml: html },
                    }))
                  }
                  rows={3}
                />
                <RichTextEditor
                  label="Terms & Conditions"
                  value={state.builtInPages.termsBodyHtml}
                  onChange={(html) =>
                    updateState((prev) => ({
                      ...prev,
                      builtInPages: { ...prev.builtInPages, termsBodyHtml: html },
                    }))
                  }
                  rows={3}
                />
              </div>
            </div>
          )}

          {/* 10. CUSTOM PAGES */}
          {activeNode === 'custom_pages' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateCustomPage}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-wrap items-end gap-3"
              >
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-xs font-semibold mb-1">New Custom Page Title</label>
                  <input
                    type="text"
                    required
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="e.g. Dhaka Showroom Tour"
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg"
                  />
                </div>
                <div className="flex-1 min-w-[150px]">
                  <label className="block text-xs font-semibold mb-1">URL Slug (/p/...)</label>
                  <input
                    type="text"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    placeholder="dhaka-showroom"
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  + Create Page
                </button>
              </form>

              {state.customPages.map((pg) => (
                <div key={pg.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold">{pg.title}</h3>
                      <p className="text-xs font-mono-tabular text-[#555B66]">/p/{pg.slug}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCustomPage(pg.id)}
                      className="p-1.5 text-red-600 border border-[#E5E7EB] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <RichTextEditor
                    value={pg.bodyHtml}
                    onChange={(html) => saveCustomPage({ ...pg, bodyHtml: html })}
                    rows={3}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
