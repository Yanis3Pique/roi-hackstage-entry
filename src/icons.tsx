import { HugeiconsIcon } from '@hugeicons/react'
import type { IconSvgElement } from '@hugeicons/react'
import {
  AiMagicIcon, Alert02Icon, ArrowLeft02Icon, ArrowRight01Icon, ArrowRight02Icon, ArrowUp02Icon, Briefcase01Icon,
  Building03Icon, Calendar03Icon, Cancel01Icon, Download01Icon, FavouriteIcon, Film01Icon, FlashIcon, GridViewIcon, Image01Icon,
  Layers01Icon, LeftToRightListBulletIcon, MoreHorizontalIcon, TiktokIcon, PlayIcon, RotateLeft01Icon, SentIcon,
  Shield01Icon, SparklesIcon, StarIcon, Store01Icon, Target02Icon, Tick02Icon, UserGroupIcon, UserIcon, ViewIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import type { Platform } from './data.ts'

export const ICONS = {
  x: Cancel01Icon, heart: FavouriteIcon, star: StarIcon, check: Tick02Icon, arrowRight: ArrowRight02Icon, arrowLeft: ArrowLeft02Icon,
  arrowUp: ArrowUp02Icon, more: MoreHorizontalIcon, rotate: RotateLeft01Icon, user: UserIcon, send: SentIcon, users: UserGroupIcon,
  eye: ViewIcon, shield: Shield01Icon, wallet: Wallet01Icon, calendar: Calendar03Icon, tiktok: TiktokIcon, film: Film01Icon,
  play: PlayIcon, download: Download01Icon, grid: GridViewIcon, briefcase: Briefcase01Icon, image: Image01Icon, list: LeftToRightListBulletIcon,
  alert: Alert02Icon, next: ArrowRight01Icon, target: Target02Icon, building: Building03Icon, sparkles: SparklesIcon,
  store: Store01Icon, layers: Layers01Icon, flash: FlashIcon, magic: AiMagicIcon,
} as const satisfies Record<string, IconSvgElement>

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 16, strokeWidth = 1.8, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
  return <HugeiconsIcon icon={ICONS[name]} size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />
}

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const escAttr = (v: string | number) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')

export function iconSvg(name: IconName, size = 16, strokeWidth = 1.8, className = ''): string {
  const shapes = ICONS[name].map(([tag, attrs]) => {
    const parts = Object.entries(attrs)
      .filter(([k]) => k !== 'key')
      .map(([k, v]) => `${kebab(k)}="${escAttr(k === 'strokeWidth' ? strokeWidth : v)}"`)
    return `<${tag} ${parts.join(' ')}/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" color="currentColor"${className ? ` class="${className}"` : ''} aria-hidden="true">${shapes}</svg>`
}

export const PLATFORM: Record<Platform, [label: string, icon: IconName]> = {
  tiktok: ['TikTok', 'tiktok'], reels: ['Reels', 'film'], shorts: ['Shorts', 'play'],
}
