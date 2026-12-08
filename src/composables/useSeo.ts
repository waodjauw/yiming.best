import { useHead } from '@unhead/vue'
import { SITE_NAME, SITE_TITLE, SITE_URL } from '../site'

export interface SeoOptions {
  /** 页面标题，不含站点名；首页传空字符串 */
  title: string
  description: string
  /** 以 / 开头的路径，用来生成 canonical 和 og:url */
  path: string
  /** 以 / 开头的图片路径，默认用站点通用分享图 */
  image?: string
  type?: 'website' | 'article' | 'profile'
  noindex?: boolean
  /** 文章发布日期 YYYY-MM-DD */
  publishedTime?: string
}

/** 每个页面调用一次：设置 title、description、canonical、Open Graph 和 Twitter 卡片 */
export function useSeo(options: SeoOptions) {
  const fullTitle = options.title ? `${options.title} · ${SITE_NAME}` : SITE_TITLE
  const url = SITE_URL + (options.path === '/' ? '/' : options.path)
  const image = SITE_URL + (options.image ?? '/og-default.png?v=2')

  useHead({
    title: fullTitle,
    // noindex 的页面（404）不需要 canonical
    link: options.noindex ? [] : [{ rel: 'canonical', href: url }],
    meta: [
      { name: 'description', content: options.description },
      { name: 'author', content: SITE_NAME },
      ...(options.noindex ? [{ name: 'robots', content: 'noindex' }] : []),
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: 'zh_CN' },
      { property: 'og:type', content: options.type ?? 'website' },
      { property: 'og:title', content: fullTitle },
      { property: 'og:description', content: options.description },
      { property: 'og:url', content: url },
      { property: 'og:image', content: image },
      ...(options.publishedTime ? [{ property: 'article:published_time', content: options.publishedTime }] : []),
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: fullTitle },
      { name: 'twitter:description', content: options.description },
      { name: 'twitter:image', content: image },
    ],
  })
}
