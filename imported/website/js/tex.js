import * as T from 'three';
const loader = new T.TextureLoader();
export const tex = (name, srgb, repeat) => { const t = loader.load('tex/' + name + '.webp'); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(repeat); } t.anisotropy = 4; return t; };
