import { Menu, MenuContent, MenuGroupLabel, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from '@ui-sdk/react/menu'
import { COVER_STYLES } from '../art/covers.ts'
import { useArt, useFont, useLang, usePalette, useText } from '../hooks.ts'
import { go } from '../router.ts'
import { Icon } from '../icons.tsx'
import { t } from '../i18n.ts'
import { FONTS, PALETTES, TEXTS, setArt, setFont, setPalette, setText } from '../prefs.ts'
import { store } from '../store.ts'
import { toast } from '../toast.ts'

export function BarMenu() {
  const lang = useLang()
  const palette = usePalette()
  const font = useFont()
  const text = useText()
  const art = useArt()
  return (
    <Menu>
      <MenuTrigger className="btn btn-light icon-btn" data-act="menu" aria-label={t('menu')}><Icon name="more" size={16} strokeWidth={2.4} /></MenuTrigger>
      <MenuContent keepMounted className="menu" side="bottom" align="end" sideOffset={8}>
        <MenuRadioGroup name="font" value={font} onValueChange={(v) => setFont(v)}>
          <MenuGroupLabel className="menu-note">{t('fontLabel')}</MenuGroupLabel>
          {FONTS.map(([id, label, family]) => (
            <MenuRadioItem key={id} value={id} closeOnSelect data-act="font" data-font={id} data-family={family} style={{ fontFamily: family }}>
              {label}<Icon name="check" size={14} strokeWidth={2.4} className="ck-on" />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="menu-sep" />
        { }
        <MenuRadioGroup name="text" value={`text:${text}`} onValueChange={(v) => setText(v.slice(5))}>
          <MenuGroupLabel className="menu-note">{t('textLabel')}</MenuGroupLabel>
          {TEXTS.map(([id, label, family]) => (
            <MenuRadioItem key={id} value={`text:${id}`} closeOnSelect data-act="text" data-text={id} data-family={family} style={{ fontFamily: family }}>
              {label}<Icon name="check" size={14} strokeWidth={2.4} className="ck-on" />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="menu-sep" />
        <MenuRadioGroup name="art" value={art} onValueChange={(v) => setArt(v)}>
          <MenuGroupLabel className="menu-note">{t('artLabel')}</MenuGroupLabel>
          {COVER_STYLES.map((s) => (
            <MenuRadioItem key={s.id} value={s.id} closeOnSelect data-act="art" data-art={s.id}>
              {s[lang]}<Icon name="check" size={14} strokeWidth={2.4} className="ck-on" />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="menu-sep" />
        <MenuRadioGroup name="palette" value={`pal:${palette}`} onValueChange={(v) => setPalette(v.slice(4))}>
          <MenuGroupLabel className="menu-note">{t('paletteLabel')}</MenuGroupLabel>
          {PALETTES.map((p) => (
            <MenuRadioItem key={p.id} value={`pal:${p.id}`} closeOnSelect={false} data-act="palette" data-palette={p.id}>
              <span
                className="pal-swatch"
                aria-hidden="true"
                style={{ background: `linear-gradient(135deg, ${p.stops[0]} 0%, ${p.stops[1]} 36%, ${p.stops[2]} 68%, ${p.stops[3]} 100%)` }}
              />
              {p[lang]}
              <Icon name="check" size={14} strokeWidth={2.4} className="ck-on" />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="menu-sep" />
        <MenuItem data-act="reset" onSelect={() => { store.resetDemo(); go('#/'); setTimeout(() => toast(t('resetDone')), 50) }}>
          <Icon name="rotate" />{t('reset')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
