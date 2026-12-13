import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { Switch } from '@ui-sdk/react/switch'
import * as D from '../data.ts'
import { Cover } from '../components/Cover.tsx'
import { Ecosystem } from '../components/Ecosystem.tsx'
import { Logo } from '../components/Logo.tsx'
import { FooterReward } from '../components/FooterReward.tsx'
import { Hub } from '../components/Hub.tsx'
import { River } from '../components/River.tsx'
import { StepsMarquee } from '../components/StepsMarquee.tsx'
import { Icon } from '../icons.tsx'
import { useLang } from '../hooks.ts'
import { num, t } from '../i18n.ts'
import { fillReveal } from '../motion/cards.ts'
import { placeTiles, watchResize } from '../motion/influencer.ts'
import { startReveal, USE_CASES } from '../motion/reveal.ts'

type TileRow = readonly [kind: 'clip' | 'cover', id: string, x: string, y: string, w: string, rot: number, mx?: string, my?: string, mw?: string]
const HOME_TILES: ReadonlyArray<TileRow> = [
  ['clip', 'ioana-1', 'clamp(4%, 50% - 446px, 7%)', 'calc(9% + 38px)', '124px', -4, '-5%', 'calc(9% + 36px)', '84px'],
  ['cover', 'racoare', 'max(21%, 275px)', 'min(-52px, 50% - 405px)', '196px', 3, '68%', '15%', '116px'],
  ['cover', 'mira', '2.5%', '44%', '184px', -3],
  ['clip', 'bianca-1', 'clamp(5%, 50% - 388px, 15%)', '67%', '128px', 5, '-4%', 'max(79%, 50% + 242px)', '88px'],
  ['cover', 'ecou', 'clamp(75%, 50% + 323px, 80%)', '10%', '192px', 4],
  ['clip', 'roxana-1', '88%', '36%', '118px', -5],
  ['cover', 'roua', 'clamp(74%, 50% + 286px, 80%)', '60%', '176px', -3, '72%', 'max(80%, 50% + 242px)', '112px'],
  ['clip', 'larisa-1', '60%', 'max(82%, 50% + 288px)', '128px', 3, '38%', '88%', '88px'],
  ['cover', 'siret', '30%', 'max(85%, 50% + 288px)', '164px', -2],
]

const vars = (o: Record<string, string | number>) => o as CSSProperties

function Tiles({ interactive = false }: { interactive?: boolean }) {
  return <div className="tiles">{HOME_TILES.map(([kind, id, x, y, w, rot, mx, my, mw], i) => {
    const pos = { '--i': i, '--x': x, '--y': y, '--w': w, '--rot': `${rot}deg`, ...(mx ? { '--mx': mx, '--my': my!, '--mw': mw! } : {}) }
    const cls = `tile${mx ? '' : ' is-wide-only'}`
    if (kind === 'clip') {
      return <div key={id} className={cls} data-clip={id} style={vars({ ...pos, '--ar': '9/16' })}><img src={D.contentById[id].img} alt="" draggable={false} /></div>
    }
    const c = D.campaignById[id]
    const tap = interactive ? { role: 'button', tabIndex: 0, 'aria-label': `${t(`ucTag_${id}`)}: ${c.brand}` } : {}
    return <Cover key={id} className={cls} data-id={id} {...tap} style={vars({ ...pos, '--c': c.cover.colors[1] })} cover={c.cover} brand={c.brand} />
  })}</div>
}

function heroSub(): ReactNode[] {
  const cls = ['g', 'c', 'b'], href = ['#/brand/brief', '#/brand/style', '#/brand/shortlist']
  const out: ReactNode[] = []
  const re = /\{a(\d)\}(.*?)\{\/a\}/g
  const src = t('heroSub')
  let last = 0, m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    out.push(src.slice(last, m.index))
    const n = +m[1] - 1
    out.push(<a key={n} className={cls[n]} href={href[n]}>{m[2]}</a>)
    last = m.index + m[0].length
  }
  out.push(src.slice(last))
  return out
}

