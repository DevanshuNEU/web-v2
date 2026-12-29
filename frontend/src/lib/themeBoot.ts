/**
 * Pre-paint theme script.
 *
 * Runs before first paint (inlined in app/layout.tsx) and applies the saved
 * theme from store/themeStore.ts ("portfolio-os-theme") so the page does not
 * paint one theme and switch after hydration. It mirrors the store:
 *
 * - Theme: the system setting (prefers-color-scheme) unless the visitor picked
 *   one by hand (followSystem false). Blobs saved before version 3 follow the
 *   system unless they were light, as migrateTheme does.
 * - Palette: color by default; a mono saved before version 1 is treated as
 *   color because the store migrates it.
 * - Wallpaper: preloads the image the desktop or phone will paint first (the
 *   largest thing on the first screen), so it downloads before React mounts.
 *   Mirrors the store's wallpaperFor and restoreWallpapers. The file name is
 *   built from a signature id alone, so a retired or unknown saved wallpaper
 *   is Zakim from the first frame.
 *   Zakim on the desktop gets the file for Boston's current sky phase, as
 *   zakimPhaseUrl and bostonPhase pick it; if the time zone cannot be read it
 *   keeps the phase-less file, which is also React's fallback.
 *   The phone test mirrors lib/shellChoice.ts. On a phone it also sets
 *   --boot-wallpaper, which the server-rendered home screen paints
 *   (components/mobile/PhoneWallpaper.tsx). A phone waits for the load event
 *   (plus 100ms, so the first frame has painted) first: the picture is decoration, and the name, Resume and Email paint
 *   without it instead of sharing a slow connection with it.
 * - Fonts: sets data-fonts, which lets globals.css use Mona Sans. A desktop
 *   gets it at once; a phone waits for the load event (plus 100ms) and paints its first
 *   frame in the system font, so the 98 KB font file does not share a slow
 *   connection with the name, Resume and Email (the wallpaper waits too).
 *   Without the script the system font stays.
 * - Accent: mirrors lib/accent.ts. Amber (and a saved blurple default) comes
 *   from globals.css; mono and custom accents are written inline.
 *
 * ThemeProvider takes over once React mounts.
 */
export const THEME_BOOT_SCRIPT = `(function(){
var r=document.documentElement;
try{var pw=window.innerWidth<768||(window.matchMedia('(pointer: coarse)').matches&&Math.min(window.innerWidth,window.innerHeight)<500);
var fonts=function(){r.dataset.fonts='1';};
if(pw&&document.readyState!=='complete')window.addEventListener('load',function(){setTimeout(fonts,100);},{once:true});else fonts();}catch(e){r.dataset.fonts='1';}
function sys(){try{return window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}catch(e){return 'dark';}}
function pick(x){return /^(zakim|disc|threads)-(dark|light)$/.exec(x&&x.id)||[null,'zakim'];}
function pre(s,mode){var W=pick(s.wallpaper),P=(s.wallpaperByMode||{})[mode],key=W[1];
if(W[2]!==mode&&P){var p=pick(P);key=p[2]===mode?p[1]:'zakim';}
var w=window.innerWidth,h=window.innerHeight,coarse=false;try{coarse=window.matchMedia('(pointer: coarse)').matches;}catch(e){}
var phone=w<768||(coarse&&Math.min(w,h)<500),tall=w/h<=0.75;
var url='/wallpapers/'+key+'-'+mode+'-'+(phone||tall?'phone':'desktop')+'.webp';
if(url==='/wallpapers/zakim-'+mode+'-desktop.webp')try{var H=parseInt(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'}).format(new Date()),10)%24;if(H>=0)url=url.slice(0,-5)+'-'+(H>=5&&H<8?'dawn':H>=8&&H<17?'day':H>=17&&H<20?'dusk':'night')+'.webp';}catch(e){}
var go=function(){if(phone)r.style.setProperty('--boot-wallpaper','url("'+url+'")');var l=document.createElement('link');l.setAttribute('rel','preload');l.setAttribute('as','image');l.setAttribute('href',url);l.setAttribute('fetchpriority','high');document.head.appendChild(l);};
if(phone&&document.readyState!=='complete')window.addEventListener('load',function(){setTimeout(go,100);},{once:true});else go();}
function set(a,f,o){r.style.setProperty('--color-accent',a);r.style.setProperty('--primary',a);r.style.setProperty('--ring',a);r.style.setProperty('--color-accent-fill',f);r.style.setProperty('--color-on-accent',o);}
try{
var b=JSON.parse(localStorage.getItem('portfolio-os-theme')||'{}');var s=b.state||{};var v=b.version||0;
var follow=v>=3?s.followSystem!==false:s.mode!=='light';
var mode=follow?sys():(s.mode==='light'?'light':'dark');
if(mode==='dark')r.classList.add('dark');
try{pre(s,mode);}catch(e){}
var mono=v>=1&&s.palette==='mono';r.dataset.palette=mono?'mono':'color';
if(mono){if(mode==='dark')set('243 238 228','243 238 228','23 30 33');else set('23 34 42','23 34 42','248 250 250');return;}
var a=typeof s.accentColor==='string'?s.accentColor.replace('#',''):'';if(a.length===3)a=a.replace(/./g,'$&$&');
var A=a.toUpperCase();
if(v>=1&&/^[0-9A-F]{6}$/.test(A)&&A!=='FFB964'&&A!=='635BFF'){
var n=parseInt(A,16);var c=[n>>16&255,n>>8&255,n&255];
var l=c.map(function(x){x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);});
var L=0.2126*l[0]+0.7152*l[1]+0.0722*l[2];
var t=c.join(' ');set(t,t,(L+0.05)/0.0624>=1.05/(L+0.05)?'42 26 6':'255 255 255');}
}catch(e){if(sys()==='dark')r.classList.add('dark');r.dataset.palette='color';}
})();`;
