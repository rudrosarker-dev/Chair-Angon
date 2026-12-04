import { Mail, MapPin, Phone } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { sanitizeUrl } from '../utils/security';
import { BrandLogo } from './BrandLogo';

export function StoreFooter() {
  const { state } = useCms();
  const { settings } = state;

  const companyLinks = state.navigation
    .filter((n) => n.location === 'footer_company' && n.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const supportLinks = state.navigation
    .filter((n) => n.location === 'footer_support' && n.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const linkedPaths = new Set(
    state.navigation.filter((n) => n.isVisible).map((n) => n.href.trim())
  );
  const publishedCustomPages = state.customPages.filter(
    (p) => p.isPublished && p.showInAutoFooter !== false && !linkedPaths.has(`/p/${p.slug}`)
  );

  const socialLinks = [
    { label: 'Facebook', href: settings.facebookUrl },
    { label: 'Instagram', href: settings.instagramUrl },
    { label: 'YouTube', href: settings.youtubeUrl },
  ].filter((item) => item.href.trim().length > 0);

  return (
    <footer className="bg-white border-t border-[#E5E7EB] text-[#111111] mt-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Column 1 (Left): Brand, Short Tagline & 3 Minimal Contact Rows */}
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-block">
              <BrandLogo brandName={settings.brandName} />
            </Link>
            <p className="text-sm text-[#555B66] leading-relaxed max-w-sm">
              {settings.footerTagline || 'Free Home Delivery • Inspect & Pay on Delivery'}
            </p>
            <ul className="space-y-2.5 text-sm text-[#555B66] pt-1">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#E05A2B] shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#E05A2B] shrink-0" />
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  className="hover:text-[#111111] transition-colors font-mono-tabular"
                >
                  {settings.phone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#E05A2B] shrink-0" />
                <a
                  href={`mailto:${settings.email}`}
                  className="hover:text-[#111111] transition-colors"
                >
                  {settings.email}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 2: COMPANY */}
          <div className="md:col-span-4 lg:col-span-3 lg:col-start-7">
            <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#111111] mb-4">
              Company
            </h3>
            <ul className="space-y-2.5 text-sm text-[#555B66]">
              {companyLinks.map((item) => (
                <li key={item.id}>
                  <Link
                    to={sanitizeUrl(item.href)}
                    className={`hover:text-[#111111] transition-colors ${
                      item.style?.bold ? 'font-semibold' : ''
                    } ${item.style?.italic ? 'italic' : ''}`}
                    style={item.style?.color ? { color: item.style.color } : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {publishedCustomPages.map((page) => (
                <li key={page.id}>
                  <Link to={`/p/${page.slug}`} className="hover:text-[#111111] transition-colors">
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: SUPPORT & Minimal Social Links */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#111111] mb-4">
              Support
            </h3>
            <ul className="space-y-2.5 text-sm text-[#555B66]">
              {supportLinks.map((item) => (
                <li key={item.id}>
                  <Link
                    to={sanitizeUrl(item.href)}
                    className={`hover:text-[#111111] transition-colors ${
                      item.style?.bold ? 'font-semibold' : ''
                    } ${item.style?.italic ? 'italic' : ''}`}
                    style={item.style?.color ? { color: item.style.color } : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            {socialLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-[#555B66] mt-5 pt-4 border-t border-[#E5E7EB]/70">
                {socialLinks.map((social, idx) => (
                  <span key={social.label} className="inline-flex items-center gap-3">
                    {idx > 0 && <span className="text-[#E5E7EB]" aria-hidden="true">·</span>}
                    <a
                      href={sanitizeUrl(social.href)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#111111] underline-offset-4 hover:underline transition-colors"
                    >
                      {social.label}
                    </a>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slim Matte Charcoal Bottom Bar */}
      <div className="bg-[#111111] text-[#F8F9FA]/80 text-xs">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>{settings.copyrightText || `© 2026 ${settings.brandName}. All rights reserved.`}</p>
          <p className="text-[#F8F9FA]/65 font-mono-tabular">
            {settings.footerDomain || 'chairangan.com'}
          </p>
        </div>
      </div>
    </footer>
  );
}
