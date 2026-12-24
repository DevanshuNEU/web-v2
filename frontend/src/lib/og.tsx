/**
 * Link-preview card renderer shared by every opengraph-image route.
 *
 * 1200x630, drawn as the OS: the Zakim wallpaper, the menu bar with the name,
 * and one dark window left of center so the bridge stays visible on the
 * right. The window holds the title (Mona Sans drawn wide, like the site's
 * display face), one subtitle, and one bottom block that fills its height:
 * up to three results, up to three list rows, or a byline with the portrait.
 *
 * next/og (satori) reads neither woff2 nor WebP and draws variable fonts
 * poorly, so src/assets/og holds static Mona Sans instances and JPEGs built by
 * scripts/build-og-assets.py from the same files the site serves.
 */

import type { ReactNode } from 'react';
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PERSON_NAME, ROLE_LINE, SITE_URL } from './site';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

export interface OgStat {
  /** The number, as the data file states it. */
  metric: string;
  /** What it is. Drawn in the text color when a note follows, else muted. */
  label: string;
  /** The caveat line under the label (set, sample, simulation). */
  note?: string;
}

export interface OgItem {
  title: string;
  detail?: string;
}

export interface OgCard {
  /** Path after the domain, e.g. "projects". Empty for the home card. Also names the window. */
  kicker?: string;
  /** Window title. Defaults to the kicker in sentence case, or "About Me" on the home card. */
  windowTitle?: string;
  title: string;
  subtitle: string;
  /** Up to three results in a row at the bottom of the window. */
  stats?: OgStat[];
  /** Up to three rows (posts, roles) when there are no stats. */
  items?: OgItem[];
}

/** Zakim dark tokens (globals.css .dark). */
const C = {
  window: '#171e21',
  text: '#f3eee4',
  secondary: '#a9aeab',
  border: '#323b3f',
  onWall: '#f8f3e9',
  close: '#fc5950',
  minimize: '#fbc031',
  maximize: '#52cf5e',
};

const ASSET_DIR = join(process.cwd(), 'src/assets/og');
const DOMAIN = SITE_URL.replace(/^https?:\/\/(www\.)?/, '');

type Assets = {
  fonts: { name: string; data: Buffer; weight: 400 | 500 | 600; style: 'normal' }[];
  wallpaper: string;
  portrait: string;
};

let assets: Promise<Assets> | null = null;

function loadAssets(): Promise<Assets> {
  if (assets) return assets;
  const load = (async () => {
    const read = (f: string) => readFile(join(ASSET_DIR, f));
    const [regular, semibold, display, wallpaper, portrait] = await Promise.all([
      read('MonaSans-Regular.ttf'),
      read('MonaSans-SemiBold.ttf'),
      read('MonaSans-Display.ttf'),
      read('zakim-card.jpg'),
      read('portrait.jpg'),
    ]);
    const jpeg = (b: Buffer) => `data:image/jpeg;base64,${b.toString('base64')}`;
    const fonts: Assets['fonts'] = [
      { name: 'Mona Sans', data: regular, weight: 400, style: 'normal' },
      { name: 'Mona Sans', data: semibold, weight: 600, style: 'normal' },
      // The site's display face: width 112%, weight 560. satori only takes steps of 100, so it is declared as 500.
      { name: 'Mona Sans Display', data: display, weight: 500, style: 'normal' },
    ];
    return {
      fonts,
      wallpaper: jpeg(wallpaper),
      portrait: jpeg(portrait),
    };
  })();
  assets = load.catch(err => {
    assets = null;
    throw err;
  });
  return assets;
}