function Actions({ inert = false }: { inert?: boolean }) {
  const [player, setPlayer] = useState({ open: false, x: 0, y: 0 })
  const playIcon = useRef<HTMLSpanElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const openFilm = () => {
    const icon = playIcon.current!.getBoundingClientRect()
    setPlayer({ open: true, x: icon.left + icon.width / 2 - innerWidth / 2, y: icon.top + icon.height / 2 - innerHeight / 2 })
  }
  const changePlayer = (open: boolean) => {
    if (!open) film.current?.pause()
    setPlayer((prev) => ({ ...prev, open }))
  }
  return (
    <div className="actions" aria-hidden={inert ? true : undefined}>
      <a className="btn btn-ink" href="#/brand/brief" tabIndex={inert ? -1 : undefined}>{t('ctaBrand')}</a>
      <a className="btn btn-sec btn-link" href="#/creator" tabIndex={inert ? -1 : undefined}>{t('ctaCreator')}</a>
      <div className="pitch-actions">
        <button className="play-film" type="button" aria-haspopup="dialog" tabIndex={inert ? -1 : undefined} onClick={openFilm}>
          <span className="pitch-icon" ref={playIcon}><Icon name="play" size={15} strokeWidth={2.2} /></span>
          <span>{t('playFilm')}<small>0:19</small></span>
        </button>
        <a className="download-deck" href="/roi-Zumzet.pptx" download tabIndex={inert ? -1 : undefined}>
          <span className="pitch-icon"><Icon name="download" size={16} strokeWidth={2.2} /></span>
          <span>{t('downloadDeck')}<small>{num(13.8)} MB</small></span>
        </a>
      </div>
      {!inert && <Dialog open={player.open} onOpenChange={changePlayer}>
        <DialogBackdrop className="modal-back film-back" />
        <DialogContent className="modal film-player" style={vars({ '--play-x': player.x + 'px', '--play-y': player.y + 'px' })}>
          <div className="film-toolbar">
            <DialogTitle>roi · {t('playFilm')}</DialogTitle>
            <DialogClose aria-label={t('close')}><Icon name="x" size={20} /></DialogClose>
          </div>
          <video ref={film} src="/roi-demo.mp4" controls autoPlay playsInline aria-label={t('filmSummary')} />
        </DialogContent>
      </Dialog>}
    </div>
  )
}

const SWAP_MS = 180

export function Home() {
  const lang = useLang()
  const homeRef = useRef<HTMLElement>(null)
  const revealRef = useRef<HTMLDivElement>(null)
  const touch = matchMedia('(hover: none)').matches
  const [inf, setInf] = useState(false)
  const [shown, setShown] = useState(false)
  useLayoutEffect(() => { fillReveal(revealRef.current!, USE_CASES[(+(sessionStorage.getItem('roi.uc') ?? 0) || 0) % USE_CASES.length]) }, [lang])
  useEffect(() => startReveal(homeRef.current!), [lang])
  useLayoutEffect(() => {
    const home = homeRef.current!
    home.classList.toggle('is-influencer', inf)
    placeTiles(home, inf)
    return watchResize(home, () => inf)
  }, [inf])
  useEffect(() => {
    const home = homeRef.current!
    if (shown === inf) return
    home.classList.add('is-swap')
    const id = setTimeout(() => { setShown(inf); home.classList.remove('is-swap') }, SWAP_MS)
    return () => { clearTimeout(id); home.classList.remove('is-swap') }
  }, [inf, shown])
  useLayoutEffect(() => { homeRef.current!.classList.toggle('is-inf-shown', shown) }, [shown])
  return (
    <section className="home is-in" id="home" ref={homeRef}>
      <div className="inf-sticker">
        <span id="inf-label" className="inf-label">{t('infMode')}</span>
        <Switch className="switch" data-act="influencer" checked={inf} onCheckedChange={(v) => setInf(v)} aria-labelledby="inf-label" />
        <span className="inf-state" aria-hidden="true">{t(inf ? 'infOn' : 'infOff')}</span>
      </div>
      <div className="layer day">
        <Tiles interactive={touch} />
        <div className="hero">
          <div className="mark"><Logo size={26} />roi</div>
          <h1>
            <span className="mask"><span>{shown ? t('infLine1') : t('heroLine1')}</span></span>
            <span className="mask"><span>{shown
              ? <><span className="one">1</span> <span className="inf-rest">{t('infRest')}</span></>
              : <span className="glow paid-headline">{num(D.hero.postsTotal)} {t('heroRest')}</span>}</span></span>
          </h1>
          <div className="sub-slot">
            <p className="sub" aria-hidden={shown ? true : undefined}>{heroSub()}</p>
          </div>
          <Actions />
        </div>
        <p className="price-chip" aria-hidden={shown ? undefined : true}>{t('infPrice')}</p>
      </div>
      <div className="layer reveal tinted" aria-hidden="true" ref={revealRef}>
        <Tiles />
        <div className="hero">
          <div className="mark"><Logo size={26} />roi<span className="mark-tag" /></div>
          <h1>
            <span className="mask"><span>{t('heroLine1')}</span></span>
            <span className="mask"><span /></span>
          </h1>
          <div className="sub-slot">
            <p className="sub" />
          </div>
          <Actions inert />
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  return (
    <>
      <Home />
      <StepsMarquee />
      <Ecosystem />
      <Hub />
      <River />
      <FooterReward />
    </>
  )
}
