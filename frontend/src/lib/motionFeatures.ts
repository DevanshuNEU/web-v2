// The animation features LazyMotion loads on demand (components/mobile/PhoneShell.tsx).
// Its own module so the bundler splits it from the first download.
export { domAnimation as default } from 'framer-motion';