/** Big line size: one short word stays huge, the name breaks onto two lines, post titles take up to three. */
function titleSize(title: string): number {
  if (title.length <= 12) return 96;
  if (title.length <= 22) return 80;
  return 64;
}

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Window geometry. The window keeps the bridge tower (x of about 900 to 940
// in zakim-card.jpg) clear on the right.
const MENU_H = 44;
const WIN = { left: 48, top: MENU_H + 24, width: 760, radius: 14, bottom: 40 };
const PAD_X = 48;

export async function renderOgCard({ kicker, windowTitle, title, subtitle, stats = [], items = [] }: OgCard): Promise<ImageResponse> {
  const { fonts, wallpaper, portrait } = await loadAssets();
  const shownStats = stats.slice(0, 3);
  const shownItems = items.slice(0, 3);
  const size = titleSize(title);
  const winTitle = windowTitle ?? (kicker ? sentenceCase(kicker) : 'About Me');
  const url = kicker ? `${DOMAIN}/${kicker}` : DOMAIN;
  const onWallShadow = '0 1px 3px rgba(0,0,0,0.7), 0 0 8px rgba(0,0,0,0.45)';

  let bottom: ReactNode;
  if (shownStats.length > 0) {
    bottom = (
      <div style={{ display: 'flex', gap: 32, marginTop: 24, paddingTop: 26, borderTop: `1px solid ${C.border}` }}>
        {shownStats.map(s => (
          <div key={`${s.metric} ${s.label}`} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', fontFamily: 'Mona Sans Display', fontWeight: 500, fontSize: 46, lineHeight: 1.05, color: C.text }}>
              {s.metric}
            </div>
            <div
              style={{
                display: 'flex',
                marginTop: 10,
                fontSize: 20,
                lineHeight: 1.3,
                fontWeight: s.note ? 600 : 400,
                color: s.note ? C.text : C.secondary,
              }}
            >
              {s.label}
            </div>
            {s.note && (
              <div style={{ display: 'flex', marginTop: 2, fontSize: 18, lineHeight: 1.3, color: C.secondary }}>{s.note}</div>
            )}
          </div>
        ))}
      </div>
    );
  } else if (shownItems.length > 0) {
    bottom = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 24, paddingTop: 24, borderTop: `1px solid ${C.border}` }}>
        {shownItems.map(item => (
          <div key={item.title} style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, lineHeight: 1.25, color: C.text }}>{item.title}</div>
            {item.detail && (
              <div style={{ display: 'flex', marginTop: 2, fontSize: 19, lineHeight: 1.3, color: C.secondary }}>{item.detail}</div>
            )}
          </div>
        ))}
      </div>
    );
  } else {
    bottom = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 24, paddingTop: 26, borderTop: `1px solid ${C.border}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={portrait} width={64} height={64} alt="" style={{ borderRadius: 32 }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: C.text }}>{PERSON_NAME}</div>
          <div style={{ display: 'flex', marginTop: 2, fontSize: 19, color: C.secondary }}>{`${ROLE_LINE}, Boston, MA`}</div>
        </div>
      </div>
    );
  }

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', fontFamily: 'Mona Sans', color: C.text }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wallpaper} width={OG_SIZE.width} height={OG_SIZE.height} alt="" style={{ position: 'absolute', top: 0, left: 0 }} />

        {/* Menu bar: the name always travels with the link. */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: MENU_H,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: `0 ${WIN.left}px`,
            fontSize: 20,
            color: C.onWall,
            textShadow: onWallShadow,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <div style={{ display: 'flex', fontWeight: 600 }}>{PERSON_NAME}</div>
            <div style={{ display: 'flex' }}>{winTitle}</div>
          </div>
          <div style={{ display: 'flex' }}>{url}</div>
        </div>

        {/* The window. */}
        <div
          style={{
            position: 'absolute',
            left: WIN.left,
            top: WIN.top,
            width: WIN.width,
            bottom: WIN.bottom,
            display: 'flex',
            flexDirection: 'column',
            background: C.window,
            borderRadius: WIN.radius,
            border: '1px solid rgba(255,255,255,0.16)',
            boxShadow: '0 2px 6px rgba(4,9,11,0.22), 0 28px 64px -12px rgba(4,9,11,0.55)',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 18px', position: 'relative' }}>
            {[C.close, C.minimize, C.maximize].map(fill => (
              <div key={fill} style={{ display: 'flex', width: 14, height: 14, borderRadius: 7, background: fill, marginRight: 9 }} />
            ))}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                color: C.secondary,
              }}
            >
              {winTitle}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              flexGrow: 1,
              padding: `28px ${PAD_X}px 40px`,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Mona Sans Display',
                  fontWeight: 500,
                  fontSize: size,
                  lineHeight: 1.04,
                  letterSpacing: -0.01 * size,
                  color: C.text,
                }}
              >
                {title}
              </div>
              {subtitle && (
                <div style={{ display: 'flex', marginTop: 18, fontSize: 27, lineHeight: 1.35, color: C.secondary }}>{subtitle}</div>
              )}
            </div>
            {bottom}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
